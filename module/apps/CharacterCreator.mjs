const { HandlebarsApplicationMixin, ApplicationV2 } = foundry.applications.api;
import { HABILIDADES_OPCIONES } from "../helpers/habilidades.mjs";
import { preguntarPuntosConsagrar } from "../helpers/permanentes.mjs";
import { tqRound } from "../helpers/utils.mjs";
import { getDeidadesPorIdeologia } from "../helpers/deidades.mjs";
import { VERBOS_MAGIA, ESFERAS_MAGIA, esMagiaPorElegir, etiquetaEleccion, filasEleccion, resolverElecciones, textoFaltan } from "../helpers/elecciones.mjs";

const conTextos = (o, prefijo, campos) => {
  for (const c of campos) Object.defineProperty(o, c, { get: () => game.i18n.localize(`${prefijo}.${c}`), enumerable: true, configurable: true });
  return o;
};

const GRUPOS_HABILIDADES = [
  { id: "agilidad", habs: [
    { clave: "atletismo" }, { clave: "esquivar" }, { clave: "nadar" }, { clave: "sigilo" }, { clave: "trepar" }
  ]}, { id: "comunicacion", habs: [
    { clave: "actuacion" }, { clave: "callejeo" }, { clave: "disfrazarse" }, { clave: "encanto" }, { clave: "imponerse" }, { clave: "instruir" }, { clave: "manipulacion" }, { clave: "oratoria" }, { clave: "tratarAnimales" }
  ]}, { id: "cultura", habs: [
    { clave: "academia" }, { clave: "conocimientoMagico" }, { clave: "estrategia" }, { clave: "idioma2" }, { clave: "idioma3" }, { clave: "leyendas" }, { clave: "medicina" }, { clave: "memorizar" }, { clave: "multiverso" }, { clave: "naturaleza" }, { clave: "navegacion" }, { clave: "pociones" }, { clave: "suenhos" }, { clave: "tierrasQuebradas" }
  ]}, { id: "percepcion", habs: [
    { clave: "buscar" }, { clave: "documentacion" }, { clave: "juego" }, { clave: "percatarse" }, { clave: "perspicacia" }, { clave: "rastrear" }, { clave: "seguir" }
  ]}, { id: "tecnica", habs: [
    { clave: "arco" }, { clave: "ballesta" }, { clave: "canonDeMano" }, { clave: "honda" }, { clave: "artesania" }, { clave: "forzarCerraduras" }, { clave: "hurtar" }, { clave: "manejarCarros" }, { clave: "ocultar" }, { clave: "primerosAuxilios" }
  ]}, { id: "vigor", habs: [
    { clave: "armasAsta" }, { clave: "escudo" }, { clave: "armasEspada" }, { clave: "armasMangos" }, { clave: "armasPunhal" }, { clave: "lanzar" }, { clave: "manejarBotes" }, { clave: "montar" }, { clave: "pelea" }
  ]}
].map(g => conTextos({ ...g, habs: g.habs.map(h => conTextos(h, `TQ.Creador.Habilidad.${h.clave}`, ["label"])) }, `TQ.Creador.Grupo.${g.id}`, ["label"]));

const FONDOS_INICIALES = [
  { id: "indigente", mb: 10 }, { id: "pobre", mb: 50 }, { id: "frugal", mb: 100 }, { id: "acomodado", mb: 500 }, { id: "prospero", mb: 1000 }, { id: "rico", mb: 3000 }
].map(o => conTextos(o, `TQ.Creador.Fondo.${o.id}`, ["label", "desc"]));

export const EDADES = {
  nino: { ppBonus: 8, puntosHab: 0, puntosCaract: 17, maxCuerpo: 7, maxTamanyo: 2, aleatorioCuerpo: -1, aleatorioMente: -1 }, joven: { ppBonus: 4, puntosHab: 5, puntosCaract: 18, maxCuerpo: 9, maxTamanyo: null, aleatorioCuerpo: 0, aleatorioMente: -1 }, adulto: { ppBonus: 0, puntosHab: 10, puntosCaract: 19, maxCuerpo: 9, maxTamanyo: null, aleatorioCuerpo: 0, aleatorioMente: 0 }, mayor: { ppBonus: 2, puntosHab: 15, puntosCaract: 18, maxCuerpo: 8, maxTamanyo: null, aleatorioCuerpo: -1, aleatorioMente: 0 }, viejo: { ppBonus: 4, puntosHab: 20, puntosCaract: 17, maxCuerpo: 7, maxTamanyo: null, aleatorioCuerpo: -2, aleatorioMente: 0 }, anciano: { ppBonus: 8, puntosHab: 30, puntosCaract: 15, maxCuerpo: 6, maxTamanyo: 2, aleatorioCuerpo: -3, aleatorioMente: -1 }
};
for (const [id, e] of Object.entries(EDADES)) conTextos(e, `TQ.Creador.Edad.${id}`, ["label", "rango"]);


const IDEOLOGIAS = [
  { id: "ley" }, { id: "caos" }, { id: "equilibrio" }, { id: "elementales" }, { id: "antepasados" }, { id: "sincretismo" }, { id: "sinReligion", ppBonus: 1 }
].map(o => conTextos(o, `TQ.Creador.Ideologia.${o.id}`, ["label", "desc"]));


const ACTITUDES = [
  { id: "servicial" }, { id: "atemorizado" }, { id: "pragmatico" }, { id: "rebelde" }, { id: "indiferente" }
].map(o => conTextos(o, `TQ.Creador.Actitud.${o.id}`, ["label", "desc"]));

const IDEOLOGIA_A_LEALTAD = {
  ley: "ley", caos: "caos", elementales: "elementos", antepasados: "antepasados"
};

const etiquetaPL = k => game.i18n.localize(`TQ.Creador.Lealtad.${k}`);

const HECHIZOS_POR_EDAD = { nino: 3, joven: 4, adulto: 5, mayor: 6, viejo: 7, anciano: 8 };
const PROFESIONES_MAGICAS = ["hechicero", "chamán", "chaman"];
const ESFERAS_ORDEN = ["Agua","Aire","Caos","Cuerpo","Espíritu","Fuego","Ley","Mente","Planta","Tierra"];

export class CharacterCreator extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "tq-character-creator", classes: ["tierras-quebradas", "character-creator"], position: { width: 740, height: 660 }, window: { title: "TQ.Botones.CrearPersonaje", resizable: true }
  };

  static PARTS = {
    form: {
      template: "systems/tierras-quebradas/templates/apps/character-creator.hbs", scrollable: [".cc-content"]
    }
  };

  get title() { return game.i18n.localize("TQ.Botones.CrearPersonaje"); }

  static PASOS = [
    { id: "caracteristicas" }, { id: "edad" }, { id: "especie" }, { id: "origen" }, { id: "entorno" }, { id: "profesion" }, { id: "ventajas" }, { id: "rasgos" }, { id: "equipo" }, { id: "habilidades" }, { id: "religion" }, { id: "magia" }
  ].map(o => conTextos(o, `TQ.Creador.Paso.${o.id}`, ["label", "short"]));

  _pasoIndex = 0;

  _charData = {
    nombre: "",
    metodoCaract: "distribuir", cuerpo: 7, mente: 6, espiritu: 6, atractivo: 0, tamano: 0, tiradaAleatoria: null, tiradaBruta: null, cuerpoRolled: null, menteRolled: null, espirituRolled: null,
    edadCategoria: "adulto", edadNumero: 25, puntosHab: 10,
    especieId: null, especieCostePP: 0, especieBonusMente: 0, especieBonusEsp: 0, especieBonusPuntos: 0, especieNombre: "",
    entornoId: null, entornoNombre: "", entornoHabilidades: [],
    origenId: null, origenNombre: "", origenPPBonus: 0, origenIdioma: "", origenReligion: "", origenHabilidades: [], origenElecciones: {},
    profesionId: null, profesionNombre: "", profesionHabilidades: [], profesionVentajas: [], profesionRasgos: [], profesionCostePP: 0,
    profesionElecciones: {}, entornoElecciones: {},
    especializacionIdx: null, especializacionHabilidades: [],
    ventajasElegidas: [],
    rasgosElegidos: [],
    rasgosPos: ["", ""], rasgosNeg: ["", ""],
    nivelAdquisitivo: null, fondosIniciales: 0, armaduraSeleccionadas: [], armasCaCSeleccionadas: [], armasProySeleccionadas: [], armasArrSeleccionadas: [],
    habilidadesLibres: {},
    ideologiaReligion: null, deidad: "", actitudDivina: "indiferente", religionBono: "", plRepartidos: { ley: 0, caos: 0, elementos: 0, antepasados: 0 },
    tipoMagia: null, tipoMagiaAuto: false, hechizosElegidos: [], magiaLibres: {}
  };

  _origenesCache = null;
  _entornosCache = null;
  _profesionesCache = null;
  _ventajasCache = null;
  _rasgosCache = null;
  _armaduraCache = null;
  _armasCaCCache = null;
  _armasProyCache = null;
  _armasArrCache = null;
  _idiomasCache = null;
  _hechizosCache = null;

  static async open(nombre = "") {
    const app = new CharacterCreator();
    app._charData.nombre = nombre;
    return app.render(true);
  }

  get _edadActual() { return EDADES[this._charData.edadCategoria] ?? EDADES.adulto; }

  _ppAtractivo() { return -(this._charData.atractivo * 2); }

  _calcPPBase() {
    return 10 + this._edadActual.ppBonus + this._ppAtractivo();
  }

  _calcPP() {
    return this._calcPPBase() - this._charData.especieCostePP + this._charData.origenPPBonus;
  }

  _calcNumRasgos() {
    const nombres = this._charData.ventajasElegidas.map(v => v.nombre);
    if (nombres.includes("Personalidad compleja")) return { pos: 3, neg: 3 };
    if (nombres.includes("Personalidad simple")) return { pos: 1, neg: 1 };
    return { pos: 2, neg: 2 };
  }

  _calcPPConVentajas() {
    const sum = this._charData.ventajasElegidas.reduce((acc, v) => acc + (v.coste ?? 0) * (v.cantidad ?? 1), 0)
      + this._charData.rasgosElegidos.reduce((acc, r) => acc + this._costeRasgo(r.nombre, r.coste) * (r.cantidad ?? 1), 0);
    const sinReligionBonus = this._charData.ideologiaReligion === "sinReligion" ? 1 : 0;
    return this._calcPP() + sum - (this._charData.profesionCostePP ?? 0) + sinReligionBonus + this._calcCosteMagia() + this._calcHechizosExtraCost();
  }

  _esProfesionMagica() {
    const prof = this._charData.profesionNombre.toLowerCase();
    return PROFESIONES_MAGICAS.some(p => prof.includes(p));
  }

  _magiaDeRasgo() {
    const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    for (const r of this._charData.rasgosElegidos) {
      const n = norm(r.nombre);
      if (n.includes("hechiceria")) return { tipo: "hechiceria", nombre: r.nombre, fuente: "rasgo" };
      if (n.includes("teurgia")) return { tipo: "teurgia", nombre: r.nombre, fuente: "rasgo" };
      if (n.includes("don de la magia")) return { tipo: "don", nombre: r.nombre, fuente: "rasgo" };
    }
    for (const lista of [this._charData.profesionVentajas ?? [], this._charData.profesionRasgos ?? []]) {
      for (const v of lista) {
        const n = norm(v.nombre);
        if (n.includes("hechiceria")) return { tipo: "hechiceria", nombre: v.nombre, fuente: "profesion" };
        if (n.includes("teurgia")) return { tipo: "teurgia", nombre: v.nombre, fuente: "profesion" };
      }
    }
    return null;
  }

  _calcCosteMagia(tipo) {
    tipo = tipo ?? this._charData.tipoMagia;
    if (!tipo || tipo === "sin") return 0;
    const rasgoMagia = this._magiaDeRasgo();
    if (tipo === "don" && rasgoMagia?.tipo === "don") return 0;
    if (tipo === "don") return -1;
    if (this._esProfesionMagica() && tipo === "hechiceria") return 0;
    if (rasgoMagia?.tipo === tipo) return 0;
    return this._costeMagiaManual(tipo);
  }

  _costeMagiaManual(tipo) {
    const prof = this._charData.profesionNombre.toLowerCase();
    const especie = this._charData.especieNombre.toLowerCase();
    const esSacerdote = prof.includes("sacerdote");
    const esMereni = especie.startsWith("meren");
    const tieneRebaja = especie.startsWith("mestizo") || ["noble cortesano", "sabio", "mercader"].some(p => prof.includes(p));
    if (tipo === "hechiceria") return esMereni || esSacerdote ? -3 : tieneRebaja ? -4 : -5;
    if (tipo === "teurgia") return esSacerdote ? -2 : esMereni || tieneRebaja ? -3 : -4;
    return 0;
  }

  _normalizar(texto) {
    return (texto ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  _costeRasgo(nombre, coste) {
    const tipo = this._normalizar(nombre);
    if (tipo !== "hechiceria" && tipo !== "teurgia") return coste ?? 0;
    if (tipo === "hechiceria" && this._esProfesionMagica()) return 0;
    if ((this._charData.profesionVentajas ?? []).concat(this._charData.profesionRasgos ?? []).some(v => this._normalizar(v.nombre).includes(tipo))) return 0;
    return this._costeMagiaManual(tipo);
  }

  _calcCosteStr(tipo) {
    if (this._esProfesionMagica() && tipo === "hechiceria") return game.i18n.localize("TQ.Creador.Incluido");
    const rasgoMagia = this._magiaDeRasgo();
    if (rasgoMagia?.tipo === tipo) return rasgoMagia.fuente === "profesion" ? game.i18n.localize("TQ.Creador.IncluidoProfesion") : game.i18n.localize("TQ.Creador.IncluidoRasgo");
    const costeMagia = this._calcCosteMagia(tipo);
    return costeMagia === 0 ? "0 PP" : costeMagia + " PP";
  }

  _calcHechizosBase() {
    const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const bonusHechizos = [...this._charData.ventajasElegidas, ...this._charData.rasgosElegidos]
      .filter(v => norm(v.nombre) === "hechizos")
      .reduce((acc, v) => acc + (v.cantidad ?? 1), 0);
    if (this._charData.tipoMagia === "teurgia") {
      const edad = this._charData.edadCategoria;
      return ((edad === "viejo" || edad === "anciano") ? 4 : 3) + bonusHechizos;
    }
    return (HECHIZOS_POR_EDAD[this._charData.edadCategoria] ?? 5) + bonusHechizos;
  }

  _calcHechizosExtraCost() {
    if (!["hechiceria", "teurgia"].includes(this._charData.tipoMagia)) return 0;
    const base = this._calcHechizosBase();
    const extras = Math.max(0, this._charData.hechizosElegidos.length - base);
    return -extras;
  }

  _puntosHabRestantesMagia() {
    const total = this._charData.puntosHab + this._calcPPConVentajas() * 3;
    const gastadosHab = Object.values(this._charData.habilidadesLibres).reduce((a, b) => a + b, 0);
    const gastadosMagia = Object.values(this._charData.magiaLibres).reduce((a, b) => a + b, 0);
    return total - gastadosHab - gastadosMagia;
  }

  _tirarCaracteristicasAleatorio() {
    const rolls = Array.from({ length: 4 }, () => Math.ceil(Math.random() * 6) + 3);
    rolls.sort((a, b) => a - b);
    const kept = [rolls[0], rolls[2], rolls[3]];
    const desc = [...kept].sort((a, b) => b - a);
    this._charData.tiradaBruta = rolls.map((v, i) => ({ valor: v, descartado: i === 1 })).reverse();
    this._charData.tiradaAleatoria = kept;
    this._charData.cuerpoRolled = desc[0];
    this._charData.menteRolled = desc[1];
    this._charData.espirituRolled = desc[2];
    this._aplicarEdadAleatorio();
    this.render();
  }

  _aplicarEdadAleatorio() {
    if (this._charData.metodoCaract !== "aleatorio" || !this._charData.tiradaAleatoria) return;
    const edad = this._edadActual;
    this._charData.cuerpo = Math.min(edad.maxCuerpo, Math.max(3, this._charData.cuerpoRolled + edad.aleatorioCuerpo));
    this._charData.mente = Math.min(9, Math.max(3, this._charData.menteRolled + edad.aleatorioMente + this._charData.especieBonusMente));
    this._charData.espiritu = Math.min(9, Math.max(3, this._charData.espirituRolled + this._charData.especieBonusEsp));
  }

  _datosEspecieAplicada() {
    if (this._charData.metodoCaract !== "aleatorio" || !this._charData.tiradaAleatoria) {
      return { aplicado: { cuerpo: 0, mente: 0, espiritu: 0 }, puntosRepartidos: this._charData.especieBonusPuntos };
    }
    const sinEspecie = valor => Math.min(9, Math.max(3, valor));
    return {
      aplicado: {
        cuerpo: 0,
        mente: this._charData.mente - sinEspecie(this._charData.menteRolled + this._edadActual.aleatorioMente),
        espiritu: this._charData.espiritu - sinEspecie(this._charData.espirituRolled)
      },
      puntosRepartidos: 0
    };
  }

  async _getEspecies() {
    if (this._especiesCache) return this._especiesCache;
    const pack = game.packs.get("tierras-quebradas.especies");
    if (!pack) return [];
    const docs = await pack.getDocuments();
    this._especiesCache = docs.map(d => ({
      id: d.id, name: d.name,
      costePP: d.system.costePP ?? 0, bonusPuntos: d.system.bonusPuntos ?? 0,
      bonusMente: d.system.bonusMente ?? 0, bonusEspiritu: d.system.bonusEspiritu ?? 0,
      tamanoMax: d.system.tamanoMax ?? 0,
      descripcion: d.system.descripcion ?? ""
    })).sort((a, b) => a.name.localeCompare(b.name));
    return this._especiesCache;
  }

  async _getEntornos() {
    if (this._entornosCache) return this._entornosCache;
    const pack = game.packs.get("tierras-quebradas.entornos");
    if (!pack) return [];
    const docs = await pack.getDocuments();
    this._entornosCache = docs.map(d => ({
      id: d.id, name: d.name, descripcion: d.system.descripcion ?? "", habilidades: d.system.habilidades ?? [], habStr: (d.system.habilidades ?? []).map(h => `${h.nombre ?? h.clave} +${h.bonus}`).join(", ")
    })).sort((a, b) => a.name.localeCompare(b.name));
    return this._entornosCache;
  }

  async _getProfesiones() {
    if (this._profesionesCache) return this._profesionesCache;
    const pack = game.packs.get("tierras-quebradas.profesiones");
    if (!pack) return [];
    const docs = await pack.getDocuments();
    this._profesionesCache = docs.map(d => ({
      id: d.id, name: d.name, descripcion: d.system.descripcion ?? "", costePP: d.system.costePP ?? 0, habilidades: d.system.habilidades ?? [], ventajas: d.system.ventajas ?? [], rasgos: d.system.rasgos ?? [], especializaciones: d.system.especializaciones ?? [], habStr: (d.system.habilidades ?? []).map(h => `${h.nombre ?? h.clave} +${h.bonus}`).join(", ")
    })).sort((a, b) => a.name.localeCompare(b.name));
    return this._profesionesCache;
  }

  async _getVentajas() {
    if (this._ventajasCache) return this._ventajasCache;
    const pack = game.packs.get("tierras-quebradas.ventajas");
    if (!pack) return [];
    const docs = await pack.getDocuments();
    this._ventajasCache = docs.map(d => ({
      id: d.id, name: d.name, coste: d.system.coste ?? 0, tipo: d.system.tipo ?? "ventaja", efecto: d.system.efecto ?? ""
    })).sort((a, b) => a.name.localeCompare(b.name));
    return this._ventajasCache;
  }

  async _getArmaduras() {
    if (this._armaduraCache) return this._armaduraCache;
    const pack = game.packs.get("tierras-quebradas.armamento-armaduras");
    if (!pack) return [];
    const docs = await pack.getDocuments();
    this._armaduraCache = docs.map(d => ({
      id: d.id, name: d.name, precio: d.system.precio ?? 0, carga: d.system.carga ?? 0
    })).sort((a, b) => a.name.localeCompare(b.name));
    return this._armaduraCache;
  }

  async _getArmasCaC() {
    if (this._armasCaCCache) return this._armasCaCCache;
    const pack = game.packs.get("tierras-quebradas.armamento-armas-cuerpo-a-cuerpo");
    if (!pack) return [];
    const docs = await pack.getDocuments();
    this._armasCaCCache = docs.map(d => ({
      id: d.id, name: d.name, precio: d.system.precio ?? 0, carga: d.system.carga ?? 0
    })).sort((a, b) => a.name.localeCompare(b.name));
    return this._armasCaCCache;
  }

  async _getArmasProy() {
    if (this._armasProyCache) return this._armasProyCache;
    const pack = game.packs.get("tierras-quebradas.armamento-armas-proyectiles");
    if (!pack) return [];
    const docs = await pack.getDocuments();
    this._armasProyCache = docs.map(d => ({
      id: d.id, name: d.name, precio: d.system.precio ?? 0, carga: d.system.carga ?? 0
    })).sort((a, b) => a.name.localeCompare(b.name));
    return this._armasProyCache;
  }

  async _getArmasArr() {
    if (this._armasArrCache) return this._armasArrCache;
    const pack = game.packs.get("tierras-quebradas.armamento-armas-arrojadizas");
    if (!pack) return [];
    const docs = await pack.getDocuments();
    this._armasArrCache = docs.map(d => ({
      id: d.id, name: d.name, precio: d.system.precio ?? 0, carga: d.system.carga ?? 0
    })).sort((a, b) => a.name.localeCompare(b.name));
    return this._armasArrCache;
  }

  async _getIdiomas() {
    if (this._idiomasCache) return this._idiomasCache;
    const pack = game.packs.get("tierras-quebradas.idiomas");
    if (!pack) return [];
    const docs = await pack.getDocuments();
    this._idiomasCache = docs.map(d => ({ id: d.id, name: d.name }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return this._idiomasCache;
  }

  async _getHechizos() {
    if (this._hechizosCache) return this._hechizosCache;
    const pack = game.packs.get("tierras-quebradas.hechizos");
    if (!pack) return [];
    const docs = await pack.getDocuments();
    this._hechizosCache = docs.map(d => ({
      id: d.id, name: d.name, verbo: d.system.verbo ?? "", esfera: d.system.esfera ?? "", dificultad: d.system.dificultad ?? 0, pmCoste: d.system.pmCoste ?? 1, pmMax: d.system.pmMax ?? 0, inmediato: d.system.inmediato ?? false, noPermanente: d.system.noPermanente ?? false
    })).sort((a, b) => a.name.localeCompare(b.name));
    return this._hechizosCache;
  }

  async _getRasgos() {
    if (this._rasgosCache) return this._rasgosCache;
    const pack = game.packs.get("tierras-quebradas.rasgos");
    if (!pack) return [];
    const docs = await pack.getDocuments();
    this._rasgosCache = docs.map(d => ({
      id: d.id, name: d.name, coste: d.system.coste ?? 0, tipo: d.system.tipo ?? "rasgoSobrenatural", efecto: d.system.efecto ?? "", habilidades: d.system.habilidades ?? []
    })).sort((a, b) => a.name.localeCompare(b.name));
    return this._rasgosCache;
  }

  async _getOrigenes() {
    if (this._origenesCache) return this._origenesCache;
    const pack = game.packs.get("tierras-quebradas.origenes");
    if (!pack) return [];
    const docs = await pack.getDocuments();
    this._origenesCache = docs.map(d => ({
      id: d.id, name: d.name, descripcion: d.system.descripcion ?? "", idiomaNoativo: d.system.idiomaNoativo ?? "", religion: d.system.religion ?? "", ppBonus: d.system.ppBonus ?? 0, habilidades: d.system.habilidades ?? [], ppStr: d.system.ppBonus > 0 ? "+" + d.system.ppBonus + " PP"
                 : d.system.ppBonus < 0 ? d.system.ppBonus + " PP" : null
    })).sort((a, b) => a.name.localeCompare(b.name));
    return this._origenesCache;
  }

  async _prepareContext(options) {
    const pasoId = CharacterCreator.PASOS[this._pasoIndex].id;
    const pasoLabel = CharacterCreator.PASOS[this._pasoIndex].label;
    const edad = this._edadActual;

    const pasos = CharacterCreator.PASOS.map((s, i) => ({
      ...s, num: i + 1, active: i === this._pasoIndex, done: i < this._pasoIndex
    }));

    const edades = Object.entries(EDADES).map(([k, v]) => ({
      key: k, ...v, selected: k === this._charData.edadCategoria, ppStr: (v.ppBonus >= 0 ? "+" : "") + v.ppBonus + " PP"
    }));

    const { cuerpo, mente, espiritu, atractivo, tamano } = this._charData;
    const sumCaract = cuerpo + mente + espiritu;
    const poolDistr = this._edadActual.puntosCaract + this._charData.especieBonusPuntos;
    const ptsRestantes = poolDistr - sumCaract;
    const ppAtractivo = this._ppAtractivo();
    let ppAtrStr;
    if (ppAtractivo === 0) ppAtrStr = "0 PP";
    else if (ppAtractivo > 0) ppAtrStr = "+" + ppAtractivo + " PP";
    else ppAtrStr = ppAtractivo + " PP";

    const caractLista = [
      { key: "cuerpo", label: game.i18n.localize("TQ.Caracteristicas.cuerpo"), valor: cuerpo, min: 3, max: 9 }, { key: "mente", label: game.i18n.localize("TQ.Caracteristicas.mente"), valor: mente, min: 3, max: 9 }, { key: "espiritu", label: game.i18n.localize("TQ.Caracteristicas.espiritu"), valor: espiritu, min: 3, max: 9 }
    ];
    const atrTamLista = [
      { key: "atractivo", label: game.i18n.localize("TQ.Caracteristicas.atractivo"), valor: atractivo, min: -3, max: 3, ppStr: ppAtrStr, ppMod: ppAtractivo }, { key: "tamano", label: game.i18n.localize("TQ.Caracteristicas.tamano"), valor: tamano, min: -3, max: 3, ppStr: null, ppMod: 0 }
    ];
    const rolledMap = { cuerpo: this._charData.cuerpoRolled, mente: this._charData.menteRolled, espiritu: this._charData.espirituRolled };
    const asignacionAleatoria = this._charData.tiradaAleatoria
      ? caractLista.map(c => ({
          ...c, valor: rolledMap[c.key] ?? c.valor, opciones: this._charData.tiradaAleatoria.map(v => ({ valor: v, seleccionado: v === (rolledMap[c.key] ?? c.valor) }))
        }))
      : null;

    const ptsExceso = sumCaract - poolDistr;
    const conflictoCuerpo = cuerpo > edad.maxCuerpo;
    const hayConflicto = this._charData.metodoCaract === "distribuir"
                            && (ptsExceso > 0 || conflictoCuerpo);

    const reduccionesAleatorias = (this._charData.metodoCaract === "aleatorio" && this._charData.tiradaAleatoria)
      ? [
          { label: game.i18n.localize("TQ.Caracteristicas.cuerpo"), base: this._charData.cuerpoRolled, mod: edad.aleatorioCuerpo, final: cuerpo }, { label: game.i18n.localize("TQ.Caracteristicas.mente"), base: this._charData.menteRolled, mod: edad.aleatorioMente, final: mente }
        ].filter(r => r.mod !== 0)
      : null;

    const loc = k => game.i18n.localize(k);
    const fuerzaCC = Math.max(3, cuerpo + tamano);
    const derivadasCC = {
      fuerza: fuerzaCC, dm: tqRound(fuerzaCC / 3),
      bases: [
        { key: "agilidad", label: loc("TQ.Bases.agilidad"), formula: loc("TQ.Bases.Formula.agilidad"), valor: cuerpo - tamano },
        { key: "comunicacion", label: loc("TQ.Bases.comunicacion"), formula: loc("TQ.Bases.Formula.comunicacion"), valor: espiritu + atractivo },
        { key: "cultura", label: loc("TQ.Bases.cultura"), formula: loc("TQ.Bases.Formula.cultura"), valor: mente },
        { key: "percepcion", label: loc("TQ.Bases.percepcion"), formula: loc("TQ.Bases.Formula.percepcion"), valor: tqRound((mente + espiritu) / 2) },
        { key: "vigor", label: loc("TQ.Bases.vigor"), formula: loc("TQ.Bases.Formula.vigor"), valor: cuerpo },
        { key: "tecnica", label: loc("TQ.Bases.tecnica"), formula: loc("TQ.Bases.Formula.tecnica"), valor: tqRound((mente + cuerpo) / 2) }
      ],
      hechiceria: { label: loc("TQ.Bases.hechiceria"), formula: loc("TQ.Bases.Formula.hechiceria"), valor: tqRound((mente + espiritu) / 3) }
    };

    let entornosData = null;
    let eleccionesEntorno = null;
    if (pasoId === "entorno") {
      const lista = await this._getEntornos();
      entornosData = lista.map(e => ({ ...e, selected: e.id === this._charData.entornoId }));
      const ent = this._entornosCache?.find(e => e.id === this._charData.entornoId);
      if (ent) {
        const conOpciones = (ent.habilidades ?? [])
          .map((h, i) => ({ ...h, idx: i })).filter(h => h.opciones?.length);
        if (conOpciones.length) {
          eleccionesEntorno = conOpciones.map(h => ({
            idx: h.idx, nombre: h.nombre ?? h.clave, bonus: h.bonus, opciones: h.opciones.map(op => ({
              clave: op, label: etiquetaEleccion(op), selected: (this._charData.entornoElecciones[h.idx] ?? h.clave) === op
            }))
          }));
        }
      }
    }

    let profesionesData = null;
    let eleccionesProfesion = null;
    let estadoProfesion = null;
    let especializaciones = null;
    if (pasoId === "profesion") {
      const lista = await this._getProfesiones();
      profesionesData = lista.map(p => ({
        ...p, selected: p.id === this._charData.profesionId,
        costePPStr: p.costePP > 0 ? `−${p.costePP} PP` : null
      }));
      const prof = this._profesionesCache?.find(p => p.id === this._charData.profesionId);
      if (prof) {
        const obligatorias = this._filasEleccionSinRepetir();
        const armas = (prof.habilidades ?? [])
          .map((h, i) => ({ ...h, idx: i })).filter(h => h.opciones?.length && !obligatorias.some(f => f.idx === h.idx))
          .map(h => ({
            idx: h.idx, nombre: h.nombre ?? h.clave, bonus: h.bonus, opciones: h.opciones.map(op => ({
              clave: op, label: etiquetaEleccion(op), selected: (this._charData.profesionElecciones[h.idx] ?? h.clave) === op
            }))
          }));
        const filas = [...armas, ...obligatorias.map(f => ({ ...f, obligatoria: true }))];
        if (filas.length) eleccionesProfesion = filas;
        if (obligatorias.length) {
          const faltan = obligatorias.filter(f => !f.elegida).length;
          estadoProfesion = { completo: !faltan, texto: textoFaltan(faltan) };
        }
        if (prof.especializaciones?.length) {
          especializaciones = prof.especializaciones.map((e, idx) => ({
            idx, nombre: e.nombre,
            habStr: (e.habilidades ?? []).map(h => `${h.nombre ?? h.clave} +${h.bonus}`).join(", "),
            selected: idx === this._charData.especializacionIdx
          }));
        }
      }
    }

    let origenesData = null;
    let eleccionesIdiomaOrigen = null;
    if (pasoId === "origen") {
      const lista = await this._getOrigenes();
      origenesData = lista.map(o => ({
        ...o, selected: o.id === this._charData.origenId, habStr: (o.habilidades ?? [])
          .map(h => `${h.nombre ? h.nombre : h.clave} +${h.bonus}`)
          .join(", ")
      }));
      if (this._charData.origenId) {
        const origen = this._origenesCache?.find(x => x.id === this._charData.origenId);
        if (origen) {
          const conIdioma = (origen.habilidades ?? [])
            .map((h, i) => ({ ...h, idx: i }))
            .filter(h => h.clave?.startsWith("idioma") && !h.nombre);
          if (conIdioma.length) {
            const idiomas = await this._getIdiomas();
            eleccionesIdiomaOrigen = conIdioma.map(h => ({
              idx: h.idx, bonus: h.bonus, opciones: idiomas.map(id => ({
                nombre: id.name, selected: (this._charData.origenElecciones[h.idx] ?? "") === id.name
              }))
            }));
          }
        }
      }
    }

    let especiesData = null;
    if (pasoId === "especie") {
      const especies = await this._getEspecies();
      especiesData = especies.map(e => ({
        ...e, selected: e.id === this._charData.especieId, ppCostStr: e.costePP > 0 ? "−" + e.costePP + " PP" : "0 PP", bonusPuntosStr: e.bonusPuntos > 0 ? game.i18n.format("TQ.Creador.PuntosDistribuir", { n: e.bonusPuntos }) : null, bonusCaract: this._formatBonusCaract(e)
      }));
    }

    let ventajasLista = null;
    let desventajasLista = null;
    const ventajasConteo = this._charData.ventajasElegidas.length;
    if (pasoId === "ventajas") {
      const lista = await this._getVentajas();
      const elegidos = new Set(this._charData.ventajasElegidas.map(v => v.id));
      const ppActual = this._calcPPConVentajas();
      const maxReach = ventajasConteo >= 4;
      const mapV = v => {
        const tieneEspecialidad = v.name.includes("Don para");
        const tieneNegadoPara = v.name.startsWith("Negado para");
        const elegida = this._charData.ventajasElegidas.find(e => e.id === v.id);
        const especialidad = elegida?.especialidad ?? "";
        let opcionesNegado = [];
        if (tieneNegadoPara) {
          const habBase = this._getHabilidadesBase();
          opcionesNegado = HABILIDADES_OPCIONES.filter(h => {
            const total = (habBase[h.clave] ?? 0) + (this._charData.habilidadesLibres[h.clave] ?? 0);
            return total >= 3 || especialidad === h.label;
          });
        }
        const nombreMostrado = tieneEspecialidad && especialidad ? `Don para ${especialidad}`
          : tieneNegadoPara && especialidad ? `Negado para ${especialidad}` : v.name;
        return {
          ...v, selected: elegidos.has(v.id), deshabilitada: !elegidos.has(v.id) && (
            maxReach || (v.tipo === "ventaja" && ppActual + v.coste < 0)
          ), costeBadge: v.coste < 0 ? v.coste + " PP" : "+" + v.coste + " PP",
          tieneEspecialidad, tieneNegadoPara, opcionesNegado, especialidad, nombreMostrado
        };
      };
      ventajasLista = lista.filter(v => v.tipo === "ventaja").map(mapV);
      desventajasLista = lista.filter(v => v.tipo === "desventaja").map(mapV);
    }

    let rasgosItemsData = null;
    let rasgosData = null;
    if (pasoId === "rasgos") {
      const lista = await this._getRasgos();
      const normH = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      const elegidosMap = new Map(this._charData.rasgosElegidos.map(r => [r.id, r]));
      const ppActual = this._calcPPConVentajas();
      const mapR = r => {
        const elegidoEntry = elegidosMap.get(r.id);
        const esHechizos = normH(r.name ?? "") === "hechizos";
        const tieneAfinidad = normH(r.name ?? "").startsWith("afinidad con");
        const tieneBlanco = normH(r.name ?? "").startsWith("blanco de");
        const afinidad = elegidoEntry?.afinidad ?? "";
        const blanco = elegidoEntry?.blanco ?? "";
        const nombreMostrado = tieneAfinidad && afinidad ? `Afinidad con ${afinidad}` : tieneBlanco && blanco ? `Blanco de ${blanco}` : r.name;
        const habStr = (r.habilidades ?? []).filter(h => h.clave && h.bonus)
          .map(h => {
            const op = HABILIDADES_OPCIONES.find(o => o.clave === h.clave);
            const label = op?.label ?? (h.clave.charAt(0).toUpperCase() + h.clave.slice(1));
            return `${label} +${h.bonus}`;
          }).join(", ");
        const coste = this._costeRasgo(r.name, r.coste);
        return {
          ...r, coste, selected: elegidosMap.has(r.id), deshabilitada: !elegidosMap.has(r.id) && coste < 0 && ppActual + coste < 0, costeBadge: coste < 0 ? coste + " PP" : "+" + coste + " PP", esHechizos, cantidad: esHechizos && elegidoEntry ? (elegidoEntry.cantidad ?? 1) : undefined, tieneAfinidad, afinidad, tieneBlanco, blanco, nombreMostrado, habStr
        };
      };
      rasgosItemsData = {
        sobrenaturales: lista.filter(r => r.tipo === "rasgoSobrenatural").map(mapR), sociales: lista.filter(r => r.tipo === "rasgoSocial").map(mapR)
      };
      const { pos, neg } = this._calcNumRasgos();
      while (this._charData.rasgosPos.length < pos) this._charData.rasgosPos.push("");
      while (this._charData.rasgosNeg.length < neg) this._charData.rasgosNeg.push("");
      rasgosData = {
        positivos: this._charData.rasgosPos.slice(0, pos).map((v, i) => ({ idx: i, valor: v, label: game.i18n.format("TQ.Creador.RasgoPositivo", { n: i + 1 }) })), negativos: this._charData.rasgosNeg.slice(0, neg).map((v, i) => ({ idx: i, valor: v, label: game.i18n.format("TQ.Creador.RasgoNegativo", { n: i + 1 }) }))
      };
    }

    const fuerza = Math.max(3, this._charData.cuerpo + this._charData.tamano);
    const nivelFondos = FONDOS_INICIALES.find(n => n.id === this._charData.nivelAdquisitivo) ?? null;
    const todasSeleccionadas = [
      ...this._charData.armaduraSeleccionadas, ...this._charData.armasCaCSeleccionadas, ...this._charData.armasProySeleccionadas, ...this._charData.armasArrSeleccionadas
    ];
    const mbGastado = todasSeleccionadas.reduce((s, a) => s + a.precio, 0);
    const mbRestantes = this._charData.fondosIniciales - mbGastado;
    const cargaActual = todasSeleccionadas.reduce((s, a) => s + (a.carga ?? 0), 0);
    const estorboActual = cargaActual <= fuerza ? 0 : cargaActual <= fuerza * 2 ? -2 : -4;
    const estadoCarga = cargaActual > fuerza * 4 ? "Incapacitado" : cargaActual > fuerza * 3 ? "Debilitado" : "Normal";
    const estadoCargaTexto = game.i18n.localize(`TQ.Creador.Carga.${estadoCarga}`);
    const equipoData = {
      niveles: FONDOS_INICIALES.map(n => ({ ...n, selected: n.id === this._charData.nivelAdquisitivo })), nivelFondos, fuerza, cargaNormal: fuerza, cargaMucha: fuerza * 2, cargaDebilita: fuerza * 3, cargaMaxima: fuerza * 4, mbGastado, mbRestantes, mbNegativo: mbRestantes < 0,
      cargaActual, estorboActual, estadoCarga, estadoCargaTexto
    };

    let armadurasData = null;
    let armasCaCData = null;
    let armasProyData = null;
    let armasArrData = null;
    if (pasoId === "equipo") {
      const listaArm = await this._getArmaduras();
      const selArm = new Set(this._charData.armaduraSeleccionadas.map(a => a.id));
      armadurasData = listaArm.map(a => ({ ...a, selected: selArm.has(a.id) }));

      const listaCaC = await this._getArmasCaC();
      const selCaC = new Set(this._charData.armasCaCSeleccionadas.map(a => a.id));
      armasCaCData = listaCaC.map(a => ({ ...a, selected: selCaC.has(a.id) }));

      const listaProy = await this._getArmasProy();
      const selProy = new Set(this._charData.armasProySeleccionadas.map(a => a.id));
      armasProyData = listaProy.map(a => ({ ...a, selected: selProy.has(a.id) }));

      const listaArr = await this._getArmasArr();
      const selArr = new Set(this._charData.armasArrSeleccionadas.map(a => a.id));
      armasArrData = listaArr.map(a => ({ ...a, selected: selArr.has(a.id) }));
    }

    let religionData = null;
    if (pasoId === "religion") {
      const plBase = this._charData.espiritu * 3;
      const ideologia = this._charData.ideologiaReligion;
      const pl = this._charData.plRepartidos;

      const { lealtadClave, eligeBono, esSacerdote, tieneDevocion } = this._bonoLealtad();
      const esPuritano = this._charData.origenNombre === "Puritano";

      const bonusAuto = { ley: 0, caos: 0, elementos: 0, antepasados: 0 };
      if (lealtadClave) {
        if (esSacerdote) bonusAuto[lealtadClave] += 10;
        if (tieneDevocion) bonusAuto[lealtadClave] += 5;
      }
      if (esPuritano) bonusAuto.ley += 5;

      const plTotal = {
        ley: pl.ley + bonusAuto.ley, caos: pl.caos + bonusAuto.caos, elementos: pl.elementos + bonusAuto.elementos, antepasados: pl.antepasados + bonusAuto.antepasados
      };
      const plGastado = pl.ley + pl.caos + pl.elementos + pl.antepasados;
      const plRestante = plBase - plGastado;

      const alineado = { ley: false, caos: false, elementos: false, antepasados: false };
      if (ideologia && ideologia !== "sinReligion") {
        if (ideologia === "equilibrio" || ideologia === "sincretismo") {
          const otrasMax = Math.max(plTotal.elementos, plTotal.antepasados);
          alineado.ley = plTotal.ley - otrasMax >= 10;
          alineado.caos = plTotal.caos - otrasMax >= 10;
        } else {
          for (const [k, v] of Object.entries(plTotal)) {
            const otrasMax = Math.max(...Object.entries(plTotal).filter(([ok]) => ok !== k).map(([, ov]) => ov));
            alineado[k] = v - otrasMax >= 10;
          }
        }
      }

      const soloRebIndi = ideologia === "equilibrio" || ideologia === "sinReligion";
      const actitudesFiltradas = soloRebIndi
        ? ACTITUDES.filter(a => a.id === "rebelde" || a.id === "indiferente")
        : ACTITUDES;

      const _deidadesPorIdeologia = await getDeidadesPorIdeologia();
      const deidades = ideologia ? (_deidadesPorIdeologia[ideologia] ?? []) : [];

      const plFilas = ["ley", "caos", "elementos", "antepasados"].map(k => ({
        key: k, label: etiquetaPL(k), repartidos: pl[k], bonus: bonusAuto[k], total: plTotal[k], alineado: alineado[k], puedeSubir: plRestante > 0, puedeBajar: pl[k] > 0
      }));

      religionData = {
        ideologias: IDEOLOGIAS.map(i => ({ ...i, selected: i.id === ideologia })), deidades: deidades.map(d => ({ nombre: d, selected: d === this._charData.deidad })), hayDeidades: deidades.length > 0, actitudes: actitudesFiltradas.map(a => ({ ...a, selected: a.id === this._charData.actitudDivina })), plBase, plGastado, plRestante, plFilas, hayBonus: (lealtadClave && (esSacerdote || tieneDevocion)) || esPuritano, esSacerdote, tieneDevocion, esPuritano, lealtadClave, ideologiaActiva: ideologia,
        eligeBono, puntosBono: (esSacerdote ? 10 : 0) + (tieneDevocion ? 5 : 0), opcionesBono: ["ley", "caos"].map(k => ({ key: k, label: etiquetaPL(k), selected: k === lealtadClave }))
      };
    }

    let magiaData = null;
    if (pasoId === "magia") {
      const esProfMagica = this._esProfesionMagica();
      const rasgoMagia = this._magiaDeRasgo();
      const accesoForzado = esProfMagica || !!rasgoMagia;
      const tipoForzado = rasgoMagia?.tipo || (esProfMagica ? "hechiceria" : null);
      if (accesoForzado && tipoForzado) {
        if (this._charData.tipoMagia !== tipoForzado) {
          if (!["hechiceria", "teurgia"].includes(tipoForzado)) {
            this._charData.hechizosElegidos = [];
            this._charData.magiaLibres = {};
          }
          this._charData.tipoMagia = tipoForzado;
        }
        this._charData.tipoMagiaAuto = true;
      } else if (!accesoForzado && this._charData.tipoMagiaAuto) {
        this._charData.tipoMagia = null;
        this._charData.tipoMagiaAuto = false;
      }
      const tipoActual = this._charData.tipoMagia;
      const tieneHechizos = ["hechiceria", "teurgia"].includes(tipoActual);
      const esTeurgia = tipoActual === "teurgia";
      const baseHechizos = this._calcHechizosBase();
      const baseHechiceria = tqRound((this._charData.mente + this._charData.espiritu) / 3);
      const puntosRestantes = this._puntosHabRestantesMagia();
      const espirituConsagrado = this._charData.hechizosElegidos
        .filter(h => h.permanent).reduce((s, h) => s + (h.espirituConsagrado || h.pmCoste || 1), 0);
      const extrasCount = Math.max(0, this._charData.hechizosElegidos.length - baseHechizos);

      const opcTipos = [
        { id: "sin", label: game.i18n.localize("TQ.Creador.Magia.sin.label"), costeStr: "0 PP", desc: game.i18n.localize("TQ.Creador.Magia.sin.desc") }, { id: "don", label: game.i18n.localize("TQ.Creador.Magia.don.label"), costeStr: "−1 PP", desc: game.i18n.localize("TQ.Creador.Magia.don.desc") }, { id: "hechiceria", label: game.i18n.localize("TQ.Creador.Magia.hechiceria.label"), costeStr: this._calcCosteStr("hechiceria"), desc: game.i18n.localize("TQ.Creador.Magia.hechiceria.desc") }, { id: "teurgia", label: game.i18n.localize("TQ.Creador.Magia.teurgia.label"), costeStr: this._calcCosteStr("teurgia"), desc: game.i18n.localize("TQ.Creador.Magia.teurgia.desc") }
      ].map(o => ({ ...o, selected: o.id === tipoActual }));

      let listaHechizosAgrupada = [];
      if (tieneHechizos) {
        const todos = await this._getHechizos();
        const esfFiltradas = esTeurgia ? ["Ley"] : ESFERAS_ORDEN;
        const atMax = this._charData.hechizosElegidos.length >= baseHechizos;
        listaHechizosAgrupada = esfFiltradas.map(esfera => ({
          label: game.i18n.localize(`TQ.Hechiceria.${esfera.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()}`), icono: esfera.normalize("NFD").replace(/[̀-ͯ]/g, ""), hechizos: todos.filter(h => h.esfera === esfera).map(h => {
            const sel = this._charData.hechizosElegidos.find(x => x.id === h.id);
            return {
              ...h, selected: !!sel, permanent: sel?.permanent ?? false, espirituConsagrado: sel?.espirituConsagrado ?? 0, bloqueado: h.dificultad >= 25 || (!sel && atMax), pmStr: h.pmMax ? `${h.pmCoste}–${h.pmMax}` : `${h.pmCoste}`
            };
          })
        })).filter(g => g.hechizos.length > 0);
      }

      const magiaBase = this._getMagiaBase();
      const mapHabilidad = (key, label) => {
        const prof = magiaBase[key] ?? 0;
        const libre = this._charData.magiaLibres[key] ?? 0;
        const total = baseHechiceria + prof + libre;
        return {
          key, label, base: baseHechiceria + prof, conProfesion: prof > 0, libre, total, puedeSubir: libre < 8 && puntosRestantes > 0, puedeBajar: libre > 0
        };
      };

      magiaData = {
        elecciones: this._datosEleccionMagia(), esProfMagica, rasgoMagia, accesoForzado, profesionNombre: this._charData.profesionNombre, tipoActual, opcTipos, tieneHechizos, esTeurgia, baseHechizos, elegidosCount: this._charData.hechizosElegidos.length, extrasCount, extrasCost: extrasCount, listaHechizosAgrupada, hechizosElegidos: this._charData.hechizosElegidos, verbos: VERBOS_MAGIA.map(v => mapHabilidad(v.key, v.label)), esferas: ESFERAS_MAGIA.map(e => mapHabilidad(e.key, e.label)), baseHechiceria, puntosRestantes, pmMax: this._charData.espiritu * 2, espiritu: this._charData.espiritu, espirituConsagrado, espirituLibre: this._charData.espiritu - espirituConsagrado
      };
    }

    const implementados = new Set(["caracteristicas", "edad", "especie", "origen", "entorno", "profesion", "ventajas", "rasgos", "equipo", "habilidades"]);

    let habilidadesData = null;
    if (pasoId === "habilidades") {
      const habBase = this._getHabilidadesBase();
      const puntosTotal = this._charData.puntosHab + this._calcPPConVentajas() * 3;
      const puntosGastados = Object.values(this._charData.habilidadesLibres).reduce((a, b) => a + b, 0);
      const puntosRestantes = puntosTotal - puntosGastados;
      habilidadesData = {
        puntosTotal, puntosRestantes, grupos: GRUPOS_HABILIDADES.map(g => ({
          ...g, habs: g.habs.map(h => {
            const base = habBase[h.clave] ?? 0;
            const libre = this._charData.habilidadesLibres[h.clave] ?? 0;
            const total = base + libre;
            return { ...h, base, libre, total, puedeSubir: total < 8 && puntosRestantes > 0, puedeBajar: libre > 0 && total > 0 };
          })
        }))
      };
    }

    return {
      pasoId, pasoLabel, pasoIndex: this._pasoIndex, pasos, data: { ...this._charData },
      edades, edad,
      ptsRestantes, ppAtractivo, ppAtrStr, sumCaract, caractLista, atrTamLista, asignacionAleatoria, tiradaBruta: this._charData.tiradaBruta, derivadasCC,
      hayConflicto, ptsExceso, conflictoCuerpo, reduccionesAleatorias,
      entornos: entornosData, eleccionesEntorno,
      profesiones: profesionesData, eleccionesProfesion, estadoProfesion, especializaciones,
      origenes: origenesData, eleccionesIdiomaOrigen,
      especies: especiesData,
      ventajasLista, desventajasLista, ventajasConteo, habilidadesOpciones: HABILIDADES_OPCIONES,
      ventajasProfesion: this._charData.profesionVentajas ?? [], rasgosProfesion: this._charData.profesionRasgos ?? [],
      rasgosItemsData, rasgosData,
      equipoData, armadurasData, armasCaCData, armasProyData, armasArrData,
      habilidadesData,
      religionData,
      magiaData,
      ppTotal: this._calcPPConVentajas(), puntosHab: this._charData.puntosHab + this._calcPPConVentajas() * 3 - Object.values(this._charData.habilidadesLibres).reduce((a, b) => a + b, 0), esUltimoPaso: this._pasoIndex === CharacterCreator.PASOS.length - 1, mostrarCrear: this._pasoIndex > 0, hayAnterior: this._pasoIndex > 0
    };
  }

  _getHabilidadesBase() {
    const base = {};
    const sumar = (lista, elecciones) => {
      for (const [i, h] of (lista ?? []).entries()) {
        const clave = elecciones?.[i] ?? h.clave;
        if (!clave || !h.bonus || esMagiaPorElegir(clave)) continue;
        if (VERBOS_MAGIA.some(v => v.key === clave) || ESFERAS_MAGIA.some(e => e.key === clave)) continue;
        base[clave] = (base[clave] ?? 0) + h.bonus;
      }
    };
    sumar(this._charData.entornoHabilidades, this._charData.entornoElecciones);
    sumar(this._charData.origenHabilidades, null);
    sumar(this._charData.profesionHabilidades, this._charData.profesionElecciones);
    sumar(this._charData.especializacionHabilidades, null);
    for (const r of (this._charData.rasgosElegidos ?? [])) {
      for (const h of (r.habilidades ?? [])) {
        if (!h.clave || !h.bonus) continue;
        base[h.clave] = (base[h.clave] ?? 0) + h.bonus;
      }
    }
    for (const clave of this._habilidadesNegadas()) base[clave] = (base[clave] ?? 0) - 3;
    return base;
  }

  _bonoLealtad() {
    const ideologia = this._charData.ideologiaReligion;
    const esSacerdote = this._charData.profesionNombre.toLowerCase().includes("sacerdote");
    const tieneDevocion = this._charData.rasgosElegidos.some(r => r.nombre === "Devoción");
    const eligeBono = (esSacerdote || tieneDevocion) && ["equilibrio", "sincretismo"].includes(ideologia);
    const lealtadClave = IDEOLOGIA_A_LEALTAD[ideologia] ?? (eligeBono ? this._charData.religionBono || null : null);
    return { lealtadClave, eligeBono, esSacerdote, tieneDevocion };
  }

  _habilidadesNegadas() {
    return this._charData.ventajasElegidas
      .filter(v => v.nombre?.startsWith("Negado para") && v.especialidad)
      .map(v => HABILIDADES_OPCIONES.find(h => h.label === v.especialidad)?.clave)
      .filter(Boolean);
  }

  _filasEleccionMagia() {
    return filasEleccion(this._charData.profesionHabilidades, this._charData.profesionElecciones).filter(f => esMagiaPorElegir(f.clave));
  }

  _filasEleccionSinRepetir() {
    return filasEleccion(this._charData.profesionHabilidades, this._charData.profesionElecciones)
      .filter(f => !esMagiaPorElegir(f.clave) && (f.grupo !== "habilidades" || f.clave.startsWith("idioma")));
  }

  _datosEleccionMagia() {
    const filas = this._filasEleccionMagia();
    if (!filas.length) return null;
    const faltan = filas.filter(f => !f.elegida).length;
    return {
      columnas: ["verbos", "esferas"].map(g => ({ titulo: game.i18n.localize(`TQ.Hechiceria.${g === "verbos" ? "Verbos" : "Esferas"}`), filas: filas.filter(f => f.grupo === g) })),
      completo: !faltan, estado: textoFaltan(faltan)
    };
  }

  _getMagiaBase() {
    const base = {};
    const sumar = (lista, elecciones) => {
      for (const [i, h] of (lista ?? []).entries()) {
        const clave = elecciones?.[i] ?? h.clave;
        if (!clave || !h.bonus) continue;
        if (!VERBOS_MAGIA.some(v => v.key === clave) && !ESFERAS_MAGIA.some(e => e.key === clave)) continue;
        base[clave] = (base[clave] ?? 0) + h.bonus;
      }
    };
    sumar(this._charData.profesionHabilidades, this._charData.profesionElecciones);
    sumar(this._charData.especializacionHabilidades, null);
    return base;
  }

  _formatBonusCaract(e) {
    const bonos = [];
    if (e.bonusCuerpo) bonos.push(game.i18n.localize("TQ.Abrev.cuerpo") + " " + (e.bonusCuerpo > 0 ? "+" : "") + e.bonusCuerpo);
    if (e.bonusMente) bonos.push(game.i18n.localize("TQ.Abrev.mente") + " " + (e.bonusMente > 0 ? "+" : "") + e.bonusMente);
    if (e.bonusEspiritu) bonos.push(game.i18n.localize("TQ.Abrev.espiritu") + " " + (e.bonusEspiritu > 0 ? "+" : "") + e.bonusEspiritu);
    return bonos.join(" · ") || null;
  }

  _onRender(context, options) {
    super._onRender(context, options);
    const el = this.element;

    if (this._detallesAbiertos) {
      el.querySelectorAll(".cc-hechizo-grupo").forEach(d => {
        if (this._detallesAbiertos.has(d.querySelector("summary")?.textContent?.trim())) d.open = true;
      });
      this._detallesAbiertos = null;
    }

    if (this._scrollPos != null) {
      const pos = this._scrollPos;
      this._scrollPos = null;
      requestAnimationFrame(() => {
        const content = el.querySelector(".cc-content");
        if (content) content.scrollTop = pos;
      });
    }

    for (const caract of ["cuerpo", "mente", "espiritu", "atractivo", "tamano"]) {
      const span = el.querySelector(`.cc-caract-bar-val[data-caract="${caract}"]`);
      if (span) span.textContent = this._charData[caract] ?? 0;
    }

    el.querySelectorAll(".cc-metodo-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        this._charData.metodoCaract = btn.dataset.metodo;
        if (btn.dataset.metodo === "distribuir") {
          this._charData.tiradaAleatoria = null;
          this._charData.cuerpo = 7;
          this._charData.mente = 6;
          this._charData.espiritu = 6;
        }
        this.render();
      });
    });

    el.querySelector(".cc-tirar-aleatorio")?.addEventListener("click", () => {
      this._tirarCaracteristicasAleatorio();
    });

    el.querySelectorAll(".cc-caract-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const caract = btn.dataset.caract;
        const delta = parseInt(btn.dataset.delta);
        const actual = this._charData[caract] ?? 0;
        const min = (caract === "atractivo" || caract === "tamano") ? -3 : 3;
        const max = (caract === "atractivo" || caract === "tamano") ? 3 : 9;
        this._charData[caract] = Math.max(min, Math.min(max, actual + delta));
        this.render();
      });
    });

    el.querySelectorAll(".cc-aleatorio-select").forEach(sel => {
      sel.addEventListener("change", ev => {
        const caract = ev.target.dataset.caract;
        this._charData[caract + "Rolled"] = parseInt(ev.target.value);
        this._aplicarEdadAleatorio();
        this.render();
      });
    });

    el.querySelector("#cc-nombre")?.addEventListener("input", ev => {
      this._charData.nombre = ev.target.value;
    });
    el.querySelector("#cc-edad-num")?.addEventListener("input", ev => {
      this._charData.edadNumero = parseInt(ev.target.value) || 0;
    });
    el.querySelectorAll(".edad-card").forEach(card => {
      card.addEventListener("click", () => {
        this._charData.edadCategoria = card.dataset.edad;
        this._charData.puntosHab = EDADES[card.dataset.edad]?.puntosHab ?? 0;
        this._aplicarEdadAleatorio();
        this.render();
      });
    });

    el.querySelectorAll(".entorno-card").forEach(card => {
      card.addEventListener("click", () => {
        const id = card.dataset.entornoId;
        const entorno = this._entornosCache?.find(x => x.id === id);
        if (!entorno) return;
        this._charData.entornoId = id;
        this._charData.entornoNombre = entorno.name;
        this._charData.entornoHabilidades = entorno.habilidades ?? [];
        this._charData.entornoElecciones = {};
        this.render();
      });
    });

    el.querySelectorAll(".profesion-card").forEach(card => {
      card.addEventListener("click", () => {
        const id = card.dataset.profesionId;
        const profesion = this._profesionesCache?.find(x => x.id === id);
        if (!profesion) return;
        this._charData.profesionId = id;
        this._charData.profesionNombre = profesion.name;
        this._charData.profesionHabilidades = profesion.habilidades ?? [];
        this._charData.profesionVentajas = profesion.ventajas ?? [];
        this._charData.profesionRasgos = profesion.rasgos ?? [];
        this._charData.profesionCostePP = profesion.costePP ?? 0;
        this._charData.profesionElecciones = {};
        this._charData.especializacionIdx = null;
        this._charData.especializacionHabilidades = [];
        this.render();
      });
    });

    el.querySelectorAll(".cc-especializacion-card").forEach(card => {
      card.addEventListener("click", () => {
        const idx = parseInt(card.dataset.idx);
        const prof = this._profesionesCache?.find(p => p.id === this._charData.profesionId);
        const esp = prof?.especializaciones?.[idx];
        if (!esp) return;
        this._charData.especializacionIdx = idx;
        this._charData.especializacionHabilidades = esp.habilidades ?? [];
        this.render();
      });
    });

    el.querySelectorAll(".cc-arma-select").forEach(sel => {
      sel.addEventListener("change", ev => {
        const idx = parseInt(ev.target.dataset.idx);
        const tipo = ev.target.dataset.tipo;
        if (["magia", "obligatoria"].includes(tipo)) {
          if (ev.target.value) this._charData.profesionElecciones[idx] = ev.target.value;
          else delete this._charData.profesionElecciones[idx];
          this.render();
        } else if (tipo === "profesion") {
          this._charData.profesionElecciones[idx] = ev.target.value;
        } else {
          this._charData.entornoElecciones[idx] = ev.target.value;
        }
      });
    });

    el.querySelectorAll(".origen-card").forEach(card => {
      card.addEventListener("click", () => {
        const id = card.dataset.origenId;
        const origen = this._origenesCache?.find(x => x.id === id);
        if (!origen) return;
        this._charData.origenId = id;
        this._charData.origenNombre = origen.name;
        this._charData.origenPPBonus = origen.ppBonus ?? 0;
        this._charData.origenIdioma = origen.idiomaNoativo ?? "";
        this._charData.origenReligion = origen.religion ?? "";
        this._charData.origenHabilidades = origen.habilidades ?? [];
        this.render();
      });
    });

    el.querySelectorAll(".cc-idioma-origen-select").forEach(sel => {
      sel.addEventListener("change", ev => {
        const idx = parseInt(ev.target.dataset.idx);
        this._charData.origenElecciones[idx] = ev.target.value;
      });
    });

    el.querySelectorAll(".especie-card").forEach(card => {
      card.addEventListener("click", () => {
        this._charData.especieId = card.dataset.especieId;
        this._charData.especieCostePP = parseInt(card.dataset.costePp) || 0;
        this._charData.especieBonusMente = parseInt(card.dataset.bonusMente) || 0;
        this._charData.especieBonusEsp = parseInt(card.dataset.bonusEsp) || 0;
        this._charData.especieBonusPuntos = parseInt(card.dataset.bonusPuntos) || 0;
        this._charData.especieNombre = this._especiesCache?.find(e => e.id === card.dataset.especieId)?.name ?? "";
        this._aplicarEdadAleatorio();
        this.render();
      });
    });

    el.querySelectorAll(".ventaja-especialidad-select").forEach(sel => {
      sel.addEventListener("click", ev => ev.stopPropagation());
      sel.addEventListener("change", ev => {
        ev.stopPropagation();
        const id = ev.currentTarget.closest(".ventaja-card").dataset.ventajaId;
        const ventaja = this._charData.ventajasElegidas.find(v => v.id === id);
        if (ventaja) ventaja.especialidad = ev.currentTarget.value;
        this.render();
      });
    });

    el.querySelectorAll(".ventaja-negado-select").forEach(sel => {
      sel.addEventListener("click", ev => ev.stopPropagation());
      sel.addEventListener("change", ev => {
        ev.stopPropagation();
        const id = ev.currentTarget.closest(".ventaja-card").dataset.ventajaId;
        const ventaja = this._charData.ventajasElegidas.find(v => v.id === id);
        if (!ventaja) return;
        ventaja.especialidad = ev.currentTarget.value;
        this.render();
      });
    });

    el.querySelectorAll(".ventaja-card").forEach(card => {
      card.addEventListener("click", () => {
        if (card.classList.contains("disabled")) return;
        const id = card.dataset.ventajaId;
        const idx = this._charData.ventajasElegidas.findIndex(v => v.id === id);
        if (idx >= 0) {
          this._charData.ventajasElegidas.splice(idx, 1);
        } else {
          const ventaja = this._ventajasCache?.find(x => x.id === id);
          if (ventaja) this._charData.ventajasElegidas.push(
            { id: ventaja.id, nombre: ventaja.name, coste: ventaja.coste, tipo: ventaja.tipo, efecto: ventaja.efecto, especialidad: "" }
          );
        }
        this.render();
      });
    });

    const normR = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    el.querySelectorAll(".rasgo-card").forEach(card => {
      card.addEventListener("click", () => {
        if (card.classList.contains("disabled")) return;
        const id = card.dataset.rasgoId;
        const rasgo = this._rasgosCache?.find(x => x.id === id);
        if (!rasgo) return;
        const esHechizos = normR(rasgo.name ?? "") === "hechizos";
        const idx = this._charData.rasgosElegidos.findIndex(e => e.id === id);
        if (esHechizos) {
          if (idx >= 0) {
            const entry = this._charData.rasgosElegidos[idx];
            if (this._calcPPConVentajas() + rasgo.coste >= 0)
              entry.cantidad = (entry.cantidad ?? 1) + 1;
          } else {
            this._charData.rasgosElegidos.push(
              { id: rasgo.id, nombre: rasgo.name, coste: rasgo.coste, tipo: rasgo.tipo, efecto: rasgo.efecto, habilidades: rasgo.habilidades, cantidad: 1 }
            );
          }
        } else {
          if (idx >= 0) {
            this._charData.rasgosElegidos.splice(idx, 1);
          } else {
            const esAfinidad = normR(rasgo.name ?? "").startsWith("afinidad con");
            const esBlanco = normR(rasgo.name ?? "").startsWith("blanco de");
            this._charData.rasgosElegidos.push(
              { id: rasgo.id, nombre: rasgo.name, coste: rasgo.coste, tipo: rasgo.tipo, efecto: rasgo.efecto, habilidades: rasgo.habilidades, ...(esAfinidad ? { afinidad: "" } : {}), ...(esBlanco ? { blanco: "" } : {}) }
            );
          }
        }
        this.render();
      });
    });
    el.querySelectorAll(".rasgo-menos").forEach(btn => {
      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        const id = btn.closest(".rasgo-card").dataset.rasgoId;
        const idx = this._charData.rasgosElegidos.findIndex(r => r.id === id);
        if (idx < 0) return;
        const entry = this._charData.rasgosElegidos[idx];
        if ((entry.cantidad ?? 1) <= 1) {
          this._charData.rasgosElegidos.splice(idx, 1);
        } else {
          entry.cantidad--;
        }
        this.render();
      });
    });

    el.querySelectorAll(".rasgo-afinidad-select").forEach(sel => {
      sel.addEventListener("click", ev => ev.stopPropagation());
      sel.addEventListener("change", ev => {
        const id = ev.target.closest(".rasgo-card").dataset.rasgoId;
        const entry = this._charData.rasgosElegidos.find(r => r.id === id);
        if (entry) entry.afinidad = ev.target.value;
        this.render();
      });
    });

    el.querySelectorAll(".rasgo-blanco-select").forEach(sel => {
      sel.addEventListener("click", ev => ev.stopPropagation());
      sel.addEventListener("change", ev => {
        const id = ev.target.closest(".rasgo-card").dataset.rasgoId;
        const entry = this._charData.rasgosElegidos.find(r => r.id === id);
        if (entry) entry.blanco = ev.target.value;
        this.render();
      });
    });

    el.querySelectorAll(".cc-rasgo-input").forEach(inp => {
      inp.addEventListener("input", ev => {
        const tipo = ev.target.dataset.tipo;
        const idx = parseInt(ev.target.dataset.idx);
        if (tipo === "pos") this._charData.rasgosPos[idx] = ev.target.value;
        else this._charData.rasgosNeg[idx] = ev.target.value;
      });
    });

    el.querySelectorAll(".cc-hab-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        const clave = btn.dataset.clave;
        const delta = parseInt(btn.dataset.delta);
        const libre = this._charData.habilidadesLibres[clave] ?? 0;
        this._charData.habilidadesLibres[clave] = libre + delta;
        this.render();
      });
    });

    el.querySelectorAll(".cc-ideologia-card").forEach(card => {
      card.addEventListener("click", () => {
        const id = card.dataset.ideologiaId;
        this._charData.ideologiaReligion = id;
        this._charData.deidad = "";
        if ((id === "equilibrio" || id === "sinReligion") &&
            !["rebelde", "indiferente"].includes(this._charData.actitudDivina)) {
          this._charData.actitudDivina = "indiferente";
        }
        this.render();
      });
    });

    el.querySelector(".cc-deidad-select")?.addEventListener("change", ev => {
      this._charData.deidad = ev.target.value;
    });

    el.querySelector(".cc-religion-bono-select")?.addEventListener("change", ev => {
      this._charData.religionBono = ev.target.value;
      this.render();
    });

    el.querySelectorAll(".cc-actitud-card").forEach(card => {
      card.addEventListener("click", () => {
        this._charData.actitudDivina = card.dataset.actitudId;
        this.render();
      });
    });

    el.querySelectorAll(".cc-pl-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        const rel = btn.dataset.religion;
        const delta = parseInt(btn.dataset.delta);
        const pl = this._charData.plRepartidos;
        const plBase = this._charData.espiritu * 3;
        const plGastado = pl.ley + pl.caos + pl.elementos + pl.antepasados;
        if (delta > 0 && plGastado >= plBase) return;
        if (delta < 0 && pl[rel] <= 0) return;
        pl[rel] = pl[rel] + delta;
        this.render();
      });
    });

    el.querySelectorAll(".cc-magia-tipo-card").forEach(card => {
      card.addEventListener("click", () => {
        const tipo = card.dataset.tipo;
        this._charData.tipoMagia = tipo;
        this._charData.tipoMagiaAuto = false;
        if (!["hechiceria", "teurgia"].includes(tipo)) {
          this._charData.hechizosElegidos = [];
          this._charData.magiaLibres = {};
        } else if (tipo === "teurgia") {
          this._charData.hechizosElegidos = this._charData.hechizosElegidos
            .filter(h => h.esfera === "Ley")
            .slice(0, this._calcHechizosBase());
        }
        this.render();
      });
    });

    el.querySelectorAll(".cc-hechizo-card").forEach(card => {
      card.addEventListener("click", ev => {
        if (ev.target.closest(".cc-hechizo-perm-fila")) return;
        if (card.classList.contains("bloqueado")) return;
        const id = card.dataset.hechizoId;
        const idx = this._charData.hechizosElegidos.findIndex(h => h.id === id);
        if (idx >= 0) {
          this._charData.hechizosElegidos.splice(idx, 1);
        } else {
          const hechizo = this._hechizosCache?.find(x => x.id === id);
          if (hechizo) this._charData.hechizosElegidos.push(
            { id: hechizo.id, name: hechizo.name, pmCoste: hechizo.pmCoste, pmStr: hechizo.pmMax ? `${hechizo.pmCoste}–${hechizo.pmMax}` : `${hechizo.pmCoste}`, dificultad: hechizo.dificultad, esfera: hechizo.esfera, verbo: hechizo.verbo, pmMax: hechizo.pmMax, inmediato: hechizo.inmediato, noPermanente: hechizo.noPermanente, permanent: false, espirituConsagrado: 0 }
          );
        }
        this._detallesAbiertos = new Set([...el.querySelectorAll(".cc-hechizo-grupo[open]")].map(d => d.querySelector("summary")?.textContent?.trim()));
        this._scrollPos = el.querySelector(".cc-content")?.scrollTop ?? 0;
        this.render();
      });
    });

    el.querySelectorAll(".cc-hechizo-perm").forEach(cb => {
      cb.addEventListener("click", async ev => {
        ev.stopPropagation();
        const id = ev.currentTarget.dataset.hechizoId;
        const hechizo = this._charData.hechizosElegidos.find(x => x.id === id);
        if (hechizo?.permanent) {
          hechizo.permanent = false;
          hechizo.espirituConsagrado = 0;
        } else if (hechizo && !hechizo.inmediato && !hechizo.noPermanente) {
          const min = hechizo.pmCoste || 1, max = Math.max(min, hechizo.pmMax || 0);
          const puntos = max > min ? await preguntarPuntosConsagrar(hechizo.name, min, max) : min;
          if (puntos === null) return;
          const espConsagrado = this._charData.hechizosElegidos.filter(h => h.permanent).reduce((s, h) => s + (h.espirituConsagrado || h.pmCoste || 1), 0);
          if (espConsagrado + puntos > this._charData.espiritu) return ui.notifications.warn(game.i18n.format("TQ.Magia.EspirituConsagradoMaximo", { max: this._charData.espiritu }));
          hechizo.permanent = true;
          hechizo.espirituConsagrado = puntos;
        }
        this._detallesAbiertos = new Set([...el.querySelectorAll(".cc-hechizo-grupo[open]")].map(d => d.querySelector("summary")?.textContent?.trim()));
        this._scrollPos = el.querySelector(".cc-content")?.scrollTop ?? 0;
        this.render();
      });
    });

    el.querySelectorAll(".cc-magia-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        const hab = btn.dataset.hab;
        const delta = parseInt(btn.dataset.delta);
        const libre = this._charData.magiaLibres[hab] ?? 0;
        this._charData.magiaLibres[hab] = Math.max(0, libre + delta);
        this.render();
      });
    });

    el.querySelector(".cc-btn-anterior")?.addEventListener("click", () => {
      this._pasoIndex--;
      this.render();
    });
    el.querySelectorAll(".cc-armadura-check").forEach(circle => {
      circle.addEventListener("click", ev => {
        const t = ev.currentTarget;
        const id = t.dataset.armaduraId;
        const nombre = t.dataset.nombre;
        const precio = parseInt(t.dataset.precio) || 0;
        const carga = parseFloat(t.dataset.carga) || 0;
        if (!t.classList.contains("marcado")) {
          this._charData.armaduraSeleccionadas.push({ id, nombre, precio, carga });
        } else {
          const idx = this._charData.armaduraSeleccionadas.findIndex(a => a.id === id);
          if (idx >= 0) this._charData.armaduraSeleccionadas.splice(idx, 1);
        }
        this.render();
      });
    });

    el.querySelectorAll(".cc-armaArr-check").forEach(circle => {
      circle.addEventListener("click", ev => {
        const t = ev.currentTarget;
        const id = t.dataset.armaId;
        const nombre = t.dataset.nombre;
        const precio = parseInt(t.dataset.precio) || 0;
        const carga = parseFloat(t.dataset.carga) || 0;
        if (!t.classList.contains("marcado")) {
          this._charData.armasArrSeleccionadas.push({ id, nombre, precio, carga });
        } else {
          const idx = this._charData.armasArrSeleccionadas.findIndex(a => a.id === id);
          if (idx >= 0) this._charData.armasArrSeleccionadas.splice(idx, 1);
        }
        this.render();
      });
    });

    el.querySelectorAll(".cc-armaproy-check").forEach(circle => {
      circle.addEventListener("click", ev => {
        const t = ev.currentTarget;
        const id = t.dataset.armaId;
        const nombre = t.dataset.nombre;
        const precio = parseInt(t.dataset.precio) || 0;
        const carga = parseFloat(t.dataset.carga) || 0;
        if (!t.classList.contains("marcado")) {
          this._charData.armasProySeleccionadas.push({ id, nombre, precio, carga });
        } else {
          const idx = this._charData.armasProySeleccionadas.findIndex(a => a.id === id);
          if (idx >= 0) this._charData.armasProySeleccionadas.splice(idx, 1);
        }
        this.render();
      });
    });

    el.querySelectorAll(".cc-armacac-check").forEach(circle => {
      circle.addEventListener("click", ev => {
        const t = ev.currentTarget;
        const id = t.dataset.armaId;
        const nombre = t.dataset.nombre;
        const precio = parseInt(t.dataset.precio) || 0;
        const carga = parseFloat(t.dataset.carga) || 0;
        if (!t.classList.contains("marcado")) {
          this._charData.armasCaCSeleccionadas.push({ id, nombre, precio, carga });
        } else {
          const idx = this._charData.armasCaCSeleccionadas.findIndex(a => a.id === id);
          if (idx >= 0) this._charData.armasCaCSeleccionadas.splice(idx, 1);
        }
        this.render();
      });
    });

    el.querySelectorAll(".cc-nivel-adquisitivo-card").forEach(card => {
      card.addEventListener("click", () => {
        const id = card.dataset.nivelId;
        if (this._charData.nivelAdquisitivo === id) {
          this._charData.nivelAdquisitivo = null;
          this._charData.fondosIniciales = 0;
        } else {
          const nivel = FONDOS_INICIALES.find(n => n.id === id);
          this._charData.nivelAdquisitivo = id;
          this._charData.fondosIniciales = nivel?.mb ?? 0;
        }
        this.render();
      });
    });

    el.querySelector(".cc-btn-siguiente")?.addEventListener("click", () => {
      if (this._validarPaso()) { this._pasoIndex++; this.render(); }
    });
    el.querySelector(".cc-btn-crear")?.addEventListener("click", () => {
      if (!this._validarPaso()) return;
      if (this._filasEleccionSinRepetir().some(f => !f.elegida)) {
        ui.notifications.warn(game.i18n.localize("TQ.CC.Warn.EligeNivelesProfesion"));
        this._pasoIndex = CharacterCreator.PASOS.findIndex(p => p.id === "profesion");
        this.render();
        return;
      }
      if (this._filasEleccionMagia().some(f => !f.elegida)) {
        ui.notifications.warn(game.i18n.localize("TQ.CC.Warn.EligeVerbosEsferas"));
        this._pasoIndex = CharacterCreator.PASOS.findIndex(p => p.id === "magia");
        this.render();
        return;
      }
      this._crearActor();
    });
  }

  _validarPaso() {
    const id = CharacterCreator.PASOS[this._pasoIndex].id;

    if (id === "caracteristicas") {
      const { metodoCaract, cuerpo, mente, espiritu, tiradaAleatoria } = this._charData;
      if (metodoCaract === "aleatorio" && !tiradaAleatoria) {
        ui.notifications.warn(game.i18n.localize("TQ.CC.Warn.TirarPrimero"));
        return false;
      }
    }

    if (id === "especie" && this._charData.metodoCaract === "distribuir") {
      const pool = this._edadActual.puntosCaract + this._charData.especieBonusPuntos;
      const total = this._charData.cuerpo + this._charData.mente + this._charData.espiritu;
      if (total !== pool) {
        const diff = Math.abs(pool - total);
        const dir = total > pool ? game.i18n.localize("TQ.CC.Warn.Sobran") : game.i18n.localize("TQ.CC.Warn.Faltan");
        ui.notifications.warn(game.i18n.format("TQ.CC.Warn.PuntosExactos", { pool, dir, diff }));
        return false;
      }
    }

    if (id === "entorno" && !this._charData.entornoId) {
      ui.notifications.warn(game.i18n.localize("TQ.CC.Warn.SeleccionaEntorno"));
      return false;
    }

    if (id === "origen" && !this._charData.origenId) {
      ui.notifications.warn(game.i18n.localize("TQ.CC.Warn.SeleccionaOrigen"));
      return false;
    }

    if (id === "profesion") {
      if (!this._charData.profesionId) {
        ui.notifications.warn(game.i18n.localize("TQ.CC.Warn.SeleccionaProfesion"));
        return false;
      }
      const prof = this._profesionesCache?.find(p => p.id === this._charData.profesionId);
      if (prof?.especializaciones?.length && this._charData.especializacionIdx === null) {
        ui.notifications.warn(game.i18n.localize("TQ.CC.Warn.SeleccionaEspecializacion"));
        return false;
      }
      if (this._filasEleccionSinRepetir().some(f => !f.elegida)) {
        ui.notifications.warn(game.i18n.localize("TQ.CC.Warn.EligeNivelesProfesion"));
        return false;
      }
    }

    if (id === "religion") {
      if (!this._charData.ideologiaReligion) {
        ui.notifications.warn(game.i18n.localize("TQ.CC.Warn.SeleccionaReligion"));
        return false;
      }
      const bono = this._bonoLealtad();
      if (bono.eligeBono && !bono.lealtadClave) {
        ui.notifications.warn(game.i18n.localize("TQ.CC.Warn.EligeReligionBono"));
        return false;
      }
      const plBase = this._charData.espiritu * 3;
      const pl = this._charData.plRepartidos;
      const plGastado = pl.ley + pl.caos + pl.elementos + pl.antepasados;
      if (plGastado !== plBase) {
        const diff = Math.abs(plBase - plGastado);
        const dir = plGastado > plBase ? game.i18n.localize("TQ.CC.Warn.Sobran") : game.i18n.localize("TQ.CC.Warn.Faltan");
        ui.notifications.warn(game.i18n.format("TQ.CC.Warn.PLExactos", { pl: plBase, dir, diff }));
        return false;
      }
      const lealtadClave = IDEOLOGIA_A_LEALTAD[this._charData.ideologiaReligion];
      if (lealtadClave) {
        const miPL = pl[lealtadClave];
        const otroMax = Math.max(...Object.entries(pl).filter(([k]) => k !== lealtadClave).map(([, v]) => v));
        if (miPL < otroMax) {
          ui.notifications.warn(game.i18n.localize("TQ.CC.Warn.ReligionMasPL"));
          return false;
        }
      }
    }

    if (id === "magia") {
      const espConsa = this._charData.hechizosElegidos
        .filter(h => h.permanent).reduce((s, h) => s + (h.espirituConsagrado || h.pmCoste || 1), 0);
      if (espConsa > this._charData.espiritu) {
        ui.notifications.warn(game.i18n.format("TQ.CC.Warn.EspConsagradoSuperado", { espConsa, espiritu: this._charData.espiritu }));
        return false;
      }
      if (this._calcPPConVentajas() < 0) {
        ui.notifications.warn(game.i18n.localize("TQ.CC.Warn.PPNegativo"));
        return false;
      }
      return true;
    }

    if (id === "edad") {
      if (!this._charData.nombre?.trim()) {
        ui.notifications.warn(game.i18n.localize("TQ.CC.Warn.IntroducirNombre"));
        return false;
      }
      if (this._charData.metodoCaract === "distribuir") {
        const edad = this._edadActual;
        const pool = edad.puntosCaract + this._charData.especieBonusPuntos;
        const sum = this._charData.cuerpo + this._charData.mente + this._charData.espiritu;
        if (sum > pool) {
          ui.notifications.warn(game.i18n.format("TQ.CC.Warn.ReducirPuntos", { n: sum - pool }));
          return false;
        }
        if (this._charData.cuerpo > edad.maxCuerpo) {
          ui.notifications.warn(game.i18n.format("TQ.CC.Warn.MaxCuerpo", { max: edad.maxCuerpo }));
          return false;
        }
      }
    }

    return true;
  }

  async _crearActor() {
    const { cuerpo, mente, espiritu } = this._charData;

    const actor = await Actor.create({
      name: this._charData.nombre.trim(), type: "pj", img: "icons/svg/mystery-man.svg", system: {
        edad: this._charData.edadNumero, puntosPP: this._calcPPConVentajas(), puntosHab: this._charData.puntosHab, caracteristicas: {
          cuerpo: { valor: cuerpo }, mente: { valor: mente }, espiritu: { valor: espiritu }, atractivo: { valor: this._charData.atractivo }, tamano: { valor: this._charData.tamano }
        }
      }
    }, { tqWizard: true });

    if (!actor) return;

    if (this._charData.entornoId) {
      const habEnt = {};
      for (const [i, h] of (this._charData.entornoHabilidades ?? []).entries()) {
        const clave = this._charData.entornoElecciones[i] ?? h.clave;
        if (!clave || !h.bonus) continue;
        const curr = actor.system.habilidades?.[clave]?.nivel ?? 0;
        habEnt[`system.habilidades.${clave}.nivel`] = curr + h.bonus;
      }
      if (Object.keys(habEnt).length) await actor.update(habEnt);

      const packEnt = game.packs.get("tierras-quebradas.entornos");
      if (packEnt) {
        await packEnt.getIndex();
        const entry = [...packEnt.index.values()].find(e => e._id === this._charData.entornoId);
        if (entry) {
          const doc = await packEnt.getDocument(entry._id);
          if (doc) await Item.create(doc.toObject(), { parent: actor, tqWizard: true });
        }
      }
    }

    if (this._charData.origenId) {
      const habUpdates = {};
      if (this._charData.origenIdioma) {
        habUpdates["system.idiomaNoativo"] = this._charData.origenIdioma;
        habUpdates["system.habilidades.idioma1.nombre"] = this._charData.origenIdioma;
      }
      if (this._charData.origenReligion) {
        habUpdates["system.religion"] = this._charData.origenReligion;
      }
      for (const [i, { clave, bonus, nombre }] of (this._charData.origenHabilidades ?? []).entries()) {
        if (!clave || !bonus) continue;
        const curr = actor.system.habilidades?.[clave]?.nivel ?? 0;
        habUpdates[`system.habilidades.${clave}.nivel`] = curr + bonus;
        if (clave.startsWith("idioma")) {
          const nombreFinal = nombre || this._charData.origenElecciones[i] || "";
          if (nombreFinal) habUpdates[`system.habilidades.${clave}.nombre`] = nombreFinal;
        }
      }
      if (Object.keys(habUpdates).length) await actor.update(habUpdates);

      const pack = game.packs.get("tierras-quebradas.origenes");
      if (pack) {
        await pack.getIndex();
        const entry = [...pack.index.values()].find(e => e._id === this._charData.origenId);
        if (entry) {
          const doc = await pack.getDocument(entry._id);
          if (doc) await Item.create(doc.toObject(), { parent: actor, tqWizard: true });
        }
      }
    }

    if (this._charData.profesionId) {
      const habProf = {};
      habProf["system.profesion"] = this._charData.profesionNombre;
      for (const [i, h] of (this._charData.profesionHabilidades ?? []).entries()) {
        const clave = this._charData.profesionElecciones[i] ?? h.clave;
        if (!clave || !h.bonus || esMagiaPorElegir(clave)) continue;
        if (VERBOS_MAGIA.some(v => v.key === clave) || ESFERAS_MAGIA.some(e => e.key === clave)) continue;
        const ruta = `system.habilidades.${clave}.nivel`;
        habProf[ruta] = (habProf[ruta] ?? actor.system.habilidades?.[clave]?.nivel ?? 0) + h.bonus;
      }
      for (const h of (this._charData.especializacionHabilidades ?? [])) {
        if (!h.clave || !h.bonus) continue;
        const curr = actor.system.habilidades?.[h.clave]?.nivel ?? 0;
        const existing = habProf[`system.habilidades.${h.clave}.nivel`] ?? curr;
        habProf[`system.habilidades.${h.clave}.nivel`] = existing + h.bonus;
      }
      await actor.update(habProf);

      const packProf = game.packs.get("tierras-quebradas.profesiones");
      if (packProf) {
        await packProf.getIndex();
        const entry = [...packProf.index.values()].find(e => e._id === this._charData.profesionId);
        if (entry) {
          const doc = await packProf.getDocument(entry._id);
          if (doc) {
            const datos = doc.toObject();
            datos.system.habilidades = resolverElecciones(datos.system.habilidades, this._charData.profesionElecciones);
            datos.flags = { ...datos.flags, "tierras-quebradas": { ...datos.flags?.["tierras-quebradas"], magiaAplicada: Object.keys(this._getMagiaBase()).length > 0, especializacion: this._charData.especializacionHabilidades ?? [] } };
            await Item.create(datos, { parent: actor, tqWizard: true });
          }
        }
      }

      for (const v of (this._charData.profesionVentajas ?? [])) {
        const nombre = v.nombre ?? v.name;
        if (!nombre) continue;
        await Item.create({
          name: nombre, type: "ventaja", system: { coste: v.coste ?? 0, tipo: v.tipo ?? "ventaja", efecto: v.efecto ?? "", fuente: "profesion" }
        }, { parent: actor });
      }

      for (const r of (this._charData.profesionRasgos ?? [])) {
        const nombre = r.nombre ?? r.name;
        if (!nombre) continue;
        await Item.create({
          name: nombre, type: "rasgo", system: { coste: r.coste ?? 0, tipo: r.tipo ?? "rasgoSobrenatural", efecto: r.efecto ?? "", fuente: "profesion" }
        }, { parent: actor });
      }
    }

    if (this._charData.especieId) {
      const packEsp = game.packs.get("tierras-quebradas.especies");
      if (packEsp) {
        const docEsp = await packEsp.getDocument(this._charData.especieId);
        if (docEsp) {
          const datos = docEsp.toObject();
          datos.flags = { ...datos.flags, "tierras-quebradas": { ...datos.flags?.["tierras-quebradas"], ...this._datosEspecieAplicada() } };
          await Item.create(datos, { parent: actor, tqWizard: true });
        }
      }
    }

    const rasgoKeys = ["rasgoPos1","rasgoPos2","rasgoPos3","rasgoNeg1","rasgoNeg2","rasgoNeg3"];
    const rasgoUpdates = {};
    this._charData.rasgosPos.forEach((v, i) => { rasgoUpdates[`system.rasgoPos${i+1}`] = v; });
    this._charData.rasgosNeg.forEach((v, i) => { rasgoUpdates[`system.rasgoNeg${i+1}`] = v; });
    if (Object.keys(rasgoUpdates).length) await actor.update(rasgoUpdates);

    const habRasgos = {};
    const afinidadesCon = [];
    const blancosDe = [];
    for (const r of this._charData.rasgosElegidos) {
      const nombre = r.afinidad ? `Afinidad con ${r.afinidad}` : r.blanco ? `Blanco de ${r.blanco}` : r.nombre;
      await Item.create({
        name: nombre, type: "rasgo", system: { coste: this._costeRasgo(r.nombre, r.coste), tipo: r.tipo, efecto: r.efecto ?? "", habilidades: r.habilidades ?? [], fuente: "creacion" }
      }, { parent: actor });
      if (r.afinidad) afinidadesCon.push(r.afinidad);
      if (r.blanco) blancosDe.push(r.blanco);
      for (const h of (r.habilidades ?? [])) {
        if (!h.clave || !h.bonus) continue;
        const curr = actor.system.habilidades?.[h.clave]?.nivel ?? 0;
        habRasgos[`system.habilidades.${h.clave}.nivel`] =
          (habRasgos[`system.habilidades.${h.clave}.nivel`] ?? curr) + h.bonus;
      }
    }
    if (Object.keys(habRasgos).length) await actor.update(habRasgos);
    if (afinidadesCon.length) await actor.update({ "system.afinidadesCon": afinidadesCon });
    if (blancosDe.length) await actor.update({ "system.blancosDe": blancosDe });

    const donesPara = [];
    for (const v of this._charData.ventajasElegidas) {
      await Item.create({
        name: (v.especialidad ? (v.nombre.startsWith("Negado para") ? `Negado para ${v.especialidad}` : `Don para ${v.especialidad}`) : v.nombre), type: "ventaja", system: { coste: v.coste, tipo: v.tipo, efecto: v.efecto ?? "", fuente: "creacion" }
      }, { parent: actor });
      if (v.especialidad && v.nombre.startsWith("Don para")) {
        const hab = HABILIDADES_OPCIONES.find(h => h.label === v.especialidad);
        if (hab) donesPara.push(hab.clave);
      }
    }
    if (donesPara.length) await actor.update({ "system.donesPara": donesPara });

    const packArm = game.packs.get("tierras-quebradas.armamento-armaduras");
    if (packArm) {
      for (const a of this._charData.armaduraSeleccionadas) {
        const doc = await packArm.getDocument(a.id);
        if (doc) await Item.create(doc.toObject(), { parent: actor });
      }
    }

    const packCaC = game.packs.get("tierras-quebradas.armamento-armas-cuerpo-a-cuerpo");
    if (packCaC) {
      for (const a of this._charData.armasCaCSeleccionadas) {
        const doc = await packCaC.getDocument(a.id);
        if (doc) await Item.create(doc.toObject(), { parent: actor });
      }
    }

    const packProy = game.packs.get("tierras-quebradas.armamento-armas-proyectiles");
    if (packProy) {
      for (const a of this._charData.armasProySeleccionadas) {
        const doc = await packProy.getDocument(a.id);
        if (doc) await Item.create(doc.toObject(), { parent: actor });
      }
    }

    const packArr = game.packs.get("tierras-quebradas.armamento-armas-arrojadizas");
    if (packArr) {
      for (const a of this._charData.armasArrSeleccionadas) {
        const doc = await packArr.getDocument(a.id);
        if (doc) await Item.create(doc.toObject(), { parent: actor });
      }
    }

    const habLibres = this._charData.habilidadesLibres ?? {};
    if (Object.keys(habLibres).length) {
      const libresUpdate = {};
      for (const [clave, puntos] of Object.entries(habLibres)) {
        if (!puntos) continue;
        const curr = actor.system.habilidades?.[clave]?.nivel ?? 0;
        libresUpdate[`system.habilidades.${clave}.nivel`] = curr + puntos;
      }
      if (Object.keys(libresUpdate).length) await actor.update(libresUpdate);
    }
    for (const clave of this._habilidadesNegadas()) {
      const nivel = actor.system.habilidades?.[clave]?.nivel ?? 0;
      await actor.update({ [`system.habilidades.${clave}.nivel`]: Math.max(0, nivel - 3) });
    }

    if (this._charData.ideologiaReligion) {
      const pl = { ...this._charData.plRepartidos };
      const { lealtadClave, esSacerdote, tieneDevocion } = this._bonoLealtad();
      const esPuritano = this._charData.origenNombre === "Puritano";
      if (lealtadClave) {
        if (esSacerdote) pl[lealtadClave] += 10;
        if (tieneDevocion) pl[lealtadClave] += 5;
      }
      if (esPuritano) pl.ley += 5;
      await actor.update({
        "system.lealtad.ley": pl.ley, "system.lealtad.caos": pl.caos, "system.lealtad.elementos": pl.elementos, "system.lealtad.antepasados": pl.antepasados, "system.lealtad.deidad": this._charData.deidad ?? "", "system.actitudDivina": this._charData.actitudDivina
      });
    }

    const rasgoMagiaFin = this._magiaDeRasgo();
    if (rasgoMagiaFin && !this._charData.tipoMagia) {
      this._charData.tipoMagia = rasgoMagiaFin.tipo;
    }
    const tieneHechiceria = this._esProfesionMagica() || this._charData.tipoMagia === "hechiceria";
    const tieneTeurgia = this._charData.tipoMagia === "teurgia";
    if (tieneHechiceria || tieneTeurgia) {
      const espConsa = this._charData.hechizosElegidos
        .filter(h => h.permanent).reduce((s, h) => s + (h.espirituConsagrado || h.pmCoste || 1), 0);
      const magiaUpd = {
        "system.hechiceria.pmMax": this._charData.espiritu * 2, "system.hechiceria.pmActual": this._charData.espiritu * 2, "system.hechiceria.espirituConsagrado": espConsa
      };
      for (const [k, v] of Object.entries(this._charData.magiaLibres)) {
        if (!v) continue;
        if (VERBOS_MAGIA.some(x => x.key === k)) magiaUpd[`system.hechiceria.verbos.${k}`] = v;
        else magiaUpd[`system.hechiceria.esferas.${k}`] = v;
      }
      const magiaBaseProf = this._getMagiaBase();
      for (const [k, v] of Object.entries(magiaBaseProf)) {
        if (!v) continue;
        const path = VERBOS_MAGIA.some(x => x.key === k)
          ? `system.hechiceria.verbos.${k}`
          : `system.hechiceria.esferas.${k}`;
        magiaUpd[path] = (magiaUpd[path] ?? 0) + v;
      }
      await actor.update(magiaUpd);

      const packHech = game.packs.get("tierras-quebradas.hechizos");
      if (packHech) {
        for (const h of this._charData.hechizosElegidos) {
          const doc = await packHech.getDocument(h.id);
          if (doc) {
            const itemData = doc.toObject();
            if (h.permanent) Object.assign(itemData.system, { permanent: true, espirituConsagrado: h.espirituConsagrado || h.pmCoste || 1 });
            await Item.create(itemData, { parent: actor });
          }
        }
      }
    }
    if (this._charData.tipoMagia === "don") {
      await Item.create({
        name: "Don de la magia", type: "ventaja", system: { coste: -1, tipo: "ventaja", efecto: "El personaje tiene potencial mágico innato pero no ha sido entrenado. Puede aprender hechizos durante el juego.", fuente: "creacion" }
      }, { parent: actor });
    }

    const mbGastadoTotal = [
      ...this._charData.armaduraSeleccionadas, ...this._charData.armasCaCSeleccionadas, ...this._charData.armasProySeleccionadas, ...this._charData.armasArrSeleccionadas
    ].reduce((s, a) => s + a.precio, 0);
    if (this._charData.fondosIniciales > 0) {
      await actor.update({ "system.dinero": Math.max(0, this._charData.fondosIniciales - mbGastadoTotal) });
    }

    this.close();
    actor.sheet.render(true);
  }
}
