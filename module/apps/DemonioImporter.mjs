import { leerArmas } from "../helpers/importerArmaResolver.mjs";
import { norm, documentosDe, prepararImportacion, datosProteccion, prepararArmas, volcarImportacion, soltarFijos } from "../helpers/importerComun.mjs";

const { HandlebarsApplicationMixin, ApplicationV2 } = foundry.applications.api;


export class DemonioImporter extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "tq-demonio-importer", classes: ["tierras-quebradas", "pnj-importer"],
    position: { width: 560, height: 520 },
    window: { title: "TQ.Importer.TituloDemonio", resizable: true }
  };

  static PARTS = {
    form: { template: "systems/tierras-quebradas/templates/apps/demonio-importer.hbs" }
  };

  get title() { return game.i18n.localize("TQ.Importer.TituloDemonio"); }

  static EJEMPLO = `Comadreja arco-iris DEMONIO
Conocidas como comadrejas arco-iris a falta de un nombre mejor.
CUE: 8 ATR: -3 PV: 21 | 10 | 5
MEN: 12 FUE: 11 Mod al Daño: +4/+5
ESP: 8 TAM: +3 Al impacto: 0
Protección: 1 (blanda).
Armas:
Mordisco 11. Daño 2+4. Presa.
Habilidades: Atletismo 11, Conocimiento mágico 19, Esquivar 13, Pelea 11.
Poderes:
◆ Presencia desconcertante: -2 a todas las acciones contra ella.
Movimiento: Correr, rápido.`;

  static open() {
    return new DemonioImporter().render(true);
  }

  async _prepareContext(options) {
    return { ejemploTexto: DemonioImporter.EJEMPLO };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    this.element.querySelector(".demonio-import-btn")?.addEventListener("click", () => {
      const texto = this.element.querySelector(".pnj-raw-text")?.value ?? "";
      this._importar(texto.trim());
    });
  }

  async _importar(raw) {
    if (!raw) return ui.notifications.warn(game.i18n.localize("TQ.Importer.WarnPegaDemonio"));
    const datos = DemonioImporter._parsear(raw);
    if (!datos.nombre) return ui.notifications.warn(game.i18n.localize("TQ.Importer.WarnNombreDemonio"));

    const prep = await prepararImportacion(datos, datos.tamanyo);
    if (!prep) return;
    const { getCatalogo, armaAHab, updHabilidades } = prep;

    const actor = await Actor.create({
      name: datos.nombre,
      type: "demonio",
      img: "icons/svg/mystery-man.svg",
      system: {
        caracteristicas: {
          cuerpo: { valor: datos.cuerpo },
          mente: { valor: datos.mente },
          espiritu: { valor: datos.espiritu },
          atractivo: { valor: datos.atractivo },
          tamano: { valor: datos.tamanyo }
        },
        derivadas: {
          fuerzaFija: datos.fuerza,
          mDano1mFijo: datos.mDano1m,
          mDano2mFijo: datos.mDano2m
        },
        salud: {
          pvMaxFijo: datos.pvMax, pvMax: { valor: datos.pvMax },
          pvActual: { valor: datos.pvMax },
          pvGrave: { valor: datos.pvGrave },
          pvLeve: { valor: datos.pvLeve }
        },
        proteccion: { valor: datos.proteccion, tipo: datos.proteccionTipo },
        alImpacto: datos.alImpacto,
        pm: datos.pm,
        movimiento: datos.movimiento,
        descripcion: datos.notas
      }
    });
    if (!actor) return;
    await soltarFijos(actor);

    const items = datosProteccion(datos);

    const armas = prepararArmas(datos, await getCatalogo(), armaAHab, actor);
    items.push(...armas.items);

    for (const p of datos.poderesItems) {
      items.push({
        name: p.nombre, type: "caracteristicaBestiario",
        system: { tipo: "rasgo", descripcion: p.efecto }
      });
    }

    for (const d of datos.debilidadesItems) {
      items.push({
        name: d.nombre, type: "caracteristicaBestiario",
        system: { tipo: "debilidad", descripcion: d.efecto }
      });
    }

    const catalogoOM = await documentosDe("tierras-quebradas.objetos-magicos");
    for (const o of datos.objetosMagicos) {
      const doc = catalogoOM.find(d => norm(d.name) === norm(o.nombre));
      if (doc) {
        items.push(doc.toObject());
      } else {
        items.push({
          name: o.nombre, type: "objetoMagico",
          system: { espiritu: o.espiritu, pmActual: o.pm, efecto: o.efecto }
        });
      }
    }

    await volcarImportacion(actor, items, { ...updHabilidades, ...armas.habilidades });

    ui.notifications.info(game.i18n.format("TQ.Importer.InfoDemonio", { nombre: datos.nombre }));
    this.close();
    actor.sheet.render(true);
  }

  static _parsear(raw) {
    const texto = raw.replace(/-\n\s*/g, "-").replace(/\n/g, " ").replace(/\s{2,}/g, " ");
    const lineas = raw.split("\n").map(l => l.trim()).filter(Boolean);

    const nombre = lineas[0].replace(/\s*DEMONIO\s*$/i, "").trim();

    const esCaract = (l) => /CUE:|MEN:|ESP:/i.test(l);
    const caractIdx = lineas.findIndex(esCaract);
    const desc = lineas.slice(1, caractIdx > 1 ? caractIdx : 1).join(" ");

    const int = (re, t = texto) => parseInt(t.match(re)?.[1]) || 0;
    const intSig = (re, t = texto) => { const m = t.match(re); return m ? (parseInt(m[1]) || 0) : 0; };

    const cuerpo = int(/CUE:\s*(\d+)/i);
    const mente = int(/MEN:\s*(\d+)/i);
    const espiritu = int(/ESP:\s*(\d+)/i);
    const atrRaw = texto.match(/ATR:\s*([+-]?\d+|-)/i)?.[1] ?? "0";
    const atractivo = atrRaw === "-" ? 0 : (parseInt(atrRaw) || 0);
    const tamanyo = intSig(/TAM:\s*([+-]?\d+)/i);

    const fuerza = int(/FUE:\s*(\d+)/i) || null;
    const pm = int(/PM:\s*(\d+)/i, texto.replace(/\([^)]*\)/g, ""));
    const alImpacto = intSig(/Al\s+impacto:\s*([+-]?\d+)/i);
    const modDanoStr = texto.match(/Mod\.?\s+al\s+Da[ñn]o:\s*([^\s,;]+)/i)?.[1] ?? "";
    const modDanoParts = modDanoStr.split("/");
    const mDano1m = modDanoStr ? parseInt(modDanoParts[0]) || 0 : null;
    const mDano2m = modDanoParts[1] ? (parseInt(modDanoParts[1]) || 0) : null;

    const pvMatch = texto.match(/PV:\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)/);
    const pvMax = parseInt(pvMatch?.[1]) || null;
    const pvGrave = parseInt(pvMatch?.[2]) || 0;
    const pvLeve = parseInt(pvMatch?.[3]) || 0;

    const protLine = lineas.find(l => /protecc/i.test(l)) ?? "";
    const protMatch = protLine.normalize("NFC").match(/Protecci[oó]n:?\s*(\d+)\s*(?:\(([^)]+)\))?/i)
      ?? texto.normalize("NFC").match(/Protecci[oó]n:?\s*(\d+)\s*(?:\(([^)]+)\))?/i);
    const proteccion = parseInt(protMatch?.[1]) || 0;
    const proteccionTipo = protMatch?.[2]?.toLowerCase().includes("dura") ? "dura" : "blanda";

    const movimientoMatch = texto.match(/Movimiento:\s*([^.]+\.?)/i);
    const movimiento = movimientoMatch?.[1]?.trim() ?? "";

    const SEC_MAP = {
      "habilidades": "habilidades",
      "armas": "armas",
      "poderes": "poderes",
      "debilidades": "debilidades",
      "objetosmagicos": "objetosMagicos",
      "objetosmágicos": "objetosMagicos"
    };
    const sec = {};
    let secKey = null;
    for (const l of lineas) {
      const m = l.match(/^(Habilidades|Armas|Poderes|Debilidades|Objetos m[áa]gicos):/i);
      if (m) {
        secKey = SEC_MAP[m[1].toLowerCase().replace(/\s+/g, "")] ?? m[1].toLowerCase();
        sec[secKey] = (sec[secKey] ?? "") + l.slice(m[0].length).trim();
      } else if (secKey) {
        sec[secKey] += " " + l;
      }
    }

    const habilidades = {};
    if (sec.habilidades) {
      const limpio = sec.habilidades.replace(/Movimiento:.*/i, "").replace(/\.$/, "");
      const re = /([A-Za-záéíóúñÁÉÍÓÚÑ][A-Za-záéíóúñÁÉÍÓÚÑ: ]*?)\s+(\d+)/g;
      let m;
      while ((m = re.exec(limpio)) !== null) {
        const nombreHab = m[1].trim();
        if (nombreHab) habilidades[nombreHab] = parseInt(m[2]);
      }
    }

    const armas = leerArmas(sec.armas);

    const parsearEntradas = (texto) => {
      if (!texto) return [];
      return texto.split(/◆|•|\n/).map(s => s.trim()).filter(Boolean).map(entrada => {
        const sep = entrada.indexOf(":");
        if (sep > 0 && sep < 60) {
          return { nombre: entrada.slice(0, sep).trim(), efecto: entrada.slice(sep + 1).trim() };
        }
        return { nombre: entrada, efecto: "" };
      });
    };

    const poderes = sec.poderes ? sec.poderes.replace(/Movimiento:.*/i, "").trim() : "";
    const debilidades = sec.debilidades ? sec.debilidades.replace(/Movimiento:.*/i, "").trim() : "";
    const poderesItems = parsearEntradas(poderes);
    const debilidadesItems = parsearEntradas(debilidades);

    const notas = desc || "";

    const objetosMagicos = [];
    if (sec.objetosMagicos) {
      const entradas = sec.objetosMagicos.split(/◆|•/).map(s => s.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
      for (const entrada of entradas) {
        const m = entrada.match(/^(.+?)\s*\(ESP:?\s*(\d+)[,\s]+PM:?\s*(\d+)[^)]*\)\.\s*([\s\S]*)/i);
        if (m) {
          objetosMagicos.push({ nombre: m[1].trim(), espiritu: parseInt(m[2]) || 0, pm: parseInt(m[3]) || 0, efecto: m[4].trim() });
        } else {
          objetosMagicos.push({ nombre: entrada.replace(/\([\s\S]*?\)/, "").trim(), espiritu: 0, pm: 0, efecto: "" });
        }
      }
    }

    return {
      nombre, cuerpo, mente, espiritu, atractivo, tamanyo,
      fuerza, pvMax, pvGrave, pvLeve,
      proteccion, proteccionTipo, mDano1m, mDano2m, pm, alImpacto,
      movimiento, habilidades, armas,
      poderes, debilidades, poderesItems, debilidadesItems,
      objetosMagicos, notas
    };
  }

}
