import { ARMA_A_HABILIDAD_PNJ } from "../helpers/habilidades.mjs";
import { leerArmas } from "../helpers/importerArmaResolver.mjs";
import { norm, documentosDe, prepararImportacion, datosProteccion, prepararArmas, volcarImportacion, soltarFijos } from "../helpers/importerComun.mjs";

const { HandlebarsApplicationMixin, ApplicationV2 } = foundry.applications.api;

export class PNJImporter extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "tq-pnj-importer", classes: ["tierras-quebradas", "pnj-importer"], position: { width: 560, height: 520 }, window: { title: "TQ.Importer.TituloPNJ", resizable: true }
  };

  static PARTS = {
    form: { template: "systems/tierras-quebradas/templates/apps/pnj-importer.hbs" }
  };

  get title() { return game.i18n.localize("TQ.Importer.TituloPNJ"); }

  static EJEMPLO = `Bandido de Caminos
Mercenario sin escrúpulos que asalta viajeros en los senderos del reino.
CUE: 8 MEN: 5 ESP: 4 ATR: -1 TAM: 0
PV: 14 | 7 | 4
FUE: 8 Mod. al Daño: 1/2
PM: 4 Protección: 2
Habilidades:
Pelea 8 Sigilo 7 Percatarse 6 Buscar 5 Atletismo 7 Esquivar 6
Armas:
Espada 10. Daño: 2+2.
Cuchillo 8. Daño: 1+1.
Hechizos:
Bendiciones:
Escudo de Fe (ESP: 1) Mano Sanadora (ESP: 2, PM: 3)
Ventajas: Sangre Fría (2 PP), Reflejos Rápidos (1 PP)
Desventajas: Codicioso (1 PP)
Rasgos: Intimidante, Ágil`;

  static open() {
    return new PNJImporter().render(true);
  }

  async _prepareContext(options) {
    return { ejemploTexto: PNJImporter.EJEMPLO };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    this.element.querySelector(".pnj-import-btn")?.addEventListener("click", () => {
      const texto = this.element.querySelector(".pnj-raw-text")?.value ?? "";
      this._importar(texto.trim());
    });
  }

  async _importar(raw) {
    if (!raw) return ui.notifications.warn(game.i18n.localize("TQ.Importer.WarnPegaPNJ"));
    const datos = PNJImporter._parsear(raw);
    if (!datos.nombre) return ui.notifications.warn(game.i18n.localize("TQ.Importer.WarnNombrePNJ"));

    const prep = await prepararImportacion(datos, datos.tamano);
    if (!prep) return;
    const { getCatalogo, armaAHab, updHabilidades } = prep;

    const actor = await Actor.create({
      name: datos.nombre, type: "pnj", img: "icons/svg/mystery-man.svg", system: {
        caracteristicas: {
          cuerpo: { valor: datos.cuerpo }, mente: { valor: datos.mente }, espiritu: { valor: datos.espiritu }, atractivo: { valor: datos.atractivo }, tamano: { valor: datos.tamano }
        }, derivadas: {
          fuerzaFija: datos.fuerza, mDano1mFijo: datos.mDano1m, mDano2mFijo: datos.mDano2m
        }, salud: {
          pvMaxFijo: datos.pvMax, pvMax: { valor: datos.pvMax }, pvActual: { valor: datos.pvMax }, pvGrave: { valor: datos.pvGrave }, pvLeve: { valor: datos.pvLeve }
        }, pm: datos.pm, notas: datos.notas, filiacion: datos.filiacion, deidad: datos.deidad, deidad2: datos.deidad2
      }
    });
    if (!actor) return;
    await soltarFijos(actor);

    const items = datosProteccion(datos);

    const armas = prepararArmas(datos, await getCatalogo(), armaAHab, actor);
    items.push(...armas.items);

    const catalogoHechizos = await documentosDe("tierras-quebradas.hechizos");

    for (const h of datos.hechizos) {
      const doc = catalogoHechizos.find(d => norm(d.name) === norm(h.nombre));
      if (doc) {
        const itemData = doc.toObject();
        itemData.system.nivelLanzamiento = h.nivel;
        items.push(itemData);
      } else {
        items.push({
          name: h.nombre, type: "hechizo", system: { dificultad: h.dificultad, pmCoste: h.pmCoste, pmMax: h.pmMax, nivelLanzamiento: h.nivel }
        });
      }
    }

    const catalogoBendiciones = await documentosDe("tierras-quebradas.bendiciones");

    for (const b of datos.bendiciones) {
      const familia = ["respeto de ", "resistencia a"].find(f => norm(b.nombre).startsWith(f));
      const exacta = catalogoBendiciones.find(d => norm(d.name) === norm(b.nombre));
      const doc = exacta ?? (familia && catalogoBendiciones.find(d => norm(d.name).startsWith(familia)));
      if (doc) {
        items.push({ ...doc.toObject(), name: exacta ? doc.name : b.nombre });
      } else {
        items.push({
          name: b.nombre, type: "bendicion", system: { coste: b.coste, pmCoste: b.pmCoste, tipo: b.pmCoste > 0 ? "activa" : "pasiva" }
        });
      }
    }

    const catalogoVentajas = await documentosDe("tierras-quebradas.ventajas");

    for (const v of datos.ventajas) {
      const doc = catalogoVentajas.find(d => norm(d.name) === norm(v.nombre));
      if (doc) {
        items.push(doc.toObject());
      } else {
        items.push({ name: v.nombre, type: "ventaja", system: { coste: v.coste, tipo: v.tipo } });
      }
    }

    const catalogoRasgos = await documentosDe("tierras-quebradas.rasgos");

    for (const r of datos.rasgos) {
      const doc = catalogoRasgos.find(d => norm(d.name) === norm(r.nombre));
      if (doc) {
        items.push(doc.toObject());
      } else {
        items.push({ name: r.nombre, type: "rasgo" });
      }
    }

    const catalogoOM = await documentosDe("tierras-quebradas.objetos-magicos");
    for (const o of datos.objetosMagicos) {
      const doc = catalogoOM.find(d => norm(d.name) === norm(o.nombre));
      if (doc) items.push(doc.toObject());
      else items.push({ name: o.nombre, type: "objetoMagico", system: { espiritu: o.espiritu, pmActual: o.pm, pmMax: o.pm, sintonizacion: o.sintonizacion, efecto: o.efecto } });
    }

    for (const o of datos.objetos) {
      items.push({ name: o.nombre, type: "objeto", system: { descripcion: o.descripcion, precio: o.precio, carga: o.peso } });
    }

    await volcarImportacion(actor, items, { ...updHabilidades, ...armas.habilidades });

    ui.notifications.info(game.i18n.format("TQ.Importer.InfoPNJ", { nombre: datos.nombre }));
    this.close();
    actor.sheet.render(true);
  }


  static _parsear(raw) {
    const texto = raw.replace(/-\n\s*/g, "-").replace(/\n/g, " ").replace(/\s{2,}/g, " ");
    const lineas = raw.split("\n").map(l => l.trim()).filter(Boolean);

    const nombre = lineas[0] ?? "";

    const esCaract = (l) => /CUE:|MEN:|ESP:/i.test(l);
    const caractIdx = lineas.findIndex(esCaract);
    const desc = lineas.slice(1, caractIdx > 1 ? caractIdx : 1).join(" ");

    const int = (re, t = texto) => parseInt(t.match(re)?.[1]) || 0;
    const intSig = (re, t = texto) => { const m = t.match(re); return m ? (parseInt(m[1]) || 0) : 0; };

    const campoLinea = (etiqueta) => lineas.find(l => new RegExp(`^${etiqueta}:`, "i").test(l))?.replace(new RegExp(`^${etiqueta}:\\s*`, "i"), "").trim() ?? "";
    const normFiliacion = (s) => {
      const norm = s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
      const validas = ["ley", "caos", "elementos", "antepasados", "sincretismo"];
      return validas.includes(norm) ? norm : "";
    };
    const filiacion = normFiliacion(campoLinea("Filiaci[oó]n"));
    const deidad = campoLinea("Deidad");
    const deidad2 = campoLinea("Deidad2");

    const cuerpo = int(/CUE:\s*(\d+)/i);
    const mente = int(/MEN:\s*(\d+)/i);
    const espiritu = int(/ESP:\s*(\d+)/i);
    const atractivo = intSig(/ATR:\s*([+-]?\d+)/i);
    const tamano = intSig(/TAM:\s*([+-]?\d+)/i);
    const fuerza = int(/FUE:\s*(\d+)/i) || null;
    const pm = int(/PM:\s*(\d+)/i, texto.replace(/\([^)]*\)/g, ""));
    const protLine = lineas.find(l => /protecc/i.test(l)) ?? "";
    const protMatch = protLine.normalize("NFC").match(/Protecci[oó]n:?\s*(\d+)\s*(?:\(([^)]+)\))?/i)
      ?? texto.normalize("NFC").match(/Protecci[oó]n:?\s*(\d+)\s*(?:\(([^)]+)\))?/i);
    const proteccion = parseInt(protMatch?.[1]) || 0;
    const proteccionTipo = protMatch?.[2]?.toLowerCase().includes("dura") ? "dura" : "blanda";
    const modDanoStr = texto.match(/Mod\.\s*al\s*Da[ñn]o:\s*([^\s,]+)/i)?.[1] ?? "";
    const modDanoParts = modDanoStr.split("/");
    const mDano1m = modDanoStr ? parseInt(modDanoParts[0]) || 0 : null;
    const mDano2m = modDanoParts[1] ? (parseInt(modDanoParts[1]) || 0) : null;

    const pvMatch = texto.match(/PV:\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)/);
    const pvMax = parseInt(pvMatch?.[1]) || null;
    const pvGrave = parseInt(pvMatch?.[2]) || 0;
    const pvLeve = parseInt(pvMatch?.[3]) || 0;

    const secRe = /(Bendiciones[^:]*:|Hechizos:|Habilidades\s+m[áa]gicas:|Habilidades:|Armas:|Ventajas:|Desventajas:|Rasgos:|Objetos\s+m[áa]gicos:|Objetos:)/gi;
    const partes = texto.split(secRe);
    const sec = {};
    for (let i = 1; i < partes.length; i += 2) {
      let clave = partes[i].toLowerCase().replace(/\s+/g, "_").replace(/[áa]/, "a").replace(":", "");
      if (clave.startsWith("bendiciones")) clave = "bendiciones";
      sec[clave] = partes[i + 1] ?? "";
    }

    const sufijoAHabPNJ = {};
    for (const nombre of Object.values(ARMA_A_HABILIDAD_PNJ)) {
      const idx = nombre.indexOf(" - ");
      if (idx !== -1) sufijoAHabPNJ[nombre.slice(idx + 3).toLowerCase()] = nombre;
    }

    const habilidades = {};
    const parsearHabs = (t) => {
      const limpio = t.replace(/[A-Za-záéíóúñÁÉÍÓÚÑ][A-Za-záéíóúñÁÉÍÓÚÑ\s]*:/g, " ");
      const re = /([A-Za-záéíóúñÁÉÍÓÚÑ][A-Za-záéíóúñÁÉÍÓÚÑ ]*?)\s+(\d+)/g;
      let m;
      while ((m = re.exec(limpio)) !== null) {
        const nombre = m[1].trim();
        if (!nombre) continue;
        const clave = sufijoAHabPNJ[nombre.toLowerCase()] ?? nombre;
        habilidades[clave] = parseInt(m[2]);
      }
    };
    if (sec.habilidades) parsearHabs(sec.habilidades);
    if (sec.habilidades_magicas) parsearHabs(sec.habilidades_magicas);

    const armas = leerArmas(sec.armas);

    const hechizos = [];
    if (sec.hechizos) {
      const re = /([A-Za-záéíóúñÁÉÍÓÚÑ][A-Za-záéíóúñÁÉÍÓÚÑ\s]*?)(?:\s+(\d+))?\s*\(Dif\.\s*(\d+)[,|]\s*PM\s*(\d+)(?:-(\d+))?/g;
      let m;
      while ((m = re.exec(sec.hechizos)) !== null) {
        const nombreHechizo = m[1].trim().replace(/,\s*$/, "");
        if (!nombreHechizo) continue;
        hechizos.push({
          nombre: nombreHechizo, nivel: parseInt(m[2]) || 0, dificultad: parseInt(m[3]) || 15, pmCoste: parseInt(m[4]) || 1, pmMax: parseInt(m[5]) || 0
        });
      }
    }

    const bendiciones = [];
    if (sec.bendiciones) {
      const entradas = sec.bendiciones.match(/(?:[^,.()]|(?<=\bHab)\.)+(?:\([^)]*\))?/gi) ?? [];
      for (const entrada of entradas) {
        const nombre = entrada.replace(/\([^)]*\)/, "").replace(/\s+/g, " ").trim();
        if (!nombre) continue;
        bendiciones.push({ nombre, coste: parseInt(entrada.match(/ESP:\s*(\d+)/i)?.[1]) || 0, pmCoste: parseInt(entrada.match(/PM:\s*(\d+)/i)?.[1]) || 0 });
      }
    }

    const parsearVentajasDesventajas = (t, tipo) => {
      return t.split(/[,.]/).map(s => s.trim()).filter(Boolean).map(entrada => {
        const mCoste = entrada.match(/\((\d+)\s*PP\)/i);
        const nombre = entrada.replace(/\(.*?\)/, "").trim();
        return nombre ? { nombre, coste: parseInt(mCoste?.[1]) || 0, tipo } : null;
      }).filter(Boolean);
    };
    const ventajas = [
      ...parsearVentajasDesventajas(sec.ventajas ?? "", "ventaja"),
      ...parsearVentajasDesventajas(sec.desventajas ?? "", "desventaja")
    ];

    const rasgos = (sec.rasgos ?? "").split(/[,.]/).map(s => s.trim()).filter(Boolean).map(nombre => ({ nombre }));

    const objetosMagicos = [];
    const secOM = sec["objetos_magicos"] ?? sec["objetos_m_gicos"] ?? "";
    if (secOM) {
      const entradas = secOM.split(/◆|•/).map(s => s.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
      for (const entrada of entradas) {
        const m = entrada.match(/^(.+?)\s*\(ESP:?\s*(\d+)[,\s]+PM:?\s*(\d+)(?:[,\s]+Sint(?:onizaci[oó]n)?:?\s*(\d+))?[^)]*\)\.\s*([\s\S]*)/i);
        if (m) objetosMagicos.push({ nombre: m[1].trim(), espiritu: parseInt(m[2]) || 0, pm: parseInt(m[3]) || 0, sintonizacion: parseInt(m[4]) || 0, efecto: m[5].trim() });
        else objetosMagicos.push({ nombre: entrada.replace(/\([\s\S]*?\)/, "").trim(), espiritu: 0, pm: 0, sintonizacion: 0, efecto: "" });
      }
    }

    const objetos = [];
    const secObj = sec["objetos"] ?? "";
    if (secObj) {
      const entradas = secObj.split(/◆|•/).map(s => s.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
      for (const entrada of entradas) {
        const m = entrada.match(/^(.+?)\s*\(Precio:?\s*([\d,.]+)(?:[,\s]+Carga:?\s*([\d,.]+))?[^)]*\)\.\s*([\s\S]*)/i);
        if (m) objetos.push({ nombre: m[1].trim(), precio: parseFloat(m[2].replace(",", ".")) || 0, peso: parseFloat((m[3] ?? "0").replace(",", ".")) || 0, descripcion: m[4].trim() });
        else objetos.push({ nombre: entrada.replace(/\([\s\S]*?\)/, "").trim(), precio: 0, peso: 0, descripcion: "" });
      }
    }

    const notasParts = [];
    if (desc) notasParts.push(desc);
    if (fuerza) notasParts.push(`${game.i18n.localize("TQ.Abrev.fuerza")}: ${fuerza}`);
    if (modDanoStr) notasParts.push(`${game.i18n.localize("TQ.Secciones.ModDano")}: ${modDanoStr}`);
    const notas = notasParts.join("\n");

    return { nombre, cuerpo, mente, espiritu, atractivo, tamano, fuerza, pvMax, pvGrave, pvLeve, proteccion, proteccionTipo, mDano1m, mDano2m, pm, habilidades, armas, hechizos, bendiciones, ventajas, rasgos, objetosMagicos, objetos, notas, filiacion, deidad, deidad2 };
  }
}
