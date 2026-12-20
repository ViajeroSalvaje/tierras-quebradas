import { leerArmas } from "../helpers/importerArmaResolver.mjs";
import { norm, documentosDe, prepararImportacion, datosProteccion, prepararArmas, volcarImportacion, soltarFijos } from "../helpers/importerComun.mjs";

const { HandlebarsApplicationMixin, ApplicationV2 } = foundry.applications.api;

export class AutomataImporter extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "tq-automata-importer", classes: ["tierras-quebradas", "pnj-importer"], position: { width: 560, height: 520 }, window: { title: "TQ.Importer.TituloAutomata", resizable: true }
  };

  static PARTS = {
    form: { template: "systems/tierras-quebradas/templates/apps/automata-importer.hbs" }
  };

  get title() { return game.i18n.localize("TQ.Importer.TituloAutomata"); }

  static EJEMPLO = `LA ARAÑA DE BRONCE
La araña, del tamaño de un toro, está formada por piezas articuladas recubiertas de un exoesqueleto de bronce.
La araña puede convertirse en un ser inmaterial gastando 3 PM.
CUE: 10 ATR: - PV: 24 | 12 | 6
MEN: 2 FUE: 14 Mod al Daño: +5/+7
ESP: 8 TAM: +4 Al impacto: 0
Protección: 5 (dura).
Armas:
Mordisco 17. Daño 3+5. Puede agarrar. Inyecta un veneno paralizante de Potencia 10.
Habilidades: Atletismo 11, Esquivar 14, Pelea 17, Percatarse 7, Trepar 11.
Rasgos y poderes: Mordisco (1 VM), Veneno (1 VM), Volverse inmaterial (3 VM).
Movimiento: Caminar, medio.`;

  static open() {
    return new AutomataImporter().render(true);
  }

  async _prepareContext(options) {
    return { ejemploTexto: AutomataImporter.EJEMPLO };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    this.element.querySelector(".automata-import-btn")?.addEventListener("click", () => {
      const texto = this.element.querySelector(".pnj-raw-text")?.value ?? "";
      this._importar(texto.trim());
    });
  }

  async _importar(raw) {
    if (!raw) return ui.notifications.warn(game.i18n.localize("TQ.Importer.WarnPegaAutomata"));
    const datos = AutomataImporter._parsear(raw);
    if (!datos.nombre) return ui.notifications.warn(game.i18n.localize("TQ.Importer.WarnNombreAutomata"));

    const prep = await prepararImportacion(datos, datos.tamano);
    if (!prep) return;
    const { getCatalogo, armaAHab, updHabilidades } = prep;

    const actor = await Actor.create({
      name: datos.nombre, type: "automata", img: "icons/svg/mystery-man.svg", system: {
        caracteristicas: {
          cuerpo: { valor: datos.cuerpo }, mente: { valor: datos.mente }, espiritu: { valor: datos.espiritu }, atractivo: { valor: datos.atractivo }, tamano: { valor: datos.tamano }
        },
        derivadas: {
          fuerzaFija: datos.fuerza, mDano1mFijo: datos.mDano1m, mDano2mFijo: datos.mDano2m
        },
        salud: {
          pvMaxFijo: datos.pvMax, pvMax: { valor: datos.pvMax }, pvActual: { valor: datos.pvMax }, pvGrave: { valor: datos.pvGrave }, pvLeve: { valor: datos.pvLeve }
        },
        proteccion: { valor: datos.proteccion, tipo: datos.proteccionTipo },
        alImpacto: datos.alImpacto,
        valorMagico: datos.valorMagico,
        coste: datos.valorMagico * 1000,
        movimiento: datos.movimiento,
        notas: datos.notas
      }
    });
    if (!actor) return;
    await soltarFijos(actor);

    const items = datosProteccion(datos);

    const armas = prepararArmas(datos, await getCatalogo(), armaAHab, actor);
    items.push(...armas.items);

    const catalogoBestiario = await documentosDe("tierras-quebradas.rasgos-bestiario");

    for (const p of datos.poderesItems) {
      const doc = catalogoBestiario.find(d => norm(d.name) === norm(p.nombre));
      if (doc) items.push(doc.toObject());
      else items.push({ name: p.nombre, type: "caracteristicaBestiario", system: { tipo: "rasgo", vm: p.vm, dano: p.dano ?? "", descripcion: p.descripcion ?? "" } });
    }

    for (const d of datos.debilidadesItems) {
      const doc = catalogoBestiario.find(dd => norm(dd.name) === norm(d.nombre));
      if (doc) items.push(doc.toObject());
      else items.push({ name: d.nombre, type: "caracteristicaBestiario", system: { tipo: "debilidad" } });
    }

    await volcarImportacion(actor, items, { ...updHabilidades, ...armas.habilidades });

    ui.notifications.info(game.i18n.format("TQ.Importer.InfoAutomata", { nombre: datos.nombre }));
    this.close();
    actor.sheet.render(true);
  }

  static _parsear(raw) {
    const texto = raw.replace(/-\n\s*/g, "-").replace(/\n/g, " ").replace(/\s{2,}/g, " ");
    const lineas = raw.split("\n").map(l => l.trim()).filter(Boolean);

    const nombreRaw = lineas[0] ?? "";
    const nombre = nombreRaw.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

    const esCaract = (l) => /CUE:|MEN:|ESP:/i.test(l);
    const caractIdx = lineas.findIndex(esCaract);
    const descLineas = lineas.slice(1, caractIdx > 1 ? caractIdx : 1);
    const notas = descLineas.join("\n");

    const int = (re, t = texto) => parseInt(t.match(re)?.[1]) || 0;
    const intSig = (re, t = texto) => { const m = t.match(re); return m ? (parseInt(m[1]) || 0) : 0; };

    const cuerpo = int(/CUE:\s*(\d+)/i);
    const mente = int(/MEN:\s*(\d+)/i);
    const espiritu = int(/ESP:\s*(\d+)/i);
    const atrRaw = texto.match(/ATR:\s*([+-]?\d+|-)/i)?.[1] ?? "0";
    const atractivo = atrRaw === "-" ? 0 : (parseInt(atrRaw) || 0);
    const tamano = intSig(/TAM:\s*([+-]?\d+)/i);
    const fuerza = int(/FUE:\s*(\d+)/i) || null;
    const alImpacto = intSig(/Al\s+impacto:\s*([+-]?\d+)/i);

    const protMatch = texto.normalize("NFC").match(/Protecci[oó]n:?\s*(\d+)\s*(?:\(([^)]+)\))?/i);
    const proteccion = parseInt(protMatch?.[1]) || 0;
    const proteccionTipo = protMatch?.[2]?.toLowerCase().includes("dura") ? "dura" : "blanda";

    const modDanoStr = texto.match(/Mod\.?\s+al\s+Da[ñn]o:\s*([^\s,;]+)/i)?.[1] ?? "";
    const modDanoParts = modDanoStr.split("/");
    const mDano1m = modDanoStr ? parseInt(modDanoParts[0]) || 0 : null;
    const mDano2m = modDanoParts[1] ? (parseInt(modDanoParts[1]) || 0) : null;

    const pvMatch = texto.match(/PV:\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)/);
    const pvMax = parseInt(pvMatch?.[1]) || null;
    const pvGrave = parseInt(pvMatch?.[2]) || 0;
    const pvLeve = parseInt(pvMatch?.[3]) || 0;

    const movimientoMatch = texto.match(/Movimiento:\s*([^.]+\.?)/i);
    const movimiento = movimientoMatch?.[1]?.trim() ?? "";

    const SEC_MAP = { "habilidades": "habilidades", "armas": "armas", "rasgosy poderes": "poderesRaw", "rasgos y poderes": "poderesRaw", "poderes": "poderesRaw", "debilidades": "debilidadesRaw", "movimiento": "_fin" };
    const sec = {};
    let secKey = null;
    for (const l of lineas) {
      const m = l.match(/^(Rasgos\s+y\s+poderes|Poderes|Habilidades|Armas|Debilidades|Movimiento):/i);
      if (m) {
        const clave = m[1].toLowerCase().replace(/\s+/g, " ");
        secKey = SEC_MAP[clave] ?? clave;
        sec[secKey] = (sec[secKey] ?? "") + l.slice(m[0].length).trim();
      } else if (secKey) {
        sec[secKey] += " " + l;
      }
    }

    const habilidades = {};
    if (sec.habilidades) {
      const limpio = sec.habilidades.replace(/Movimiento:.*/i, "").replace(/\.$/, "");
      const re = /([A-Za-záéíóúñÁÉÍÓÚÑ][A-Za-záéíóúñÁÉÍÓÚÑ ]*?)\s+(\d+)/g;
      let m;
      while ((m = re.exec(limpio)) !== null) {
        const nombreHab = m[1].trim();
        if (nombreHab) habilidades[nombreHab] = parseInt(m[2]);
      }
    }

    const armas = leerArmas(sec.armas);

    const poderesItems = [];
    let valorMagico = 0;
    const poderesTexto = sec.poderesRaw ?? "";
    if (poderesTexto) {
      const reRombo = /◆\s*([^:◆]+):\s*([^◆]*)/g;
      let mr;
      while ((mr = reRombo.exec(poderesTexto)) !== null) {
        const nombre = mr[1].trim();
        const descripcion = mr[2].trim();
        if (nombre) poderesItems.push({ nombre, vm: 0, descripcion });
      }
      const sinRombos = poderesTexto.replace(/◆[^◆]*/g, "").trim();
      if (sinRombos) {
        const reVM = /([A-Za-záéíóúñÁÉÍÓÚÑ][A-Za-záéíóúñÁÉÍÓÚÑ\s]*?)\s*\((\d+)\s*VM\)/g;
        let hayVM = false;
        let mv;
        while ((mv = reVM.exec(sinRombos)) !== null) {
          const vm = parseInt(mv[2]) || 0;
          valorMagico += vm;
          poderesItems.push({ nombre: mv[1].trim(), vm });
          hayVM = true;
        }
        if (!hayVM) {
          for (const parte of sinRombos.split(",")) {
            const danoMatch = parte.match(/\((\d+d\d+[^)]*)\)/i);
            const dano = danoMatch?.[1]?.trim() ?? "";
            const nombre = parte
              .replace(/\[p\.\s*\d+\]/g, "")
              .replace(/\([^)]*\)/g, "")
              .replace(/[.;]/g, "")
              .trim();
            if (nombre) poderesItems.push({ nombre, vm: 0, dano });
          }
        }
      }
    }
    const debilidadesItems = [];
    const debilidadesTexto = sec.debilidadesRaw ?? "";
    if (debilidadesTexto) {
      for (const parte of debilidadesTexto.split(",")) {
        const nombre = parte.split(":")[0].trim();
        if (nombre) debilidadesItems.push({ nombre });
      }
    }

    return { nombre, cuerpo, mente, espiritu, atractivo, tamano, fuerza, pvMax, pvGrave, pvLeve, proteccion, proteccionTipo, mDano1m, mDano2m, alImpacto, valorMagico, movimiento, habilidades, armas, poderesItems, debilidadesItems, notas };
  }

}
