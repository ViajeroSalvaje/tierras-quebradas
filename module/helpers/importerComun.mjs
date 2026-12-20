import { tqRound } from "./utils.mjs";
import { resolverHabilidadesArma, aplicarResolucionesArma, normalizarHabilidades, buscarArma, datosArmaCatalogo } from "./importerArmaResolver.mjs";
import { ARMA_A_HABILIDAD_PNJ } from "./habilidades.mjs";

const PACKS_ARMAS = [
  "tierras-quebradas.armamento-armas-cuerpo-a-cuerpo", "tierras-quebradas.armamento-armas-proyectiles", "tierras-quebradas.armamento-armas-arrojadizas", "tierras-quebradas.armamento-armas-improvisadas"
];

export const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

export async function documentosDe(nombre) {
  const pack = game.packs.get(nombre);
  return pack ? pack.getDocuments() : [];
}

function catalogoArmas() {
  let catalogo = null;
  return async () => {
    if (!catalogo) {
      catalogo = [];
      for (const nombre of PACKS_ARMAS) catalogo.push(...await documentosDe(nombre));
    }
    return catalogo;
  };
}

export async function prepararImportacion(datos, tamano) {
  const getCatalogo = catalogoArmas();
  normalizarHabilidades(datos);
  const armaAHab = await resolverHabilidadesArma(datos, getCatalogo);
  if (armaAHab === null) return null;
  aplicarResolucionesArma(datos, armaAHab);
  let updHabilidades = null;
  if (Object.keys(datos.habilidades).length) {
    updHabilidades = await elegirHabilidades(datos, tamano);
    if (updHabilidades === null) return null;
  }
  return { getCatalogo, armaAHab, updHabilidades };
}

async function elegirHabilidades(datos, tam) {
  const { DialogV2 } = foundry.applications.api;
  const cue = datos.cuerpo, men = datos.mente, esp = datos.espiritu, atr = datos.atractivo;
  const bases = {
    agilidad: cue - tam, comunicacion: esp + atr, cultura: men, hechiceria: tqRound((men + esp) / 3), percepcion: tqRound((men + esp) / 2), vigor: cue, tecnica: tqRound((men + cue) / 2)
  };

  const catalogoHabs = await documentosDe("tierras-quebradas.habilidades");
  const palabras = s => norm(s).split(/\s+/).filter(w => w.length > 2);

  const exactas = {};
  const sinMatch = {};
  for (const [nombre, total] of Object.entries(datos.habilidades)) {
    const habItem = catalogoHabs.find(d => norm(d.name) === norm(nombre));
    if (habItem) exactas[nombre] = { total, habItem };
    else sinMatch[nombre] = total;
  }

  const conCandidatos = {};
  for (const [nombre, total] of Object.entries(sinMatch)) {
    const pals = new Set(palabras(nombre));
    const candidatos = catalogoHabs
      .map(d => ({ d, score: palabras(d.name).filter(w => pals.has(w)).length }))
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(x => x.d);
    conCandidatos[nombre] = { total, candidatos };
  }

  let resoluciones = {};
  const entradas = Object.entries(conCandidatos).filter(([, v]) => v.candidatos.length > 0);
  if (entradas.length) {
    const t = clave => game.i18n.localize(`TQ.Importer.${clave}`);
    const filas = entradas.map(([nombre, { total, candidatos }], i) => `
      <tr>
        <td style="padding:4px 8px;font-weight:bold;">${nombre} <span style="color:#888;font-weight:normal;">(${total})</span></td>
        <td style="padding:4px 8px;">
          <select name="h${i}" style="width:100%;">
            <option value="">${t("ValorNumerico")}</option>
            ${candidatos.map(c => `<option value="${c.name}">${c.name}</option>`).join("")}
          </select>
        </td>
      </tr>`).join("");

    const html = `
      <p style="margin:0 0 8px;font-size:13px;color:#555;">${t("HabilidadesAyuda")}</p>
      <table style="width:100%;border-collapse:collapse;">
        <thead><tr>
          <th style="text-align:left;padding:4px 8px;border-bottom:1px solid #ccc;">${t("ColTexto")}</th>
          <th style="text-align:left;padding:4px 8px;border-bottom:1px solid #ccc;">${t("ColHabilidadCompendio")}</th>
        </tr></thead>
        <tbody>${filas}</tbody>
      </table>`;

    const resultado = await DialogV2.prompt({
      window: { title: t("ResolverHabilidades"), resizable: true }, position: { width: 500 }, content: html, ok: { label: game.i18n.localize("TQ.Botones.Importar"), callback: (_ev, button) => {
        const form = button.form;
        return Object.fromEntries(entradas.map(([nombre], i) => [nombre, form.elements[`h${i}`]?.value ?? ""]));
      }}
    }).catch(() => null);

    if (resultado === null) return null;
    resoluciones = resultado;
  }

  const upd = {};
  const aplicar = (nombre, total, habItem) => {
    const baseValor = bases[habItem.system.base] ?? 0;
    upd[`system.habilidades.${nombre}`] = { base: habItem.system.base, nivel: Math.max(0, total - baseValor), estorbo: habItem.system.estorbo ?? 0 };
  };

  for (const [nombre, { total, habItem }] of Object.entries(exactas)) aplicar(nombre, total, habItem);

  for (const [nombre, { total }] of Object.entries(conCandidatos)) {
    const habItem = resoluciones[nombre] ? catalogoHabs.find(d => d.name === resoluciones[nombre]) : null;
    if (habItem) aplicar(nombre, total, habItem);
    else upd[`system.habilidades.${nombre}`] = total;
  }

  return upd;
}

export function datosProteccion(datos) {
  if (!(datos.proteccion > 0)) return [];
  return [{ name: game.i18n.localize("TQ.General.Proteccion"), type: "armadura", system: { proteccion: datos.proteccion, tipo: datos.proteccionTipo } }];
}

export function prepararArmas(datos, catalogo, armaAHab, actor) {
  const items = [], habilidades = {};
  for (const a of datos.armas) {
    const doc = buscarArma(catalogo, a);
    if (doc) {
      const datosArma = datosArmaCatalogo(doc, a, datos.habilidades, actor);
      items.push(datosArma);
      const habClave = datosArma.system.habilidad;
      if (a.nivel) habilidades[`system.habilidades.${ARMA_A_HABILIDAD_PNJ[habClave] ?? habClave}`] = a.nivel;
      continue;
    }
    const hab = armaAHab.get(norm(a.nombre)) ?? a.nombre;
    const conSuNombre = Object.entries(datos.habilidades).find(([h]) => norm(h) === norm(a.nombre))?.[1];
    const nivel = a.nivel || conSuNombre || datos.habilidades[hab];
    items.push({ name: a.nombre, type: "arma", system: { habilidad: hab, danoArma: a.dano, propiedades: a.propiedades, alcance: a.alcance, descripcion: a.descripcion } });
    if (nivel) habilidades[`system.habilidades.${hab}`] = nivel;
  }
  return { items, habilidades };
}

export async function volcarImportacion(actor, items, habilidades) {
  if (Object.keys(habilidades).length) await actor.update(habilidades);
  if (items.length) await actor.createEmbeddedDocuments("Item", items);
}

export async function soltarFijos(actor) {
  const { derivadas: d, salud: s } = actor.system;
  const [md1m, md2m] = actor.mDanoFormula();
  const upd = {};
  if (d.fuerzaFija === actor.fuerzaFormula()) upd["system.derivadas.fuerzaFija"] = null;
  if (d.mDano1mFijo === md1m) upd["system.derivadas.mDano1mFijo"] = null;
  if (d.mDano2mFijo === md2m) upd["system.derivadas.mDano2mFijo"] = null;
  if (s.pvMaxFijo === actor.pvMaxFormula()) upd["system.salud.pvMaxFijo"] = null;
  if (Object.keys(upd).length) await actor.update(upd);
}
