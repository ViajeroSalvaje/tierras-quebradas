import { ARMA_A_HABILIDAD_PNJ, HABILIDADES_OPCIONES } from "./habilidades.mjs";
import { modDanhoArma } from "./utils.mjs";

const _norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

const _sinPlural = s => _norm(s).replace(/s$/, "");

const _buscarPorSufijo = (nombre) => {
  const n = _sinPlural(nombre);
  return Object.values(ARMA_A_HABILIDAD_PNJ).find(h => {
    const idx = h.indexOf(" - ");
    const sufijo = idx !== -1 ? h.slice(idx + 3) : h;
    return _sinPlural(sufijo) === n || _sinPlural(sufijo.split(" ").pop()) === n;
  }) ?? null;
};

const _buscarEnCatalogo = (catalogo, nombre) => {
  const buscar = _norm(nombre);
  const primeraPalabra = buscar.split(" ")[0];
  const exactos = catalogo.filter(d => {
    const nd = _norm(d.name);
    return nd === buscar || nd.split("-").pop().trim() === buscar;
  });
  if (exactos.length) return exactos;
  return catalogo.filter(d => {
    const nd = _norm(d.name);
    return nd === primeraPalabra || nd.split("-").pop().trim() === primeraPalabra;
  });
};

const _tipoAlcance = (nombre, dano, rango) => {
  if (/arrojadiz/i.test(nombre)) return "arrojadiza";
  if (/^(arco|ballesta|honda|cañón de mano)(\s|$)/i.test(nombre)) return "proyectil";
  if (!rango) return "contacto";
  return dano.includes("+") || /^(coletazo|telaraña|lengua)/i.test(nombre) ? "arrojadiza" : "proyectil";
};

export function leerArmas(seccion) {
  if (!seccion) return [];
  const re = /([A-Za-záéíóúñÁÉÍÓÚÑ][A-Za-záéíóúñÁÉÍÓÚÑ\s]*?)\s+(?:[12]M\s+)?(\d+)\.\s*Da[ñn]o:?\s*([^.]+)\.\s*([^A-Z]*?(?=[A-ZÁÉÍÓÚÑ]|$))?/g;
  const encontradas = [...seccion.matchAll(re)];
  return encontradas.map((m, i) => {
    const resto = seccion.slice(m.index + m[0].length, encontradas[i + 1]?.index).replace(/-\s+/g, "");
    const rango = resto.match(/alcance\s+(muy\s+largo|corto|medio|largo)/i)?.[1].toLowerCase().replace(/\s+/g, " ") ?? "";
    const nombre = m[1].trim(), dano = m[3].trim();
    return {
      nombre, nivel: parseInt(m[2]), dano, propiedades: m[4]?.trim() ?? "", alcance: _tipoAlcance(nombre, dano, rango), descripcion: rango ? game.i18n.format("TQ.Importer.AlcanceDescripcion", { rango }) : ""
    };
  });
}

export function buscarArma(catalogo, arma) {
  const posibles = arma.alcance === "contacto" ? catalogo : catalogo.filter(d => d.system.alcance === arma.alcance);
  return _buscarEnCatalogo(posibles, arma.nombre)[0] ?? null;
}

const _danoDistinto = (doc, arma, actor) => {
  const catalogo = String(doc.system.danoArma ?? "").trim().toLowerCase();
  const [, basico, md] = arma.dano.match(/^(.+?)\s*\+\s*(\d+)$/) ?? [null, arma.dano, null];
  if (basico.trim().toLowerCase() !== catalogo) return true;
  if (md === null) return false;
  return Number(md) !== (doc.system.alcance === "proyectil" ? 0 : modDanhoArma(actor, doc));
};

export function datosArmaCatalogo(doc, arma, habilidades, actor) {
  const datos = doc.toObject();
  if (arma.dano && _danoDistinto(doc, arma, actor)) datos.system.danoArma = arma.dano;
  if (arma.descripcion && !datos.system.descripcion) datos.system.descripcion = arma.descripcion;
  if (arma.alcance !== "arrojadiza") return datos;
  datos.name = arma.nombre;
  if (arma.nivel && habilidades.Lanzar === arma.nivel) datos.system.habilidad = "lanzar";
  else if (arma.nivel && (datos.system.habilidad !== "lanzar" || habilidades.Lanzar)) datos.system.habilidad = arma.nombre;
  return datos;
}

const _skillsUnicas = (docs) => {
  const vistas = new Set();
  return docs
    .map(d => ARMA_A_HABILIDAD_PNJ[d.system.habilidad])
    .filter(h => h && !vistas.has(h) && vistas.add(h))
    .map(h => ({ habNombre: h }));
};

export async function resolverHabilidadesArma(datos, getCatalogo) {
  const { DialogV2 } = foundry.applications.api;
  const catalogo = await getCatalogo();

  const armaAHab = new Map();
  const pendientes = [];

  for (const [nombre, nivel] of Object.entries(datos.habilidades)) {
    const docs = _buscarEnCatalogo(catalogo, nombre);
    if (docs.length) {
      const opciones = _skillsUnicas(docs);
      if (opciones.length === 1) {
        armaAHab.set(_norm(nombre), opciones[0].habNombre);
      } else if (opciones.length > 1) {
        pendientes.push({ nombre, nivel, opciones });
      }
      continue;
    }
    const porSufijo = _buscarPorSufijo(nombre);
    if (porSufijo && porSufijo !== nombre) {
      armaAHab.set(_norm(nombre), porSufijo);
    }
  }

  for (const a of datos.armas) {
    const buscar = _norm(a.nombre);
    if (armaAHab.has(buscar)) continue;
    if (pendientes.some(p => _norm(p.nombre) === buscar)) continue;
    if (_buscarEnCatalogo(catalogo, a.nombre).length) continue;
    if (a.nivel) {
      const opciones = [
        { habNombre: a.nombre },
        ...Object.values(ARMA_A_HABILIDAD_PNJ).map(h => ({ habNombre: h }))
      ];
      pendientes.push({ nombre: a.nombre, nivel: a.nivel, opciones });
    }
  }

  if (!pendientes.length) return armaAHab;

  const filas = pendientes.map((p, i) => `
    <tr>
      <td style="padding:4px 8px;font-weight:bold;">${p.nombre} <span style="color:#888;font-weight:normal;">(${p.nivel})</span></td>
      <td style="padding:4px 8px;">
        <select name="a${i}" style="width:100%;">
          ${p.opciones.map(o => `<option value="${o.habNombre}">${o.habNombre}</option>`).join("")}
        </select>
      </td>
    </tr>`).join("");

  const html = `
    <p style="margin:0 0 8px;font-size:13px;color:#555;">${game.i18n.localize("TQ.Importer.ArmasAyuda")}</p>
    <table style="width:100%;border-collapse:collapse;">
      <thead><tr>
        <th style="text-align:left;padding:4px 8px;border-bottom:1px solid #ccc;">${game.i18n.localize("TQ.Importer.ColArma")}</th>
        <th style="text-align:left;padding:4px 8px;border-bottom:1px solid #ccc;">${game.i18n.localize("TQ.Importer.ColHabilidad")}</th>
      </tr></thead>
      <tbody>${filas}</tbody>
    </table>`;

  const resultado = await DialogV2.prompt({
    window: { title: game.i18n.localize("TQ.Importer.HabilidadesArmas"), resizable: true },
    position: { width: 460 },
    content: html,
    ok: {
      label: game.i18n.localize("TQ.Botones.Aceptar"),
      callback: (_ev, button) => {
        const form = button.form;
        return Object.fromEntries(pendientes.map((p, i) => [p.nombre, form.elements[`a${i}`]?.value ?? ""]));
      }
    }
  }).catch(() => null);

  if (resultado === null) return null;

  for (const [nombre, habNombre] of Object.entries(resultado)) {
    if (habNombre) armaAHab.set(_norm(nombre), habNombre);
  }

  return armaAHab;
}

export function normalizarHabilidades(datos) {
  const mapa = new Map();
  for (const { clave, label } of HABILIDADES_OPCIONES) {
    const canonical = game.i18n.localize(`TQ.Habilidades.${clave}`);
    mapa.set(_norm(label), canonical);
    mapa.set(_norm(canonical), canonical);
  }
  for (const nombre of [...Object.keys(datos.habilidades)]) {
    const canonical = mapa.get(_norm(nombre));
    if (!canonical || canonical === nombre) continue;
    const nivel = datos.habilidades[nombre];
    delete datos.habilidades[nombre];
    if (!(canonical in datos.habilidades)) datos.habilidades[canonical] = nivel;
  }
}

export function aplicarResolucionesArma(datos, armaAHab) {
  for (const nombre of [...Object.keys(datos.habilidades)]) {
    const resuelto = armaAHab.get(_norm(nombre));
    if (!resuelto) continue;
    const nivel = datos.habilidades[nombre];
    delete datos.habilidades[nombre];
    if (!(resuelto in datos.habilidades)) datos.habilidades[resuelto] = nivel;
  }
}
