import { TQRoll } from "../rolls/TQRoll.mjs";
import { espirituConsagradoTotal, puedeSerPermanente } from "../helpers/permanentes.mjs";
import { numCriticos, textoCriticosHechizo } from "../helpers/criticoHechizo.mjs";
import { estadosDesdeSalud } from "../helpers/estadosSalud.mjs";
import { tirarComplicacion, TABLA_COMPLICACIONES_MAGIA } from "../tablas/TQTablasSucesos.mjs";
import { ARMA_A_HABILIDAD_PNJ, claveHabilidad } from "../helpers/habilidades.mjs";
import { tqRound, actorDe, modDanhoArma } from "../helpers/utils.mjs";

const { DialogV2 } = foundry.applications.api;

const nombreLealtad = r => game.i18n.localize(`TQ.Lealtad.${r}`);
const botonLealtad = (lealtad, r) => lealtad[r] ? `${nombreLealtad(r)} — ${lealtad[r]}` : nombreLealtad(r);

export class TQActor extends Actor {
  static HABILIDADES_ESPECIALIZADAS = new Set([
    "academia", "conocimientoMagico", "estrategia", "multiverso", "pociones", "suenhos", "artesania", "forzarCerraduras", "arco", "honda", "nadar", "navegacion", "manejarBotes", "actuacion", "medicina", "idioma1", "idioma2", "idioma3"
  ]);
  static HABILIDADES_CEGUERA = new Set([
    "artesania", "forzarCerraduras", "hurtar", "manejarCarros", "ocultar",
    "primerosAuxilios", "atletismo", "esquivar", "nadar", "sigilo", "trepar"
  ]);
  prepareDerivedData() {
    super.prepareDerivedData();
    try {
  
      if (this.system.caracteristicas) {
        this.updateFuerza();
        this.calcBases();
        this.updateSalud();
        this.calcMD();
        this._calcularEstorbo();
        if (this.system.habilidades) this._calcularTotalesHabilidades();
      }
      if (this.system.hechiceria) this.updatePM();
      if (this.system.hechiceria && this.type === "pj") this._derivarModsMagia();
      if (this.system.fortuna !== undefined) this._calcularFortuna();
    } catch(e) {
      console.error("TQ | prepareDerivedData error:", e);
    }
  }

  fuerzaFormula() {
    const c = this.system.caracteristicas;
    return Math.max(3, c.cuerpo.valor + c.tamano.valor);
  }

  updateFuerza() {
    const fija = this.system.derivadas.fuerzaFija;
    this.system.derivadas.fuerza.valor = typeof fija === "number" ? fija : this.fuerzaFormula();
  }

  calcBases() {
    const cue = this.system.caracteristicas.cuerpo.valor;
    const men = this.system.caracteristicas.mente.valor;
    const esp = this.system.caracteristicas.espiritu.valor;
    const atr = this.system.caracteristicas.atractivo.valor;
    const tam = this.system.caracteristicas.tamano.valor;

    this.system.bases.agilidad.valor = cue - tam;
    this.system.bases.comunicacion.valor = esp + atr;
    this.system.bases.cultura.valor = men;
    this.system.bases.hechiceria.valor = tqRound((men + esp) / 3);
    this.system.bases.percepcion.valor = tqRound((men + esp) / 2);
    this.system.bases.vigor.valor = cue;
    this.system.bases.tecnica.valor = tqRound((men + cue) / 2);
  }

  pvMaxFormula() {
    const fuerza = this.system.derivadas.fuerza.valor;
    return this.system.caracteristicas.tamano.valor === -5 ? fuerza : fuerza + 10;
  }

  async fijarPvMax(texto) {
    const n = parseInt(String(texto).trim());
    const fijo = Number.isNaN(n) || n === this.pvMaxFormula() ? null : n;
    return this.update({ "system.salud.pvMaxFijo": fijo });
  }

  updateSalud() {
    const fijo = this.system.salud.pvMaxFijo;
    const pvMax = typeof fijo === "number" ? fijo : this.pvMaxFormula();
    this.system.salud.pvMax.valor = pvMax;
    this.system.salud.pvLeve.valor = Math.floor(Math.floor(pvMax / 2) / 2);
    this.system.salud.pvRagunos.valor = Math.max(0, this.system.salud.pvLeve.valor - 1);
    this.system.salud.pvGrave.valor = Math.floor(pvMax / 2);
  }

  _calcularUmbralesSalud() {
    const pvMax = this.system.salud.pvMax?.valor ?? 0;
    this.system.salud.pvLeve.valor = Math.floor(Math.floor(pvMax / 2) / 2);
    this.system.salud.pvRagunos.valor = Math.max(0, this.system.salud.pvLeve.valor - 1);
    this.system.salud.pvGrave.valor = Math.floor(pvMax / 2);
  }

  mDanoFormula() {
    const md1m = tqRound(this.system.derivadas.fuerza.valor / 3);
    return [md1m, md1m + (md1m >= 10 ? 3 : md1m >= 5 ? 2 : 1)];
  }

  calcMD() {
    const d = this.system.derivadas;
    const [md1m, md2m] = this.mDanoFormula();
    d.mDano1m.valor = (typeof d.mDano1mFijo === "number" ? d.mDano1mFijo : md1m) + (d.mDano1mExtra ?? 0);
    d.mDano2m.valor = (typeof d.mDano2mFijo === "number" ? d.mDano2mFijo : md2m) + (d.mDano2mExtra ?? 0);
  }

  _calcularEstorbo() {
      const cargaItems = this.items.reduce((total, item) => {

      if (item.system.equipped === false) return total;
      const cargaItem = item.system.carga ?? 0;
      return total + (cargaItem >= 0.3 ? cargaItem : 0);
    }, 0);
    const totalMonedas = (this.system.dineroCobre ?? 0) + (this.system.dinero ?? 0) + (this.system.dineroPlata ?? 0) + (this.system.dineroOro ?? 0);
    const carga = cargaItems + Math.floor(totalMonedas / 200);
    this.system.carga.valor = Math.round(carga * 10) / 10;

    const fuerza = this.system.derivadas.fuerza.valor;
    if (carga <= fuerza) this.system.estorbo.valor = 0;
    else if (carga <= fuerza * 2) this.system.estorbo.valor = 2;
    else this.system.estorbo.valor = 4;

    if (carga > fuerza * 3) this.system.salud.debilitado = true;
    if (carga > fuerza * 4) this.system.salud.incapacitado = true;
  }

  static ESTORBO_HABILIDADES = {
    atletismo: 1, armasAsta: 1, armasEspada: 1, armasMangos: 1, armasPunhal: 1,
    escudo: 1, pelea: 1, lanzar: 1, arco: 1, ballesta: 1, canonDeMano: 1, honda: 1,
    esquivar: 1, hurtar: 1, nadar: 2, sigilo: 1, trepar: 1
  };

  _calcularTotalesHabilidades() {
    const habs = this.system.habilidades;
    const bases = this.system.bases;
    for (const [clave, hab] of Object.entries(habs)) {
      if (!hab || typeof hab !== "object") continue;
      const estorboCanon = TQActor.ESTORBO_HABILIDADES[clave];
      if (estorboCanon !== undefined) hab.estorbo = estorboCanon;
      const baseValor = bases[hab.base]?.valor ?? 0;
      hab.total = baseValor + (hab.nivel ?? 0);
    }
  }

  updatePM() {
    const espiritu = this.system.caracteristicas.espiritu.valor;
    this.system.hechiceria.pmMax = espiritu * 2;
    this.system.hechiceria.espirituConsagrado = espirituConsagradoTotal(this);
  }

  static _hasLucky(actor) {
    return actor?.items.some(i => i.type === "rasgo" && i.name === "Buena suerte") ?? false;
  }

  _calcularFortuna() {
    const espiritu = this.system.caracteristicas.espiritu.valor;
    const mente = this.system.caracteristicas.mente.valor;
    this.system.fortuna.max = espiritu;
    const luckyMax = TQActor._hasLucky(this) ? Math.floor(mente / 2) : 0;
    this.system.fortuna.luckyMax = luckyMax;
    if ((this.system.fortuna.lucky ?? 0) > luckyMax) this.system.fortuna.lucky = luckyMax;
  }

  async tirarHabilidad(clave) {
    if (clave === "primerosAuxilios") return this.intentarPrimerosAuxilios();

    const habilidad = this.system.habilidades?.[clave];
    if (!habilidad) return;

    if (TQActor.HABILIDADES_ESPECIALIZADAS.has(clave) && (habilidad.nivel ?? 0) === 0) {  //  Examinar que pasa con las que no me lo muestra
      const etiqueta = habilidad.nombre && clave.startsWith("idioma")
        ? habilidad.nombre
        : (game.i18n.localize(`TQ.Habilidades.${clave}`) || clave);
      return ui.notifications.warn(game.i18n.format("TQ.Warn.HabilidadEspecializada", { nombre: etiqueta }));
    }

    const base = this.system.bases[habilidad.base]?.valor ?? 0;
    const multiplicacionEstorbo = habilidad.estorbo ?? 0;
    const penalizacionEstorbo = (this.system.estorbo?.valor ?? 0) * multiplicacionEstorbo;
    const penalizacionYelmo = habilidad.base === "percepcion" ? this._penalizacionPercepcionYelmo() : 0;
    const total = base + (habilidad.nivel ?? 0) - penalizacionYelmo;
    const etiqueta = (habilidad.nombre && clave.startsWith("idioma"))
      ? habilidad.nombre
      : game.i18n.localize(`TQ.Habilidades.${clave}`);

    const mods = [];
    if (penalizacionEstorbo > 0) mods.push({ label: game.i18n.localize("TQ.Combate.estorbo"), valor: -penalizacionEstorbo, signo: "−", valorAbs: penalizacionEstorbo });
    if (this.system.salud?.ceguera && TQActor.HABILIDADES_CEGUERA.has(clave)) mods.push({ label: game.i18n.localize("TQ.Salud.ceguera"), valor: -4, signo: "−", valorAbs: 4 });
    const modDesglose = mods.length > 0 ? mods : null;
    const artefactosSosten = this.items.filter(i =>
      i.type === "artefacto" && i.system.equipped &&
      (i.system.habilidadesSostenidas ?? []).some(h =>
        (h.clave ? h.clave === clave : (h.nombre ?? "").toLowerCase() === (etiqueta ?? "").toLowerCase())
      ) &&
      (i.system.pm ?? 0) > 0
    );
    for (const art of artefactosSosten) {
      const pmDisp = art.system.pm ?? 0;
      const maximo = Math.min(5, pmDisp);
      let pmElegido = 0;
      try {
        pmElegido = await DialogV2.prompt({
          window: { title: game.i18n.format("TQ.Actor.SostenTitulo", { nombre: art.name }) },
          content: `<form><div style="padding:8px;">
            <p>${game.i18n.format("TQ.Actor.SostenApoya", { nombre: art.name, habilidad: etiqueta })}</p>
            <p style="font-size:12px;color:var(--tq-text-dim);">${game.i18n.format("TQ.Actor.SostenRegla", { maximo })}</p>
            <div style="display:flex;align-items:center;gap:8px;margin-top:6px;">
              <label>${game.i18n.format("TQ.Actor.SostenPM", { maximo })}</label>
              <input type="number" name="pm" min="0" max="${maximo}" value="0" autofocus style="width:60px;" />
            </div>
          </div></form>`,
          ok: { label: game.i18n.localize("TQ.Botones.Confirmar"), callback: (_ev, btn) => parseInt(btn.form.elements.pm?.value) || 0 }
        }) ?? 0;
      } catch { pmElegido = 0; }
      const gasto = Math.max(0, Math.min(maximo, pmElegido));
      if (gasto > 0) {
        await art.update({ "system.pm": pmDisp - gasto });
        mods.push({ label: game.i18n.format("TQ.Actor.SostenMod", { nombre: art.name }), valor: gasto, signo: "+", valorAbs: gasto });
      }
    }
    const bonificadorDefecto = this._sumModsMagicosHabilidad(clave);
    const modDesgloseConSosten = mods.length > 0 ? mods : null;
    const resultado = await TQRoll.dialogoTirada(etiqueta, total, { actor: this, habClave: clave, modDesglose: modDesgloseConSosten, bonificadorDefecto });
    if (resultado && resultado.exitos >= 0 && !resultado.autoExito && !resultado.autoDisponible && !habilidad.exito) {
      await this.update({ [`system.habilidades.${clave}.exito`]: true });
    }
    return resultado;
  }

  // Ojo: sin esto no se pueden marcar/desmarcar manualmente
  async alternarExitoHabilidad(clave) {
    const habilidad = this.system.habilidades?.[clave];
    if (!habilidad) return;
    await this.update({ [`system.habilidades.${clave}.exito`]: !habilidad.exito });
  }

  async tirarCaracteristica(clave, dificultad = 15) {
    const valor = this.system.caracteristicas[clave]?.valor ?? this.system.derivadas[clave]?.valor ?? 0;
    const etiqueta = game.i18n.localize(`TQ.Caracteristicas.${clave}`);
    return TQRoll.dialogoTirada(etiqueta, valor, { actor: this, escalaDif: "caracteristica", dificultadPorDefecto: dificultad });
  }

  _derivarModsMagia() {
    const norm = s => s ? s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") : "";
    const modVerbos = {};
    const modEsferas = {};
    for (const i of this.items) {
      if (i.type !== "objetoMagico" || i.system.equipped === false) continue;
      if (i.system.categoria === "encantado" && !i.system.sintonizado) continue;
      if (i.system.categoria === "virtuoso" && !this._esAlineadoLey()) continue;
      const mV = i.system.modVerbo ?? 0;
      const kV = norm(i.system.modVerboClave);
      if (mV && kV) modVerbos[kV] = (modVerbos[kV] ?? 0) + mV;
      const mE = i.system.modEsfera ?? 0;
      const kE = norm(i.system.modEsferaClave);
      if (mE && kE) modEsferas[kE] = (modEsferas[kE] ?? 0) + mE;
    }
    this.system.hechiceria.modVerbos = modVerbos;
    this.system.hechiceria.modEsferas = modEsferas;
  }

  _sumModsMagicosMagia(verbo, esfera) {
    const norm = s => s ? s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") : "";
    const vNorm = norm(verbo);
    const eNorm = norm(esfera);
    const verbosActor = this.system.hechiceria?.verbos ?? {};
    const esferasActor = this.system.hechiceria?.esferas ?? {};
    const modVerbos = this.system.hechiceria?.modVerbos ?? {};
    const modEsferas = this.system.hechiceria?.modEsferas ?? {};
    let checkVerbo = false, checkEsfera = false;
    if (vNorm && eNorm) {
      const vNivel = verbosActor[vNorm] ?? 0;
      const eNivel = esferasActor[eNorm] ?? 0;
      if (vNivel < eNivel) {
        checkVerbo = true;
      } else if (eNivel < vNivel) {
        checkEsfera = true;
      } else {
        const mV = modVerbos[vNorm] ?? 0;
        checkVerbo = mV !== 0;
        checkEsfera = !checkVerbo;
      }
    } else if (vNorm) {
      checkVerbo = true;
    } else if (eNorm) {
      checkEsfera = true;
    }
    if (checkVerbo) return modVerbos[vNorm] ?? 0;
    if (checkEsfera) return modEsferas[eNorm] ?? 0;
    return 0;
  }

  _bonoDemoniaco(clave, armaId = null) {
    const buscada = claveHabilidad(clave);
    let suma = 0;
    for (const i of this.items) {
      const { bonoHabilidad, bonoHabilidadClave, bonoHabilidadClaveSistema, esDemoniaco, equipped } = i.system;
      if (!bonoHabilidad || equipped === false) continue;
      if (!esDemoniaco && i.type !== "objetoDemoniaco") continue;
      if (armaId && i.type === "arma" && i.id !== armaId) continue;
      if (claveHabilidad(bonoHabilidadClave || bonoHabilidadClaveSistema) === buscada) suma += bonoHabilidad;
    }
    return suma;
  }

  _sumModsMagicosHabilidad(clave, excluirId = null) {
    let suma = this._bonoDemoniaco(clave, excluirId);
    for (const i of this.items) {
      if (i.type !== "objetoMagico") continue;
      if (excluirId && i.id === excluirId) continue;
      if (i.system.equipped === false) continue;
      if ((i.system.modHabilidad ?? 0) === 0) continue;
      const claveItem = i.system.modHabilidadClave;
      if (!claveItem) continue;
      if (claveItem !== clave) {
        const loc = game.i18n.localize(`TQ.Habilidades.${claveItem}`);
        if (loc === `TQ.Habilidades.${claveItem}` || loc !== clave) continue;
      }
      if (i.system.categoria === "encantado" && !i.system.sintonizado) continue;
      if (i.system.categoria === "virtuoso" && !this._esAlineadoLey()) continue;
      suma += i.system.modHabilidad;
    }
    return suma;
  }

  _esAlineadoLey() {
    if (this.type === "pj") {
      const p = this.system.lealtad;
      if (!p) return false;
      const otrasMax = Math.max(p.caos ?? 0, p.elementos ?? 0, p.antepasados ?? 0);
      return (p.ley ?? 0) - otrasMax >= 10;
    }
    return this.system.filiacion === "ley";
  }

  async _dialogoVirtud(nombreArma, pmMax, pmActual) {
    const opciones = Array.from({ length: pmMax + 1 }, (_, i) =>
      `<option value="${i}">${i === 0 ? game.i18n.localize("TQ.Actor.VirtudSinGasto") : `+${i} (${i} PM)`}</option>`
    ).join("");
    const resultado = await DialogV2.wait({
      window: { title: game.i18n.format("TQ.Actor.VirtudTitulo", { arma: nombreArma }) },
      content: `<p style="margin:0 0 8px;">${game.i18n.format("TQ.Actor.VirtudDisponibles", { pm: pmActual })}</p>
        <div style="display:flex;align-items:center;gap:8px;">
          <label>${game.i18n.localize("TQ.Actor.VirtudInvertir")}</label>
          <select id="tq-pm-virtud" style="flex:1;">${opciones}</select>
        </div>`,
      rejectClose: false,
      buttons: [
        { action: "confirmar", label: game.i18n.localize("TQ.Botones.Confirmar"), default: true, callback: (_e, _b, dialog) => parseInt(dialog.element.querySelector("#tq-pm-virtud").value) },
        { action: "cancelar", label: game.i18n.localize("TQ.Actor.VirtudNinguna") }
      ]
    });
    if (resultado === null || resultado === "cancelar") return 0;
    return resultado;
  }

  _datosDanhoArma(arma, md) {
    const { danoArma, bonoDano, modDanho, bonoDanho, tipo, tipoArma, manos, noLetal } = arma.system;
    return {
      danoArma: danoArma ?? "0",
      bonoDano: (bonoDano ?? 0)
        + (arma.type === "objetoMagico" ? (modDanho ?? 0) : 0)
        + (arma.type === "objetoDemoniaco" ? (parseInt(bonoDanho) || 0) : 0),
      tipo: (arma.type === "objetoMagico" ? tipoArma : tipo) ?? "cortante",
      md,
      manos: manos ?? "1m",
      noLetal: noLetal ?? false
    };
  }

  async _tarjetaFuegoAmigo(danho, resultado) {
    const aliado = resultado.aliadoId ? actorDe(resultado.aliadoId) : null;
    const pd = await TQRoll.calcDanho(danho.danoArma, danho.md, resultado.exitos, danho.noLetal, danho.bonoDano);
    const total = resultado.siguienteRango ? Math.floor(pd.total / 2) : pd.total;
    const formula = resultado.siguienteRango ? `${pd.formula} ÷2` : pd.formula;
    const nombre = aliado?.name ?? game.i18n.localize("TQ.Actor.ElAliado");
    const proteccion = aliado ? TQRoll._calcularProteccion(aliado, danho.tipo) : 0;
    const neto = Math.max(0, total - proteccion);
    const resta = proteccion > 0 ? ` ${game.i18n.format("TQ.Actor.FuegoAmigoResta", { proteccion, neto })}` : "";
    const textoDanho = pd.texto ? pd.formula : `${game.i18n.format("TQ.Actor.FuegoAmigoDanho", { formula, total })}${resta}`;
    const boton = aliado && !pd.texto
      ? `<div class="tq-card-botones"><button class="tq-fuego-amigo-aplicar" data-actor-id="${aliado.uuid}" data-danho="${neto}" data-danho-bruto="${total}">${game.i18n.format("TQ.Combate.AplicarDanho", { danho: neto, nombre })}</button></div>`
      : "";
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion">
        <div class="tq-card-titulo">${game.i18n.localize("TQ.Combate.FuegoAmigo")}</div>
        <hr/>
        <p>${game.i18n.format("TQ.Actor.FuegoAmigoAlcanzado", { nombre })}</p>
        <p>${textoDanho}</p>
        ${boton}
      </div>`, ...TQRoll._rollModeData()
    });
  }

  async tirarArma(itemId) {

    const arma = this.items.get(itemId);
    if (!arma) return;
    if (arma.system.alcance === "explosion") return this._tirarExplosion(arma);

    const habClave = arma.system.habilidad;

    const esMelee = arma.system.alcance === "contacto";
    const modo = esMelee ? "melee" : "distancia";
    const sumaMD = esMelee || arma.system.alcance === "arrojadiza";
    const md = sumaMD ? modDanhoArma(this, arma) : 0;

    let puntuacion = 0;
    if (this.type === "pj") {
      const habilidad = this.system.habilidades?.[habClave];
      if (habilidad) {
        const base = this.system.bases[habilidad.base]?.valor ?? 0;
        puntuacion = base + (habilidad.nivel ?? 0);
      }
      if (TQActor.HABILIDADES_ESPECIALIZADAS.has(habClave) && (habilidad?.nivel ?? 0) === 0) {
        return ui.notifications.warn(game.i18n.format("TQ.Warn.ArmaEspecializada", { nombre: arma.name }));
      }
    } else {
      const habNombre = (ARMA_A_HABILIDAD_PNJ[habClave] ?? habClave) || arma.name;
      const hab = this.system.habilidades?.[habNombre];
      puntuacion = typeof hab === "number" ? hab : (hab?.total ?? 0);
    }

    const modDesglose = [];

    if (this.type === "pj") {
      const habilidad = this.system.habilidades?.[habClave];
      const penalizacionEstorboArma = (habilidad?.estorbo ?? 0) * (this.system.estorbo?.valor ?? 0);
      if (penalizacionEstorboArma > 0) modDesglose.push({ label: game.i18n.localize("TQ.Combate.estorbo"), valor: -penalizacionEstorboArma, signo: "−", valorAbs: penalizacionEstorboArma });
    }

    const bonusMagicoActivo = arma.type === "objetoMagico"
      && arma.system.equipped !== false
      && (arma.system.categoria !== "encantado" || arma.system.sintonizado)
      && (arma.system.categoria !== "virtuoso" || this._esAlineadoLey());

    if (bonusMagicoActivo) {
      const modC = arma.system.modCombate ?? 0;
      if (modC !== 0) {
        modDesglose.push({ label: game.i18n.localize("TQ.Actor.BonoMagicoCombate"), valor: modC, signo: modC >= 0 ? "+" : "−", valorAbs: Math.abs(modC) });
      }
      const modH = arma.system.modHabilidad ?? 0;
      const modHClave = arma.system.modHabilidadClave ?? "";
      if (modH !== 0 && modHClave && modHClave === habClave) {
        modDesglose.push({ label: game.i18n.format("TQ.Actor.HabilidadMagica", { habilidad: game.i18n.localize(`TQ.Habilidades.${modHClave}`) }), valor: modH, signo: modH >= 0 ? "+" : "−", valorAbs: Math.abs(modH) });
      }
    }

    if (arma.type === "objetoMagico" && arma.system.categoria === "virtuoso") {
      if (this._esAlineadoLey() && (arma.system.pmActual ?? 0) > 0) {
        const pmMax = Math.min(5, arma.system.pmActual);
        const pmInvertidos = await this._dialogoVirtud(arma.name, pmMax, arma.system.pmActual);
        if (pmInvertidos > 0) {
          modDesglose.push({ label: game.i18n.localize("TQ.Actor.Virtud"), valor: pmInvertidos, signo: "+", valorAbs: pmInvertidos });
          await arma.update({ "system.pmActual": arma.system.pmActual - pmInvertidos });
        }
      }
    }

    if (this.type === "pj") {
      const etiquetaHab = game.i18n.localize(`TQ.Habilidades.${habClave}`) || habClave;
      const artefactosSostenArma = this.items.filter(i =>
        i.type === "artefacto" && i.system.equipped &&
        (i.system.habilidadesSostenidas ?? []).some(h =>
          (h.clave ? h.clave === habClave : (h.nombre ?? "").toLowerCase() === etiquetaHab.toLowerCase())
        ) &&
        (i.system.pm ?? 0) > 0
      );
      for (const art of artefactosSostenArma) {
        const pmDisp = art.system.pm ?? 0;
        const maximo = Math.min(5, pmDisp);
        let pmElegido = 0;
        try {
          pmElegido = await DialogV2.prompt({
            window: { title: game.i18n.format("TQ.Actor.SostenTitulo", { nombre: art.name }) },
            content: `<form><div style="padding:8px;">
              <p>${game.i18n.format("TQ.Actor.SostenApoya", { nombre: art.name, habilidad: etiquetaHab })}</p>
              <p style="font-size:12px;color:var(--tq-text-dim);">${game.i18n.format("TQ.Actor.SostenRegla", { maximo })}</p>
              <div style="display:flex;align-items:center;gap:8px;margin-top:6px;">
                <label>${game.i18n.format("TQ.Actor.SostenPM", { maximo })}</label>
                <input type="number" name="pm" min="0" max="${maximo}" value="0" autofocus style="width:60px;" />
              </div>
            </div></form>`,
            ok: { label: game.i18n.localize("TQ.Botones.Confirmar"), callback: (_ev, btn) => parseInt(btn.form.elements.pm?.value) || 0 }
          }) ?? 0;
        } catch { pmElegido = 0; }
        const gasto = Math.max(0, Math.min(maximo, pmElegido));
        if (gasto > 0) {
          await art.update({ "system.pm": pmDisp - gasto });
          modDesglose.push({ label: game.i18n.format("TQ.Actor.SostenMod", { nombre: art.name }), valor: gasto, signo: "+", valorAbs: gasto });
        }
      }
    }

    const fueMinimaArma = arma.system.fue ?? 0;
    if (fueMinimaArma > 0 && this.type === "pj") {
      const fuerzaActor = this.system.derivadas?.fuerza?.valor ?? 0;
      if (fuerzaActor < fueMinimaArma) {
        modDesglose.push({ label: game.i18n.localize("TQ.Caracteristicas.fuerza"), valor: -2, signo: "−", valorAbs: 2 });
        ui.notifications.warn(game.i18n.format("TQ.Warn.FUEInsuficiente", { nombre: arma.name, fue: fuerzaActor, min: fueMinimaArma }));
      }
    }

    const targetActor = game.user.targets.first()?.actor ?? null;
    const danho = this._datosDanhoArma(arma, md);

    if (!esMelee) {
      const esArrojadiza = arma.system.alcance === "arrojadiza";
      if (!esArrojadiza) {
        const hookId = Hooks.on("renderDialogV2", (_app, html) => {
          Hooks.off("renderDialogV2", hookId);
          const btn = [...html.querySelectorAll("button")].find(b => b.dataset.action === "escudo-detiene");
          if (btn) { btn.disabled = true; btn.style.opacity = "0.5"; }
        });
      }
      const reaccion = await DialogV2.wait({
        window: { title: game.i18n.localize("TQ.Distancia.ReaccionTitulo") },
        content: "",
        rejectClose: false,
        buttons: [
          { action: "no-cubre", label: game.i18n.localize("TQ.Distancia.NoCubre"), default: true },
          { action: "escudo-cubre", label: game.i18n.localize("TQ.Distancia.EscudoCubre") },
          { action: "a-cubierto", label: game.i18n.localize("TQ.Distancia.PoneACubierto") },
          { action: "escudo-detiene", label: game.i18n.localize("TQ.Distancia.EscudoDetiene") }
        ]
      });
      if (!reaccion) return;

      if (reaccion === "a-cubierto" || reaccion === "escudo-detiene") {
        return this._tirarDistanciaEnfrentada(arma, puntuacion, md, reaccion, modDesglose, targetActor);
      }

      const escudoDoble = reaccion === "escudo-cubre";
      const resultado = await TQRoll.dialogoTirada(arma.name, puntuacion, {
        actor: this, targetActor, modo: "distancia", esCombate: true, longitudArma: arma.system.longitud ?? "media", habClave,
        extraTopes: arma.system.alcance === "arrojadiza" ? ["lanzar"] : [],
        modDesglose: modDesglose.length ? modDesglose : null,
        escudoDoble,
        bonificadorDefecto: this._sumModsMagicosHabilidad(habClave, arma.id),
        danho
      });

      if (this.type === "pj" && resultado && resultado.exitos >= 0 && !resultado.autoDisponible) {
        const habilidad = this.system.habilidades?.[habClave];
        if (habilidad && !habilidad.exito) {
          await this.update({ [`system.habilidades.${habClave}.exito`]: true });
        }
      }

      if (resultado && resultado.enMelee && resultado.exitos >= 0 && resultado.exitos < 3) await this._tarjetaFuegoAmigo(danho, resultado);

      return resultado;
    }

    if (esMelee) {
      const tipoAccion = await DialogV2.wait({
        window: { title: game.i18n.localize("TQ.Melee.TipoAccionTitulo") },
        content: `<p style="margin:0 0 8px 0;">${game.i18n.localize("TQ.Melee.TipoAccionDescripcion")}</p>`,
        rejectClose: false,
        buttons: [
          { action: "acepta", label: game.i18n.localize("TQ.Melee.AceptaMelee"), default: true },
          { action: "ignora", label: game.i18n.localize("TQ.Melee.IgnoraMelee") },
          { action: "escapa", label: game.i18n.localize("TQ.Melee.TrataDeEscapar") },
          { action: "multiple", label: game.i18n.localize("TQ.Melee.MeleeMultiple") }
        ]
      });
      if (!tipoAccion) return;
      if (tipoAccion === "ignora" || tipoAccion === "escapa") {
        return this._tirarGolpeAislado(arma, puntuacion, md, tipoAccion, modDesglose, targetActor);
      }
      if (tipoAccion === "multiple") {
        return this._tirarMeleeMultiple(arma, puntuacion, md, modDesglose, targetActor);
      }
    }

    const resultado = await TQRoll.dialogoTirada(arma.name, puntuacion, {
      actor: this, targetActor, modo, esCombate: true, longitudArma: arma.system.longitud ?? "media", habClave, extraTopes: arma.system.alcance === "arrojadiza" ? ["lanzar"] : [], modDesglose: modDesglose.length ? modDesglose : null, bonificadorDefecto: this._sumModsMagicosHabilidad(habClave, arma.id), danho
    });

    if (this.type === "pj" && resultado && resultado.exitos >= 0) {
      const habilidad = this.system.habilidades?.[habClave];
      if (habilidad && !habilidad.exito) {
        await this.update({ [`system.habilidades.${habClave}.exito`]: true });
      }
    }

    return resultado;
  }

  async intentarIntervencionDivina(itemId) {
    const pacto = this.items.get(itemId);
    if (!pacto) return;
    const puntuacion = pacto.system.espirituConsagrado ?? 0;
    const religion = pacto.system.religion ?? "caos";
    const plealtad = this.system.lealtad?.[religion] ?? 0;
    let dificultad = 18;
    if (plealtad >= 75) dificultad = 9;
    else if (plealtad >= 50) dificultad = 12;
    else if (plealtad >= 25) dificultad = 15;


    const resultado = await TQRoll.dialogoTirada(game.i18n.format("TQ.Intervencion.Tirada", { nombre: pacto.name }), puntuacion, { dificultadForzada: dificultad });
    if (!resultado) return;

    const exito = resultado.exitos >= 0;
    const coste = exito ? 20 : 10;
    const nuevoPL = Math.max(0, plealtad - coste);
    await this.update({ [`system.lealtad.${religion}`]: nuevoPL });
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion">
        <div class="tq-card-titulo">${game.i18n.format("TQ.Intervencion.Titulo", { nombre: pacto.name })}</div>
        <hr/>
        <p>${game.i18n.format(exito ? "TQ.Intervencion.Exitosa" : "TQ.Intervencion.Fallida", { coste, religion: nombreLealtad(religion), pl: nuevoPL })}</p>
      </div>`, ...TQRoll._rollModeData()
    });
  }

  async aplicarFinSesion() { // Los efectos de fin de sesión ¿sea plican así?
    const actitud = this.system.actitudDivina;
    const lealtad = this.system.lealtad;
    const religiones = ["caos", "ley", "elementos", "antepasados"];
    let mayorReligion = religiones[0];
    for (const r of religiones) {
      if ((lealtad[r] ?? 0) > (lealtad[mayorReligion] ?? 0)) mayorReligion = r;
    }
    const plActual = lealtad[mayorReligion] ?? 0;

    if (actitud === "servicial") {
      await this.update({ [`system.lealtad.${mayorReligion}`]: plActual + 2 });
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion">
          <div class="tq-card-titulo">${game.i18n.localize("TQ.FinSesion.Titulo")}</div>
          <hr/>
          <p>${game.i18n.format("TQ.FinSesion.Servicial", { religion: nombreLealtad(mayorReligion), total: plActual + 2 })}</p>
        </div>`, ...TQRoll._rollModeData()
      });

    } else if (actitud === "atemorizado") {
      const fortuna = this.system.fortuna;

      const dir = await DialogV2.confirm({
        window: { title: game.i18n.localize("TQ.FinSesion.TituloAtemorizado") }, content: `<p>${game.i18n.localize("TQ.FinSesion.ContenidoAtemorizado")}</p>`, yes: { label: game.i18n.localize("TQ.FinSesion.Opcion3PLFortuna"), icon: "" }, no: { label: game.i18n.localize("TQ.FinSesion.Opcion1FortunaPL"), icon: "" }
      });
      if (dir === true && plActual >= 3) {
        await this.update({
          [`system.lealtad.${mayorReligion}`]: plActual - 3, "system.fortuna.actual": Math.min(fortuna.actual + 1, fortuna.max)
        });
        await ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion">
            <div class="tq-card-titulo">${game.i18n.localize("TQ.FinSesion.Titulo")}</div>
            <hr/>
            <p>${game.i18n.localize("TQ.FinSesion.AtemorizadoFortuna")}</p>
          </div>`, ...TQRoll._rollModeData()
        });
      } else if (dir === false && fortuna.actual >= 1) {
        await this.update({
          [`system.lealtad.${mayorReligion}`]: plActual + 3, "system.fortuna.actual": fortuna.actual - 1
        });
        await ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion">
            <div class="tq-card-titulo">${game.i18n.localize("TQ.FinSesion.Titulo")}</div>
            <hr/>
            <p>${game.i18n.localize("TQ.FinSesion.AtemorizadoPL")}</p>
          </div>`, ...TQRoll._rollModeData()
        });
      }

    } else if (actitud === "pragmatico") {
      if (plActual < 3) return ui.notifications.warn(game.i18n.localize("TQ.Warn.SinPL"));
      await this.update({ [`system.lealtad.${mayorReligion}`]: plActual - 3 });
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion">
          <div class="tq-card-titulo">${game.i18n.localize("TQ.FinSesion.Titulo")}</div>
          <hr/>
          <p>${game.i18n.localize("TQ.FinSesion.Pragmatico")}</p>
        </div>`, ...TQRoll._rollModeData()
      });

    } else if (actitud === "rebelde") {

      const dir = await DialogV2.confirm({
        window: { title: game.i18n.localize("TQ.FinSesion.TituloRebelde") }, content: `<p>${game.i18n.localize("TQ.FinSesion.ContenidoRebelde")}</p>`, yes: { label: game.i18n.localize("TQ.FinSesion.Opcion20PLDestino"), icon: "" }, no: { label: game.i18n.localize("TQ.FinSesion.Opcion1DestinoPL"), icon: "" }
      });
      const destino = this.system.destino;
      if (dir === true && plActual >= 20) {
        await this.update({
          [`system.lealtad.${mayorReligion}`]: plActual - 20, "system.destino.actual": Math.min(destino.actual + 1, destino.max)
        });
        await ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion">
            <div class="tq-card-titulo">${game.i18n.localize("TQ.FinSesion.Titulo")}</div>
            <hr/>
            <p>${game.i18n.localize("TQ.FinSesion.RebeldeDestino")}</p>
          </div>`, ...TQRoll._rollModeData()
        });
      } else if (dir === false && destino.actual >= 1) {
        await this.update({
          [`system.lealtad.${mayorReligion}`]: plActual + 20, "system.destino.actual": destino.actual - 1
        });
        await ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion">
            <div class="tq-card-titulo">${game.i18n.localize("TQ.FinSesion.Titulo")}</div>
            <hr/>
            <p>${game.i18n.localize("TQ.FinSesion.RebeldePL")}</p>
          </div>`, ...TQRoll._rollModeData()
        });
      }

    } else if (actitud === "indiferente") {

      const html = `
        <div style="display:grid;gap:6px;padding:4px;">
          <div><label>${game.i18n.localize("TQ.FinSesion.LabelOrigen")}</label>
            <select id="tq-id-origen">
              ${religiones.map(r => `<option value="${r}">${nombreLealtad(r)} (${lealtad[r] ?? 0} PL)</option>`).join("")}
            </select></div>
          <div><label>${game.i18n.localize("TQ.FinSesion.LabelDestino")}</label>
            <select id="tq-id-destino">
              ${religiones.map(r => `<option value="${r}">${nombreLealtad(r)}</option>`).join("")}
            </select></div>
          <div><label>${game.i18n.localize("TQ.FinSesion.LabelCantidadMax")}</label>
            <input type="number" id="tq-id-cantidad" value="1" min="1" max="3" /></div>
        </div>`;           // ¿Qué cojones?¿Seguro?
      const result = await DialogV2.prompt({
        window: { title: game.i18n.localize("TQ.FinSesion.TituloIndiferente") }, content: html, ok: { label: game.i18n.localize("TQ.Botones.Transferir"), callback: (_ev, btn) => {
          const campos = btn.form ?? btn.closest("form");
          return {
            origen: document.getElementById("tq-id-origen").value, destino: document.getElementById("tq-id-destino").value, cantidad: Math.min(3, Math.max(1, parseInt(document.getElementById("tq-id-cantidad").value) || 1))
          };
        }}
      });
      if (!result || result.origen === result.destino) return;
      const plOrigen = lealtad[result.origen] ?? 0;
      const cant = Math.min(result.cantidad, plOrigen);
      await this.update({
        [`system.lealtad.${result.origen}`]: plOrigen - cant, [`system.lealtad.${result.destino}`]: (lealtad[result.destino] ?? 0) + cant
      });
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion">
          <div class="tq-card-titulo">${game.i18n.localize("TQ.FinSesion.Titulo")}</div>
          <hr/>
          <p>${game.i18n.format("TQ.FinSesion.Indiferente", { n: cant, origen: nombreLealtad(result.origen), destino: nombreLealtad(result.destino) })}</p>
        </div>`, ...TQRoll._rollModeData()
      });
    }

    const fortuna = this.system.fortuna;
    const guiasUpdates = {};
    let fortunaBonus = 0;
    if (this.system.pasionAmorUsada) { fortunaBonus++; guiasUpdates["system.pasionAmorUsada"] = false; }
    if (this.system.pasionOdioUsada) { fortunaBonus++; guiasUpdates["system.pasionOdioUsada"] = false; }
    if (this.system.pasionExtraUsada) { fortunaBonus++; guiasUpdates["system.pasionExtraUsada"] = false; }
    guiasUpdates["system.pasionFlag"] = "";
    if (fortunaBonus > 0) {
      guiasUpdates["system.fortuna.actual"] = Math.min(fortuna.actual + fortunaBonus, fortuna.max);
    }
    await this.update(guiasUpdates);
    if (fortunaBonus > 0) await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion">
        <div class="tq-card-titulo">${game.i18n.localize("TQ.FinSesion.Titulo")}</div>
        <hr/>
        <p>${game.i18n.format("TQ.FinSesion.Guias", { fortuna: fortunaBonus })}</p>
      </div>`, ...TQRoll._rollModeData()
    });
  }

  async activarPasion(tipo) {
    if (this.system.pasionFlag) {
      ui.notifications.warn(game.i18n.localize("TQ.Warn.PasionActiva"));
      return;
    }
    const campo = tipo === "amor" ? "pasionAmorUsada" : tipo === "odio" ? "pasionOdioUsada" : "pasionExtraUsada";
    if (this.system[campo]) {
      ui.notifications.warn(game.i18n.localize("TQ.Warn.PasionUsada"));
      return;
    }
    await this.update({ "system.pasionFlag": tipo, [`system.${campo}`]: true });
    const nombre = tipo === "amor" ? this.system.pasionAmor : tipo === "odio" ? this.system.pasionOdio : this.system.pasionExtra;
    ui.notifications.info(game.i18n.format("TQ.Info.PasionActivada", { nombre: nombre || tipo }));
  }

  async forzarPasion(tipo) {
    const campo = tipo === "amor" ? "pasionAmorUsada" : tipo === "odio" ? "pasionOdioUsada" : "pasionExtraUsada";
    await this.update({ "system.pasionFlag": tipo, [`system.${campo}`]: true });
    const nombre = tipo === "amor" ? this.system.pasionAmor : tipo === "odio" ? this.system.pasionOdio : this.system.pasionExtra;
    ui.notifications.info(game.i18n.format("TQ.Info.PasionForzada", { actor: this.name, nombre: nombre || tipo }));
  }

  async resetearPasiones() {
    await this.update({
      "system.pasionAmorUsada": false, "system.pasionOdioUsada": false, "system.pasionExtraUsada": false, "system.pasionFlag": ""
    });
    ui.notifications.info(game.i18n.localize("TQ.Info.PasionReseteada"));
  }

  async resistirPasion() {
    const espiritu = this.system.caracteristicas?.espiritu?.valor ?? 0;
    await TQRoll.dialogoTirada(game.i18n.localize("TQ.Pasion.Resistir"), espiritu, { actor: this });
  }

  _penalizacionPercepcionYelmo() {
    for (const item of this.items) {
      if (item.type === "armadura" && item.system.esYelmo && item.system.equipped !== false) {
        return item.system.viseraBajada ? 2 : 1;
      }
    }
    return 0;
  }

  async marcarMentira(numMarca) {
    const actual = this.system.tuMentiraMarcas ?? 0;
    const nuevo = actual >= numMarca ? numMarca - 1 : numMarca;
    if (nuevo >= 5) {
      const destino = this.system.destino;
      await this.update({
        "system.tuMentiraMarcas": 0, "system.destino.actual": Math.min(destino.actual + 1, destino.max + 1), "system.destino.max": destino.max + 1
      });
      ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }),
        content: `<div class="tq-result-card exito"><div class="tq-card-titulo">${game.i18n.localize("TQ.Mentira.Titulo")}</div><hr/><p>${game.i18n.format("TQ.Mentira.Completa", { nombre: this.name })}</p></div>`,
        ...TQRoll._rollModeData()
      });
    } else {
      await this.update({ "system.tuMentiraMarcas": nuevo });
    }
  }

  async activarBendicion(itemId) {
    const bend = this.items.get(itemId);
    if (!bend) return;
    const pm = bend.system.pmCoste ?? 0;
    const campoPM = this.type === "pj" ? "system.hechiceria.pmActual" : "system.pm";
    const pmActual = foundry.utils.getProperty(this, campoPM) ?? 0;
    if (pmActual < pm) {
      return ui.notifications.warn(game.i18n.format("TQ.Warn.SinPM", { pm }));
    }
    if (pm > 0) await this.update({ [campoPM]: pmActual - pm });
    await this._efectoBendicion(bend);
  }

  async _efectoBendicion(bend) {

    const espiritu = this.system.caracteristicas?.espiritu?.valor ?? 0;
    const half = Math.floor(espiritu / 2);

    const chat = async (desc) => ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-bendicion-msg"><strong>${bend.name}</strong><p>${desc}</p></div>`
    });

    switch (bend.name.startsWith("Respeto de ") ? "Respeto" : bend.name) {
      case "Afinidad con el Mar": await chat(game.i18n.format("TQ.Bendicion.AfinidadMar", { exitos: espiritu }));
        break;

      case "Aura de Santidad": await chat(game.i18n.localize("TQ.Bendicion.AuraSantidad"));
        break;

      case "Aura de Sexualidad": await chat(game.i18n.localize("TQ.Bendicion.AuraSexualidad"));
        break;

      case "Esquiva Milagrosa": await chat(game.i18n.format("TQ.Bendicion.EsquivaMilagrosa", { bono: half }));
        break;

      case "Golpe Poderoso": await chat(game.i18n.format("TQ.Bendicion.GolpePoderoso", { bono: half }));
        break;

      case "Infundir Calma": await chat(game.i18n.localize("TQ.Bendicion.InfundirCalma"));
        break;

      case "Inspiración": await chat(game.i18n.localize("TQ.Bendicion.Inspiracion"));
        break;

      case "Invocar Horda": {
        const roll = await new Roll("1d6").evaluate();
        await roll.toMessage({
          speaker: ChatMessage.getSpeaker({ actor: this }), flavor: game.i18n.format("TQ.Bendicion.HordaExtra", { nombre: bend.name })
        });
        break;
      }

      case "Letalidad": await chat(game.i18n.localize("TQ.Bendicion.Letalidad"));
        break;

      case "Respeto": {
  
        const espirituCriatura = await DialogV2.prompt({
          window: { title: bend.name }, content: `<p>${game.i18n.localize("TQ.Bendicion.RespetoEspiritu")}</p>
                    <input type="number" id="tq-rd-esp" value="5" min="1" style="width:60px;"/>`, ok: { label: game.i18n.localize("TQ.Bendicion.TirarImponerse"), callback: () =>
            parseInt(document.getElementById("tq-rd-esp").value) || 5
          }
        });
        if (espirituCriatura == null) break;
        const habilidad = this.system.habilidades?.imponerse;
        let base = 0, puntuacion = 0;
        if (habilidad) {
          base = this.system.bases[habilidad.base]?.valor ?? 0;
          puntuacion = base + (habilidad.nivel ?? 0) ;
        }
        await TQRoll.dialogoTirada(game.i18n.format("TQ.Bendicion.ImponerseTirada", { nombre: bend.name }), puntuacion, { dificultadForzada: espirituCriatura + 10 });
        break;
      }

      case "Restablecimiento Corporal": {
        const pvMax = this.system.salud?.pvMax?.valor ?? 0;
        await this.update({ "system.heridas": [] });
        const curado = { "system.salud.pvActual.valor": pvMax };
        for (const campo of ["heridasLeves1", "heridasLeves2", "heridasLeves3", "heridasLeves4", "heridasGraves1", "heridasGraves2", "incapacitado", "sanando", "desangre", "dolorExtremo", "ceguera", "piernaInutilizada", "brazoInutilizado", "agonia"]) curado[`system.salud.${campo}`] = false;
        await this.update(curado);
        await chat(game.i18n.format("TQ.Bendicion.Restablecimiento", { pv: pvMax }));
        break;
      }

      case "Sentir Adversario": await chat(game.i18n.localize("TQ.Bendicion.SentirAdversario"));
        break;

      case "Sentir Millón de Mundos": {
        const habilidad = this.system.habilidades?.multiverso;
        let base = 0, puntuacion = 0;
        if (habilidad) {
          base = this.system.bases[habilidad.base]?.valor ?? 0;
          puntuacion = base + (habilidad.nivel ?? 0) ;
        }
        await TQRoll.dialogoTirada(game.i18n.localize("TQ.Bendicion.MultiversoTirada"), puntuacion, { dificultadForzada: 20 });
        break;
      }

      case "Verdad Incuestionable": await chat(game.i18n.localize("TQ.Bendicion.VerdadIncuestionable"));
        break;

      default: await chat(bend.system.efecto);
        break;
    }
  }

  async cambiarLealtadPorPM() {
    const lealtad = this.system.lealtad;
    const religiones = ["caos", "ley", "elementos", "antepasados"];

    const html = `
      <div style="display:grid;gap:6px;padding:4px;">
        <div><label>${game.i18n.localize("TQ.LealtadPM.Religion")}</label>
          <select id="tq-lpm-religion">
            ${religiones.map(r => `<option value="${r}">${nombreLealtad(r)} (${lealtad[r] ?? 0} PL)</option>`).join("")}
          </select></div>
        <div><label>${game.i18n.localize("TQ.LealtadPM.Cantidad")}</label>
          <input type="number" id="tq-lpm-cantidad" value="1" min="1" /></div>
      </div>`;
    const result = await DialogV2.prompt({
      window: { title: game.i18n.localize("TQ.Botones.CambiarLealtadPM") }, content: html, ok: { label: game.i18n.localize("TQ.Botones.Convertir"), callback: () => ({
        religion: document.getElementById("tq-lpm-religion").value, cantidad: Math.max(1, parseInt(document.getElementById("tq-lpm-cantidad").value) || 1)
      })}
    });
    if (!result) return;
    const plActual = lealtad[result.religion] ?? 0;
    const pmActual = this.system.hechiceria?.pmActual ?? 0;
    const pmMax = this.system.hechiceria?.pmMax ?? 0;
    const cant = Math.min(result.cantidad, plActual, Math.max(0, pmMax - pmActual));
    if (!cant) return ui.notifications.warn(game.i18n.localize(plActual ? "TQ.Rezo.PMCompletos" : "TQ.Rezo.SinLealtad"));
    const pmNuevo = pmActual + cant;
    await this.update({
      [`system.lealtad.${result.religion}`]: plActual - cant, "system.hechiceria.pmActual": pmNuevo
    });
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion">
        <div class="tq-card-titulo">${game.i18n.localize("TQ.LealtadPM.Tarjeta")}</div>
        <hr/>
        <p>${game.i18n.format("TQ.LealtadPM.Texto", { n: cant, religion: nombreLealtad(result.religion), pm: pmNuevo - pmActual })}</p>
      </div>`, ...TQRoll._rollModeData()
    });
  }

  async _elegirPMPoder(hechizo, min, max) {
    return DialogV2.prompt({
      window: { title: hechizo.name },
      content: `<form><div style="display:flex;align-items:center;gap:8px;padding:8px;">
        <label>${game.i18n.format("TQ.Hechizo.PMGastar", { min, max })}</label>
        <input type="number" name="pm" min="${min}" max="${max}" value="${min}" autofocus style="width:60px;" />
      </div></form>`,
      ok: { label: game.i18n.localize("TQ.Botones.Confirmar"), callback: (_ev, btn) => Math.min(max, Math.max(min, parseInt(btn.form.elements.pm?.value) || min)) }
    }).catch(() => null);
  }

  async _pagarPMHechizo(hechizo, costePM) {
    const esPJ = this.type === "pj";
    const pmActual = esPJ ? (this.system.hechiceria.pmActual ?? 0) : (this.system.pm ?? 0);
    const pmMaxTotal = esPJ ? (this.system.hechiceria.pmMax ?? 0) : (this.system.pm ?? 0);
    const pmNuevo = pmActual - costePM;
    const camposPM = esPJ
      ? { "system.hechiceria.pmActual": Math.max(0, pmNuevo) }
      : { "system.pm": Math.max(0, pmNuevo) };
    if (pmNuevo >= 0) {
      await this.update(camposPM);
      if (pmNuevo === 0) {
        await this.update({ "system.salud.debilitado": true });
        ui.notifications.warn(game.i18n.format("TQ.Magia.Debilitado", { nombre: this.name }));
      } else {
        ui.notifications.info(game.i18n.format("TQ.Magia.PMGastados", { hechizo: hechizo.name, costePM, pmNuevo, pmMax: pmMaxTotal }));
      }
    } else {
      const danhoMagico = Math.abs(pmNuevo);
      await this.update({ ...camposPM, "system.salud.debilitado": true });
      await this.recibirDanho(danhoMagico, danhoMagico);
      ui.notifications.error(game.i18n.format("TQ.Magia.AgotamientoExtremo", { nombre: this.name, danho: danhoMagico }));
    }
  }

  async lanzarHechizo(itemId, opciones = {}) {



    const hechizo = opciones.hechizoItem ?? this.items.get(itemId);
    if (!hechizo) return;
    const espDuracion = opciones.artefacto?.system?.espiritu ?? (this.system.caracteristicas?.espiritu?.valor ?? 0);
    const textoDuracion = (duracion = "standard", permanente = false) => hechizo.system.inmediato ? game.i18n.localize("TQ.Hechizo.DuracionInmediato")
      : permanente ? game.i18n.localize("TQ.Hechizo.DuracionPermanente")
      : game.i18n.format(`TQ.Hechizo.DuracionCarta.${duracion}`, { n: espDuracion, s: espDuracion * 6 });

    const innato = this.type === "automata" && !opciones.artefacto;
    if (opciones.forzarAutoExito || innato) {
      const dif = hechizo.system.dificultad ?? 15;
      let pmBase = 4;
      if (dif <= 10) pmBase = 1;
      else if (dif <= 15) pmBase = 2;
      else if (dif <= 20) pmBase = 3;
      const pmMin = hechizo.system.pmCoste ?? pmBase;
      const pmTope = (hechizo.system.pmMax ?? 0) > pmMin ? hechizo.system.pmMax : 0;
      const pmGasto = opciones.artefactoPmCoste ?? (innato && pmTope ? await this._elegirPMPoder(hechizo, pmMin, pmTope) : pmMin);
      if (pmGasto == null) return;
      const modoTirada = TQRoll.modoActual();
      const requiereEsp = hechizo.system.requiereTiradaEspiritu ?? false;
      const espArt = opciones.artefacto?.system?.espiritu ?? 0;
      const nombreArt = opciones.artefacto?.name ?? "";
      const btnEsp = requiereEsp
        ? `<div style="margin-top:8px;text-align:center;"><button class="tq-aplicar-resultado" type="button" data-actor-id="${this.uuid}" data-etiqueta="${hechizo.name}" data-exitos="0" data-requiere-espiritu="true"${opciones.artefacto ? ` data-espiritu-artefacto="${espArt}" data-nombre-artefacto="${nombreArt}"` : ""}>${game.i18n.localize("TQ.Botones.AplicarResultado")}</button></div>`
        : "";
      const contenido = `<div class="tq-result-card"><p style="text-align:center;font-weight:bold;">${hechizo.name}</p><hr><p>${opciones.artefacto ? game.i18n.format("TQ.Hechizo.ActivaArtefacto", { nombre: this.name, hechizo: hechizo.name, artefacto: nombreArt }) : game.i18n.format("TQ.Hechizo.ActivaPoder", { nombre: this.name, hechizo: hechizo.name, pm: pmGasto })}</p><p>${game.i18n.localize("TQ.Hechizo.Duracion")}: ${textoDuracion()}</p>${btnEsp}</div>`;
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }), content: contenido, ...TQRoll._rollModeData(modoTirada),
        flags: { "tierras-quebradas": { etiqueta: hechizo.name, actorId: this.uuid, requiereTiradaEspiritu: requiereEsp, bonusEspiritu: 0 } }
      });
      if (opciones.artefacto) {
        const pmDisp = opciones.artefacto.system.pm ?? 0;
        await opciones.artefacto.update({ "system.pm": Math.max(0, pmDisp - pmGasto) });
      } else await this._pagarPMHechizo(hechizo, pmGasto);
      return;
    }

    const baseHech = this.system.bases?.hechiceria?.valor ?? 0;
    const verbos = this.system.hechiceria?.verbos ?? {};
    const esferas = this.system.hechiceria?.esferas ?? {};
    const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

    let puntuacion;
    let claves = [];
    let niveles = [];
    if (this.type !== "pj") {
      puntuacion = hechizo.system.nivelLanzamiento ?? 0;
    } else {
      if (hechizo.system.verbo) claves.push(norm(hechizo.system.verbo));
      if (hechizo.system.esfera) claves.push(norm(hechizo.system.esfera));
      if (!claves.length && hechizo.system.sintaxis) {
        claves.push(...hechizo.system.sintaxis.split(",").map(s => norm(s.trim())).filter(Boolean));
      }
      niveles = claves.map(c => verbos[c] ?? esferas[c] ?? 0);
      puntuacion = niveles.length ? baseHech + Math.min(...niveles) : baseHech;
    }

    const dif = hechizo.system.dificultad ?? 15;
    let pmBase = 4;
    if (dif <= 10) pmBase = 1;
    else if (dif <= 15) pmBase = 2;
    else if (dif <= 20) pmBase = 3;
    const pmMin = hechizo.system.pmCoste ?? pmBase;
    const pmMax = (hechizo.system.pmMax ?? 0) > pmMin ? hechizo.system.pmMax : 0;
    const esPJ = this.type === "pj";
    const pmActual = esPJ ? (this.system.hechiceria.pmActual ?? 0) : (this.system.pm ?? 0);
    const pmMaxTotal = esPJ ? (this.system.hechiceria.pmMax ?? 0) : (this.system.pm ?? 0);

    const limitaciones = { mano: -1, manos: -2, habla: -2, hablaMano: -3, hablaManos: -4 };
    const puedePermanente = !opciones.artefacto && !hechizo.system.permanent && puedeSerPermanente(hechizo);
    const fortunaActual = this.system.fortuna?.actual ?? 0;
    let config;
    {
      const mdDefecto = this.type === "pj"
        ? this._sumModsMagicosMagia(hechizo.system.verbo, hechizo.system.esfera)
        : 0;
      const contenidoDialogo = await foundry.applications.handlebars.renderTemplate(
        "systems/tierras-quebradas/templates/dialogs/lanzar-hechizo.hbs", { hechizo, puntuacion, dif, pmBase, pmMin, pmMax, pmVariable: pmMax > 0, pmActual, pmMaxTotal, mdDefecto, puedePermanente, espDuracion, limitaciones: Object.entries(limitaciones).map(([clave, valor]) => ({ clave, etiqueta: `${game.i18n.localize(`TQ.Hechizo.Limitacion.${clave}`)} (−${-valor})` })) }
      );
      const luckyActual = TQActor._hasLucky(this) ? (this.system.fortuna?.lucky ?? 0) : 0;
      const leerCamposHechizo = campos => ({
        pmElegido: parseInt(campos.pmElegido?.value) || pmMin, blancos: Math.max(1, parseInt(campos.blancos?.value) || 1), duracion: campos.duracion?.value || "standard", ceremonia: campos.ceremonia?.checked ?? false, grimorio: campos.grimorio?.checked ?? false, acelerar: campos.acelerar?.checked ?? false, limFisica: campos.limFisica?.value || "ninguna", md: parseInt(campos.md?.value) || 0, permanente: puedePermanente && (campos.permanente?.checked ?? false)
      });
      config = await DialogV2.wait({
        window: { title: game.i18n.format("TQ.Hechizo.LanzarTitulo", { nombre: hechizo.name }), width: 420 }, classes: [
          "lh-dialog-window", "tq-tirada-dialog", ...(fortunaActual < 2 && luckyActual < 2 && !(fortunaActual >= 1 && luckyActual >= 1) ? ["tq-fort-insuf"] : [])
        ], content: contenidoDialogo, rejectClose: false, buttons: [
          {
            action: "lanzar", label: game.i18n.localize("TQ.Botones.LanzarHechizo"), default: true, callback: (_ev, button) => leerCamposHechizo(button.form.elements)
          }, {
            action: "dos-fortuna", label: game.i18n.localize("TQ.Botones.UsarDosFortuna"), callback: (_ev, button) => {
              if (fortunaActual < 2 && luckyActual < 2 && !(fortunaActual >= 1 && luckyActual >= 1)) {
                ui.notifications.warn(game.i18n.localize("TQ.Warn.SinFortuna"));
                return null;
              }
              const luckyDosFortuna = fortunaActual < 2 && luckyActual >= 2;
              const mixedDosFortuna = !luckyDosFortuna && fortunaActual < 2 && fortunaActual >= 1 && luckyActual >= 1;
              return { ...leerCamposHechizo(button.form.elements), dosFortuna: true, luckyDosFortuna, mixedDosFortuna };
            }
          }, { action: "cancelar", label: game.i18n.localize("TQ.Botones.Cancelar") }, {
            action: "auto", label: game.i18n.localize("TQ.Botones.ExitoAutomatico"), callback: (_ev, button) => ({ ...leerCamposHechizo(button.form.elements), autoExito: true })
          }
        ]
      });
      if (!config || typeof config !== "object") return;
    }
    if (config.permanente) {
      const espMax = this.system.caracteristicas?.espiritu?.valor ?? 0;
      if (espirituConsagradoTotal(this) + config.pmElegido > espMax) return ui.notifications.warn(game.i18n.format("TQ.Magia.EspirituConsagradoMaximo", { max: espMax }));
    }

    let mod = 0;
    if (config.ceremonia) mod += 2;
    if (config.grimorio) mod += 2;
    if (config.acelerar) mod -= 2;
    mod += limitaciones[config.limFisica] ?? 0;
    if (config.md) mod += config.md;

    const afinidadesCon = this.system.afinidadesCon ?? [];
    let bonusAfinidad = 0;
    if (afinidadesCon.length && hechizo.system.esfera) {
      const esfNorm = norm(hechizo.system.esfera);
      const tieneAfinidad = afinidadesCon.some(a => norm(a) === esfNorm);
      if (tieneAfinidad) {
        const esferaIdx = claves.indexOf(esfNorm);
        if (esferaIdx >= 0 && niveles[esferaIdx] === Math.min(...niveles)) bonusAfinidad = 2;
      }
    }
    mod += bonusAfinidad;

    const dolorExtremo = this.system.salud?.dolorExtremo ?? false;
    if (dolorExtremo) mod -= 2;

    const debilitado = this.system.salud?.debilitado ?? false;
    const dadoSize = debilitado ? 6 : 10;
    const modoTirada = TQRoll.modoActual();

    let dado, dadoTotal, tiradas, dadoDisplayCustom = null, numComplicaciones = 1;
    if (config.autoExito) {
      dado = 0; dadoTotal = 0; tiradas = []; numComplicaciones = 0;
    } else if (config.dosFortuna) {
      const roll1 = await TQRoll._tirarExplosivo(dadoSize, modoTirada);
      const roll2 = await TQRoll._tirarExplosivo(dadoSize, modoTirada);
      if (config.mixedDosFortuna) {
        await this.update({ "system.fortuna.actual": Math.max(0, fortunaActual - 1), "system.fortuna.lucky": Math.max(0, (this.system.fortuna?.lucky ?? 0) - 1) });
      } else if (config.luckyDosFortuna) {
        await this.update({ "system.fortuna.lucky": Math.max(0, (this.system.fortuna?.lucky ?? 0) - 2) });
      } else {
        await this.update({ "system.fortuna.actual": Math.max(0, fortunaActual - 2) });
      }
      dadoTotal = roll1.total + roll2.total;
      tiradas = roll1.tiradas;
      numComplicaciones = (roll1.dado === 1 ? 1 : 0) + (roll2.dado === 1 ? 1 : 0);
      dado = numComplicaciones > 0 ? 1 : Math.max(roll1.dado, roll2.dado);
      dadoDisplayCustom = `${TQRoll._dadoDisplay(roll1.total, roll1.tiradas)} + ${TQRoll._dadoDisplay(roll2.total, roll2.tiradas)}`;
    } else {
      ({ dado, total: dadoTotal, tiradas } = await TQRoll._tirarExplosivo(dadoSize, modoTirada));
    }
    const total = dadoTotal + puntuacion + mod;
    const exitos = total - dif;
    const resultado = TQRoll._clasificarResultado(dado, exitos);
    const fallo = exitos < 0;

    let costePM = fallo ? 1 : config.pmElegido;
    if (!fallo) {
      if (config.blancos > 1) costePM += (config.blancos - 1) * config.pmElegido;
      if (config.duracion === "minutos") costePM += 1;
      if (config.duracion === "horas") costePM += 2;
    }

    const bonusEspiritu = 0;

    const minVal = niveles.length ? Math.min(...niveles) : 0;
    const habilidades = [];
    for (let i = 0; i < claves.length; i++) {
      const claveHabilidad = claves[i];
      let display, tipo = "";
      if (hechizo.system.verbo && norm(hechizo.system.verbo) === claveHabilidad) { display = hechizo.system.verbo; tipo = game.i18n.localize("TQ.Hechizo.Verbo"); }
      else if (hechizo.system.esfera && norm(hechizo.system.esfera) === claveHabilidad) { display = hechizo.system.esfera; tipo = game.i18n.localize("TQ.Hechizo.Esfera"); }
      else display = claveHabilidad;
      habilidades.push({ nombre: display, tipo, valor: niveles[i], esMinimo: niveles[i] === minVal, puntuacion: baseHech + niveles[i] });
    }
    const minimoIdxs = habilidades.map((s, i) => s.esMinimo ? i : -1).filter(i => i >= 0);
    if (minimoIdxs.length > 1) {
      for (const i of minimoIdxs.slice(0, -1)) habilidades[i].esMinimo = false;
    }
    const desgloseHechizo = { base: baseHech, habilidades };

    const modDesglose = [];
    if (config.ceremonia) modDesglose.push({ label: game.i18n.localize("TQ.Hechizo.ModCeremonia"), valor: 2 });
    if (config.grimorio) modDesglose.push({ label: game.i18n.localize("TQ.Hechizo.ModGrimorio"), valor: 2 });
    if (config.acelerar) modDesglose.push({ label: game.i18n.localize("TQ.Hechizo.ModAcelerar"), valor: -2 });
    if (limitaciones[config.limFisica]) modDesglose.push({ label: game.i18n.localize(`TQ.Hechizo.Limitacion.${config.limFisica}`), valor: limitaciones[config.limFisica] });
    if (dolorExtremo) modDesglose.push({ label: game.i18n.localize("TQ.Salud.dolorExtremo"), valor: -2 });
    if (config.md) modDesglose.push({ label: "MD", valor: config.md });
    if (bonusAfinidad) modDesglose.push({ label: game.i18n.localize("TQ.Hechizo.ModAfinidad"), valor: bonusAfinidad });
    modDesglose.forEach(m => { m.signo = m.valor >= 0 ? "+" : "−"; m.valorAbs = Math.abs(m.valor); });

    const mostrarAplicarResultado = !fallo;
    const datosChat = {
      etiqueta: hechizo.name, puntuacion, bonificador: mod, dificultad: dif, debilitado, dolorExtremo, dado: dadoTotal, dadoDisplay: config.autoExito ? "—" : (dadoDisplayCustom ?? TQRoll._dadoDisplay(dadoTotal, tiradas)), total, exitos, resultado, css: resultado.css, pd: null, desgloseHechizo, modDesglose, mostrarFortuna: !config.autoExito && !config.dosFortuna, mostrarLucky: !config.autoExito && !config.dosFortuna && TQRoll._hasLucky(this), actorId: this.uuid, mostrarAplicarResultado, bonusEspiritu, requiereTiradaEspiritu: hechizo.system.requiereTiradaEspiritu ?? false, espirituArtefacto: opciones.artefacto?.system?.espiritu ?? null, permanente: config.permanente ? config.pmElegido : 0, hechizoId: hechizo.id, duracionTexto: textoDuracion(config.duracion, config.permanente), duracionClave: hechizo.system.inmediato || config.permanente ? "" : config.duracion, espDuracion, criticos: textoCriticosHechizo(exitos)
    };
    const contenido = await foundry.applications.handlebars.renderTemplate(
      "systems/tierras-quebradas/templates/dialogs/tirada-resultado.hbs", datosChat
    );
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }), content: contenido, ...TQRoll._rollModeData(modoTirada), flags: {
        "tierras-quebradas": {
          etiqueta: hechizo.name, puntuacion, dificultad: dif, bonificador: mod, rollMode: modoTirada, bonusFinalOriginal: mod, actorId: this.uuid, habClave: null, tablaComplicacion: "magia", esRepeticion: false, totalOriginal: total, exitosOriginales: exitos, resultadoCssOriginal: resultado.css, resultadoLabelOriginal: resultado.label, dadoDisplayOriginal: config.autoExito ? "—" : (dadoDisplayCustom ?? TQRoll._dadoDisplay(dadoTotal, tiradas)), debilitadoOriginal: debilitado, dolorExtremoOriginal: dolorExtremo, desgloseHechizo, requiereTiradaEspiritu: hechizo.system.requiereTiradaEspiritu ?? false, bonusEspiritu, pmGastados: opciones.artefacto ? (opciones.artefactoPmCoste ?? costePM) : costePM, permanente: config.permanente ? config.pmElegido : 0, hechizoId: hechizo.id, duracionTexto: textoDuracion(config.duracion, config.permanente), duracionClave: hechizo.system.inmediato || config.permanente ? "" : config.duracion, espDuracion
        }
      }
    });

    if (opciones.artefacto) {
      const pmDisp = opciones.artefacto.system.pm ?? 0;
      const pmGasto = opciones.artefactoPmCoste ?? costePM;
      await opciones.artefacto.update({ "system.pm": Math.max(0, pmDisp - pmGasto) });
    } else await this._pagarPMHechizo(hechizo, costePM);

    if (resultado.css.includes("complicacion")) {
      const count = config.dosFortuna ? numComplicaciones : 1;
      for (let i = 0; i < count; i++) await tirarComplicacion(TABLA_COMPLICACIONES_MAGIA, this, { pm: opciones.artefacto ? (opciones.artefactoPmCoste ?? costePM) : costePM });
    }

  }

  async _luchaDeEspiritu(nombreHechizo, bonusCaster = 0, espirituAtacanteOverride = null, nombreAtacanteOverride = null) {
    const blancos = [...game.user.targets].map(t => t.actor).filter(Boolean);
    if (!blancos.length) {
      ui.notifications.warn(game.i18n.localize("TQ.Warn.SinObjetivo"));
      return false;
    }
    const modoTirada = TQRoll.modoActual();
    const espirituAtacante = espirituAtacanteOverride ?? (this.system.caracteristicas?.espiritu?.valor ?? 0);
    const nombreAtacante = nombreAtacanteOverride ?? this.name;
    const { total: dadoAtacante } = await TQRoll._tirarExplosivo(10, modoTirada);
    const totalAtacante = dadoAtacante + espirituAtacante + bonusCaster;
    const resultados = [];
    for (const blanco of blancos) {
      const espiritu = blanco.system.caracteristicas?.espiritu?.valor ?? 0;
      const { total: dado } = await TQRoll._tirarExplosivo(10, modoTirada);
      resultados.push({ blanco, espiritu, dado, total: dado + espiritu, gana: totalAtacante > dado + espiritu });
    }
    const ganadas = resultados.filter(r => r.gana).length;
    const css = ganadas === resultados.length ? "exito" : ganadas === 0 ? "fallo" : "parcial";
    const titulo = ganadas === resultados.length ? game.i18n.localize("TQ.Magia.HechizSurteEfecto")
      : ganadas === 0 ? game.i18n.localize("TQ.Magia.ObjetivoResiste")
      : game.i18n.format("TQ.Magia.EfectoParcial", { n: ganadas, total: resultados.length });
    const lineas = resultados.map(r => `${r.blanco.name}: ${r.dado} + ${r.espiritu}${game.i18n.localize("TQ.Magia.AbrevEsp")} = <strong>${r.total}</strong>${resultados.length > 1 ? ` — ${game.i18n.localize(r.gana ? "TQ.Magia.Afectado" : "TQ.Magia.Resistido")}` : ""}`);

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }), flavor: game.i18n.format("TQ.Magia.LuchaEspiritu", { hechizo: nombreHechizo, target: blancos.map(b => b.name).join(", ") }), content: `<div class="tq-result-card ${css}">
        <div class="tq-card-titulo">${titulo}</div>
        <hr/>
        <div class="tq-desglose" style="text-align:center;">
          ${nombreAtacante}: ${dadoAtacante} + ${espirituAtacante}${game.i18n.localize("TQ.Magia.AbrevEsp")}${bonusCaster ? ` + ${bonusCaster}${game.i18n.localize("TQ.Magia.AbrevCrit")}` : ""} = <strong>${totalAtacante}</strong><br>
          ${lineas.join("<br>")}
        </div>
      </div>`, ...TQRoll._rollModeData(modoTirada)
    });
    for (const r of resultados) if (!r.gana) ui.notifications.warn(game.i18n.format("TQ.Magia.Resiste", { nombre: r.blanco.name, hechizo: nombreHechizo }));
    return ganadas === resultados.length;
  }

  async recuperarPM() {



    const result = await DialogV2.wait({
      window: { title: game.i18n.localize("TQ.Magia.RecuperarTitulo") }, content: `<div style="display:grid;gap:8px;padding:4px;">
        <div style="display:flex;align-items:center;gap:8px;">
          <label>${game.i18n.localize("TQ.Magia.HorasSueno")}</label>
          <input type="number" name="horas" value="8" min="1" style="width:60px;" />
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <input type="checkbox" name="lanzarSuenos" id="tq-tirar-suenos" />
          <label for="tq-tirar-suenos">${game.i18n.localize("TQ.Magia.TiradaSuenos")}</label>
        </div>
      </div>`, rejectClose: false, buttons: [
        {
          action: "ok", label: game.i18n.localize("TQ.Botones.RecuperarPM"), default: true, callback: (_ev, btn) => {
            const campos = btn.form.elements;
            return {
              horas: parseInt(campos.horas?.value) || 1, lanzarSuenos: campos.lanzarSuenos?.checked ?? false
            };
          }
        }, { action: "cancelar", label: game.i18n.localize("TQ.Botones.Cancelar") }
      ]
    });
    if (!result || result === "cancelar") return;

    const { horas, lanzarSuenos } = result;
    const pmActual = this.system.hechiceria?.pmActual ?? 0;
    const pmMax = this.system.hechiceria?.pmMax ?? 0;
    const pmBase = Math.floor(horas / 2);

    if (lanzarSuenos) {
      const habilidad = this.system.habilidades?.["suenhos"];
      let puntuacion = 0;
      if (habilidad) {
        const base = this.system.bases[habilidad.base]?.valor ?? 0;
        puntuacion = base + (habilidad.nivel ?? 0);
      }
      await TQRoll.dialogoTirada(game.i18n.localize("TQ.Habilidades.suenhos"), puntuacion, {
        actor: this, habClave: "suenhos", dificultadPorDefecto: 15,
        pmRecuperadoBase: pmBase, pmRecuperadoExito: horas
      });
      return;
    }

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `<div class="tq-result-card exito">
        <div class="tq-card-titulo"><strong>${game.i18n.localize("TQ.Magia.RecuperacionTitulo")}</strong></div>
        <hr/>
        <p>${game.i18n.format("TQ.Magia.Descansa", { nombre: this.name, horas, pm: pmBase, actual: pmActual, max: pmMax })}</p>
        <div class="tq-fortuna-actions">
          <button class="tq-aplicar-recuperacion-pm" type="button" data-actor-id="${this.uuid}" data-pm-recuperado="${pmBase}">
            ${game.i18n.localize("TQ.Botones.AplicarRecuperacion")} (+${pmBase} PM)
          </button>
        </div>
      </div>`,
      flags: { "tierras-quebradas": { esRecuperacionPM: true } }
    });
  }


  async meditarPM() {
    const valor = this.system.caracteristicas?.espiritu?.valor ?? 0;
    const etiqueta = game.i18n.localize("TQ.Caracteristicas.espiritu");
    return TQRoll.dialogoTirada(etiqueta, valor, {
      actor: this, escalaDif: "meditacion", dificultadPorDefecto: 15,
      pmRecuperadoBase: 0, pmRecuperadoExito: 1, pmRecuperadoCritico: 2, dialogClasses: ["tq-tirada-meditacion"], dialogTitle: game.i18n.localize("TQ.Magia.RecuperarTitulo")
    });
  }

  async rezarPM() {
    const valor = this.system.caracteristicas?.espiritu?.valor ?? 0;
    const etiqueta = game.i18n.localize("TQ.Caracteristicas.espiritu");
    return TQRoll.dialogoTirada(etiqueta, valor, {
      actor: this, escalaDif: "meditacion", dificultadPorDefecto: 15,
      dialogClasses: ["tq-tirada-meditacion"], dialogTitle: game.i18n.localize("TQ.Magia.RecuperarTitulo"),
      modoRezo: true
    });
  }

  async abrirReduccionLealtad() {
    const lealtad = this.system.lealtad ?? {};
    const elegido = await DialogV2.wait({
      window: { title: game.i18n.localize("TQ.Rezo.ReduccionTitulo"), width: 340 },
      classes: ["tq-conversion-lealtad"],
      content: `<p>${game.i18n.format("TQ.Rezo.ReduccionTexto", { nombre: this.name })}</p>`,
      rejectClose: false,
      buttons: [
        { action: "ley", label: botonLealtad(lealtad, "ley"), disabled: !(lealtad.ley ?? 0) },
        { action: "elementos", label: botonLealtad(lealtad, "elementos"), disabled: !(lealtad.elementos ?? 0) },
        { action: "caos", label: botonLealtad(lealtad, "caos"), disabled: !(lealtad.caos ?? 0) },
        { action: "antepasados", label: botonLealtad(lealtad, "antepasados"), disabled: !(lealtad.antepasados ?? 0) }
      ]
    });
    if (!elegido) return;
    await this.update({ [`system.lealtad.${elegido}`]: Math.max(0, (lealtad[elegido] ?? 0) - 1) });
  }

  async abrirConversionLealtad(exitos) {
    const lealtadBase = this.system.lealtad ?? {};
    let advertencia = "";

    while (true) {
      const lealtad = this.system.lealtad ?? {};
      const result = await DialogV2.wait({
        window: { title: game.i18n.localize("TQ.Rezo.ConversionTitulo"), width: 360 },
        classes: ["tq-conversion-lealtad"],
        content: `
          <p class="tq-conv-advertencia">${advertencia}</p>
          <p>${game.i18n.format("TQ.Rezo.ConversionTexto", { exitos })}</p>
          <div style="margin-top:8px;">
            <label style="font-size:12px;">${game.i18n.localize("TQ.Rezo.Cantidad")}:
              <input type="number" name="cantidad" min="1" max="${exitos}" value="1" style="width:60px;margin-left:4px;">
            </label>
          </div>`,
        rejectClose: false,
        buttons: [
          { action: "ley", label: botonLealtad(lealtad, "ley"), disabled: !(lealtad.ley ?? 0), callback: (_ev, b) => ({ tipo: "ley", cantidad: parseInt(b.form.elements.cantidad.value) || 1 }) },
          { action: "elementos", label: botonLealtad(lealtad, "elementos"), disabled: !(lealtad.elementos ?? 0), callback: (_ev, b) => ({ tipo: "elementos", cantidad: parseInt(b.form.elements.cantidad.value) || 1 }) },
          { action: "caos", label: botonLealtad(lealtad, "caos"), disabled: !(lealtad.caos ?? 0), callback: (_ev, b) => ({ tipo: "caos", cantidad: parseInt(b.form.elements.cantidad.value) || 1 }) },
          { action: "antepasados", label: botonLealtad(lealtad, "antepasados"), disabled: !(lealtad.antepasados ?? 0), callback: (_ev, b) => ({ tipo: "antepasados", cantidad: parseInt(b.form.elements.cantidad.value) || 1 }) }
        ]
      });

      if (!result) return;

      const { tipo, cantidad } = result;
      if (cantidad > exitos) {
        advertencia = game.i18n.format("TQ.Rezo.ExcedeLimite", { max: exitos });
        continue;
      }
      const lealtadActual = lealtad[tipo] ?? 0;
      if (lealtadActual < cantidad) {
        advertencia = game.i18n.format("TQ.Rezo.LealtadInsuficiente", { tipo: nombreLealtad(tipo), disponible: lealtadActual });
        continue;
      }

      const pmActual = this.system.hechiceria?.pmActual ?? 0;
      const pmMax = this.system.hechiceria?.pmMax ?? 0;
      const gastada = Math.min(cantidad, Math.max(0, pmMax - pmActual));
      if (!gastada) return ui.notifications.warn(game.i18n.localize("TQ.Rezo.PMCompletos"));
      await this.update({
        [`system.lealtad.${tipo}`]: lealtadActual - gastada,
        "system.hechiceria.pmActual": pmActual + gastada
      });
      if (gastada < cantidad) ui.notifications.info(game.i18n.format("TQ.Rezo.SoloCaben", { n: gastada }));
      return;
    }
  }

  async recibirDanho(pd) {

    const salud = this.system.salud;
    const fortuna = this.system.fortuna;
    const pvMax = salud.pvMax?.valor ?? 0;
    const pvActual = salud.pvActual?.valor ?? 0;

    let pdFinal = pd;
    if ((fortuna?.actual ?? 0) >= 2) {
      const gastar = await DialogV2.confirm({
        window: { title: game.i18n.localize("TQ.Fortuna.GastarTitulo") }, content: `<p>${game.i18n.format("TQ.Fortuna.GastarPregunta", { nombre: this.name, pd })}</p>`, yes: { label: game.i18n.localize("TQ.Fortuna.SiGastar"), icon: "" }, no: { label: game.i18n.localize("TQ.Fortuna.NoGastar"), icon: "" }
      });
      if (gastar) {
        pdFinal = tqRound(pd / 2);
        await this.update({ "system.fortuna.actual": fortuna.actual - 2 });
        ui.notifications.info(game.i18n.format("TQ.Fortuna.DanhoReducido", { nombre: this.name, danho: pdFinal }));
      }
    }

    const pvResultante = pvActual - pdFinal;
    const updates = {};

    if (pdFinal >= pvMax) {
      updates["system.salud.pvActual.valor"] = 0;
      updates["system.salud.muerto"] = true;
      updates["system.salud.incapacitado"] = true;
      await this.update(updates);
      ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card fallo"><div class="tq-card-titulo">${game.i18n.localize("TQ.Combate.HeridaMortal")}</div><hr/><p>${game.i18n.format("TQ.Combate.HeridaMortalTexto", { nombre: this.name, pd: pdFinal, pv: pvMax })}</p></div>`
      });
      return;
    }

    updates["system.salud.pvActual.valor"] = pvResultante;

      const umbralHeridaGrave = Math.floor(pvMax / 2);
    const umbralHeridaLeve = Math.floor(umbralHeridaGrave / 2);
    const nuevasHeridas = Object.values(foundry.utils.deepClone(this.system.heridas ?? {}));
    let heridaRegistrada = false;
    if (pdFinal >= umbralHeridaGrave) {
      if (!salud.heridasGraves1) updates["system.salud.heridasGraves1"] = true;
      else if (!salud.heridasGraves2) updates["system.salud.heridasGraves2"] = true;
      nuevasHeridas.push({ tipo: "grave", descripcion: "", dano: pdFinal, sanando: false });
      heridaRegistrada = true;
    } else if (pdFinal >= umbralHeridaLeve) {
      if (!salud.heridasLeves1) updates["system.salud.heridasLeves1"] = true;
      else if (!salud.heridasLeves2) updates["system.salud.heridasLeves2"] = true;
      else if (!salud.heridasLeves3) updates["system.salud.heridasLeves3"] = true;
      else if (!salud.heridasLeves4) updates["system.salud.heridasLeves4"] = true;
      nuevasHeridas.push({ tipo: "leve", descripcion: "", dano: pdFinal, sanando: false });
      heridaRegistrada = true;
    } else if (pdFinal > 0) {
      nuevasHeridas.push({ tipo: "rasguño", descripcion: "", dano: pdFinal, sanando: false });
      heridaRegistrada = true;
    }
    if (heridaRegistrada) updates["system.heridas"] = nuevasHeridas;

    const leves1 = updates["system.salud.heridasLeves1"] ?? salud.heridasLeves1;
    const leves2 = updates["system.salud.heridasLeves2"] ?? salud.heridasLeves2;
    const leves3 = updates["system.salud.heridasLeves3"] ?? salud.heridasLeves3;
    const leves4 = updates["system.salud.heridasLeves4"] ?? salud.heridasLeves4;
    const graves1 = updates["system.salud.heridasGraves1"] ?? salud.heridasGraves1;
    const graves2 = updates["system.salud.heridasGraves2"] ?? salud.heridasGraves2;
    if ((leves1 && leves2) || graves1 || graves2)
      updates["system.salud.debilitado"] = true;
    if (graves2 || (leves1 && leves2 && graves1) || (leves1 && leves2 && leves3 && leves4))
      updates["system.salud.incapacitado"] = true;

    const nuevaHeridaGrave = updates["system.salud.heridasGraves1"] || updates["system.salud.heridasGraves2"];
    if (nuevaHeridaGrave && this.type === "pj") {
      ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion"><div class="tq-card-titulo">${game.i18n.localize("TQ.Combate.DesgasteArmadura")}</div><hr/><p>${game.i18n.format("TQ.Combate.DesgasteArmaduraTexto", { nombre: this.name })}</p></div>`
      });
    }

    if (pvResultante <= 0) {
      updates["system.salud.incapacitado"] = true;
      updates["system.salud.pvActual.valor"] = 0;

      if (pdFinal >= umbralHeridaGrave) {
        updates["system.salud.agonia"] = true;
        ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion"><div class="tq-card-titulo">${game.i18n.localize("TQ.Salud.agonia")}</div><hr/><p>${game.i18n.format("TQ.Salud.AgoniaTexto", { nombre: this.name, pv: pvMax })}</p></div>`
        });
      } else {
        ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor: this }), content: `<p>${game.i18n.format("TQ.Salud.IncapacitadoTexto", { nombre: this.name })}</p>`
        });
      }
    }

    await this.update(updates, { tqDesdeRecibir: true });
    if (pdFinal >= umbralHeridaGrave) await this._consecuenciaHeridaGrave(pdFinal);
  }

  async _consecuenciaHeridaGrave(magnitud) {
    const tolerancia = this.items.some(i => i.type === "ventaja" && i.name === "Tolerancia al dolor");
    const soloLesiones = !!this.system.salud?.incapacitado;
    const boton = (clase, texto) => `<button class="${clase}" data-actor-id="${this.uuid}">${texto}</button>`;
    const texto = game.i18n.format(soloLesiones ? "TQ.HeridaGrave.TextoIncapacitado" : "TQ.HeridaGrave.Texto", { nombre: this.name, magnitud });
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion">
        <div class="tq-card-titulo">${game.i18n.format("TQ.HeridaGrave.Titulo", { nombre: this.name })}</div>
        <hr/>
        <p>${texto}</p>${tolerancia && !soloLesiones ? `<p>${game.i18n.localize("TQ.HeridaGrave.Tolerancia")}</p>` : ""}
        <div class="tq-card-botones">${boton("tq-grave-lesiones", game.i18n.localize("TQ.HeridaGrave.Lesiones"))}${soloLesiones ? "" : boton("tq-grave-cuerpo", game.i18n.format("TQ.HeridaGrave.Cuerpo", { dificultad: magnitud }))}</div>
      </div>`,
      flags: { "tierras-quebradas": { heridaGrave: { magnitud, tolerancia } } }
    });
  }

  puedeElegirConsecuencia() {
    if (!this.isOwner) return false;
    if (!game.user.isGM) return true;
    return !game.users.some(u => u.active && !u.isGM && this.testUserPermission(u, "OWNER"));
  }

  consecuenciaResuelta(id) {
    return (this.getFlag("tierras-quebradas", "gravesResueltas") ?? []).includes(id);
  }

  async resolverHeridaGrave(id, eleccion, magnitud, tolerancia) {
    if (this.consecuenciaResuelta(id)) return;
    const resueltas = this.getFlag("tierras-quebradas", "gravesResueltas") ?? [];
    await this.setFlag("tierras-quebradas", "gravesResueltas", [...resueltas, id].slice(-20));
    if (eleccion === "lesiones") return this.tirarLesion();
    const cuerpo = this.system.caracteristicas?.cuerpo?.valor ?? 0;
    const resultado = await TQRoll.tirar(game.i18n.localize("TQ.HeridaGrave.EtiquetaCuerpo"), cuerpo, magnitud, { actor: this, bonificador: tolerancia ? 2 : 0 });
    if (resultado && resultado.exitos < 0) {
      await this.update({ "system.salud.incapacitado": true });
      ui.notifications.warn(game.i18n.format("TQ.HeridaGrave.Incapacitado", { nombre: this.name }));
    }
  }

  async intentarPrimerosAuxilios(heridaIdx = null) {


    const habilidad = this.system.habilidades?.primerosAuxilios;
    if (!habilidad) return;

    let total;
    if (typeof habilidad === "number") {
      total = habilidad;
    } else {
      if ((habilidad.nivel ?? 0) === 0) {
        return ui.notifications.warn(game.i18n.localize("TQ.Warn.PAEspecializada"));
      }
      const base = this.system.bases[habilidad.base]?.valor ?? 0;
      total = base + (habilidad.nivel ?? 0) ;
    }

    const targetActor = game.user.targets.first()?.actor ?? this;
    const esSelf = targetActor.uuid === this.uuid;

    const html = `
      <div style="display:grid;gap:8px;padding:4px;">
        <p style="margin:0"><strong>${game.i18n.localize("TQ.PA.TratandoA")}</strong> ${targetActor.name}</p>
        <p style="margin:0">${game.i18n.localize("TQ.Dialogo.Puntuacion")}: <strong>${total}</strong></p>
        <div style="display:flex;align-items:center;gap:8px;">
          <label style="white-space:nowrap">${game.i18n.localize("TQ.PA.TipoTratamiento")}</label>
          <select name="tipo" style="flex:1;">
            <option value="10">${game.i18n.localize("TQ.PA.RasgunoDif")}</option>
            <option value="15" selected>${game.i18n.localize("TQ.PA.HeridaLeveDif")}</option>
            <option value="20">${game.i18n.localize("TQ.PA.HeridaGraveDif")}</option>
            <option value="20_agonia">${game.i18n.localize("TQ.PA.AgoniaDif")}</option>
            <option value="15_desangre">${game.i18n.localize("TQ.PA.DesangreDif")}</option>
          </select>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <input type="checkbox" name="autocuracion" id="tq-pa-auto" ${esSelf ? "checked" : ""} />
          <label for="tq-pa-auto">${game.i18n.localize("TQ.PA.Autocuracion")}</label>
        </div>
      </div>`;

    const config = await DialogV2.wait({
      window: { title: game.i18n.localize("TQ.PA.Titulo"), width: 380 }, content: html, rejectClose: false, buttons: [
        {
          action: "tirar", label: game.i18n.localize("TQ.Botones.Tirar"), default: true, callback: (_ev, button) => {
            const campos = button.form.elements;
            return { tipo: campos.tipo.value, autocuracion: campos.autocuracion.checked };
          }
        }, { action: "cancelar", label: game.i18n.localize("TQ.Botones.Cancelar") }
      ]
    });
    if (!config || config === "cancelar") return;

    const esAgonia = config.tipo === "20_agonia";
    const esDesangre = config.tipo === "15_desangre";
    let dificultad, etiqueta;
    if (esAgonia) {
      dificultad = 20;
      etiqueta = game.i18n.localize("TQ.PA.EtiquetaAgonia");
    } else if (esDesangre) {
      dificultad = 15;
      etiqueta = game.i18n.localize("TQ.PA.EtiquetaDesangre");
    } else {
      dificultad = parseInt(config.tipo);
      etiqueta = game.i18n.localize("TQ.PA.Titulo");
    }
    const bonificador = config.autocuracion ? -2 : 0;

    const modDesglose = this.system.salud?.ceguera
      ? [{ label: game.i18n.localize("TQ.Salud.ceguera"), valor: -4, signo: "−", valorAbs: 4 }]
      : null;
    const puntuacionMostrada = modDesglose ? total : null;
    if (modDesglose) total -= 4;
    const resultado = await TQRoll.tirar(etiqueta, total, dificultad, {
      actor: this, bonificador, modDesglose, puntuacionMostrada
    });
    if (!resultado) return;

    const exitos = resultado.exitos;
    const updates = {};

    if (exitos >= 0) {
      if (esAgonia) {
        updates["system.salud.agonia"] = false;
        ui.notifications.info(game.i18n.format("TQ.PA.AgoniaEstabilizada", { nombre: targetActor.name }));
      } else if (esDesangre) {
        updates["system.salud.desangre"] = false;
        ui.notifications.info(game.i18n.format("TQ.PA.DesangteDetenido", { nombre: targetActor.name }));
      } else {
        const pdCritico = numCriticos(exitos);
        const pdTotal = 1 + pdCritico;
        const pvActual = targetActor.system.salud?.pvActual?.valor ?? 0;
        const pvMax = targetActor.system.salud?.pvMax?.valor ?? 0;
        updates["system.salud.pvActual.valor"] = Math.min(pvActual + pdTotal, pvMax);
        if (heridaIdx !== null) {
          const heridas = Object.values(foundry.utils.deepClone(targetActor.system.heridas ?? {}));
          if (heridas[heridaIdx]) {
            heridas[heridaIdx].sanando = true;
            updates["system.heridas"] = heridas;
          }
        }
        const critico = pdCritico > 0 ? ` ${game.i18n.format("TQ.PA.PorCritico", { pd: pdCritico })}` : "";
        ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor: this }),
          content: `<div class="tq-result-card exito"><div class="tq-card-titulo">${game.i18n.localize("TQ.PA.Titulo")}</div><hr/><p>${game.i18n.format("TQ.PA.Curados", { nombre: targetActor.name, pd: pdTotal, critico })}</p></div>`,
          ...TQRoll._rollModeData()
        });
      }
      if (typeof habilidad !== "number" && !habilidad.exito && !resultado.autoDisponible) await this.update({ "system.habilidades.primerosAuxilios.exito": true });
      if (Object.keys(updates).length) await targetActor.update(updates);
    } else {
      ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }),
        content: `<div class="tq-result-card fallo"><div class="tq-card-titulo">${game.i18n.localize("TQ.PA.Titulo")}</div><hr/><p>${game.i18n.format("TQ.PA.NoSana", { nombre: targetActor.name })}</p></div>`,
        ...TQRoll._rollModeData()
      });
    }
  }

  async estabilizar() {

    if (!this.system.salud?.agonia) return ui.notifications.warn(game.i18n.format("TQ.Warn.NoAgonia", { nombre: this.name }));
    const habilidad = this.system.habilidades?.primerosAuxilios;
    let base = 0, puntuacion = 0;
    if (habilidad) {
      base = this.system.bases[habilidad.base]?.valor ?? 0;
      puntuacion = base + (habilidad.nivel ?? 0) ;
    }
    const resultado = await TQRoll.tirar(game.i18n.localize("TQ.PA.EtiquetaAgonia"), puntuacion, 20, { actor: this });
    if (resultado.exitos >= 0) {
      await this.update({ "system.salud.agonia": false });
      ui.notifications.info(game.i18n.format("TQ.PA.Estabilizado", { nombre: this.name }));
    }
  }

  async _aplicarEntorno(entorno) {
    const updates = {};
    for (const { clave, bonus } of (entorno.system.habilidades ?? [])) {
      if (!clave || !bonus) continue;
      const habilidad = this.system.habilidades?.[clave];
      if (habilidad !== undefined)
        updates[`system.habilidades.${clave}.nivel`] = (habilidad.nivel ?? 0) + bonus;
    }
    await this.update(updates);
  }

  // Ojo esto, revisar a ver como está, porque aquí funciona bien pero en las especies no.
  async _revertirEntorno(entorno) {
    const updates = {};
    for (const { clave, bonus } of (entorno.system.habilidades ?? [])) {
      if (!clave || !bonus) continue;
      const habilidad = this.system.habilidades?.[clave];
      if (habilidad !== undefined)
        updates[`system.habilidades.${clave}.nivel`] = Math.max(0, (habilidad.nivel ?? 0) - bonus);
    }
    await this.update(updates);
  }

  _nivelProfesion(clave) {
    const habilidad = this.system.habilidades?.[clave];
    if (habilidad !== undefined) return { ruta: `system.habilidades.${clave}.nivel`, nivel: habilidad.nivel ?? 0 };
    for (const grupo of ["verbos", "esferas"]) {
      const nivel = this.system.hechiceria?.[grupo]?.[clave];
      if (nivel !== undefined) return { ruta: `system.hechiceria.${grupo}.${clave}`, nivel: nivel ?? 0, magia: true };
    }
    return null;
  }

  async _aplicarProfesion(profesion) {
    const updates = { "system.profesion": profesion.name };
    let magiaAplicada = false;
    let especializacion = [];

    for (const { clave, bonus } of (profesion.system.habilidades ?? [])) {
      if (!clave || !bonus) continue;
      const destino = this._nivelProfesion(clave);
      if (!destino) continue;
      updates[destino.ruta] = (updates[destino.ruta] ?? destino.nivel) + bonus;
      if (destino.magia) magiaAplicada = true;
    }

    const especializaciones = profesion.system.especializaciones ?? [];
    if (especializaciones.length) {
      const opciones = especializaciones.map((e, i) => `<option value="${i}">${e.nombre}</option>`).join("");
      const idxStr = await DialogV2.prompt({
        window: { title: game.i18n.format("TQ.Dialogo.EspecializacionTitulo", { nombre: profesion.name }), width: 320 },
        content: `<p>${game.i18n.localize("TQ.Dialogo.EligeEspecializacion")}</p><select id="tq-esp-sel" style="width:100%;margin-top:4px;">${opciones}</select>`,
        ok: { label: game.i18n.localize("TQ.Botones.Confirmar"), callback: () => document.getElementById("tq-esp-sel").value }
      });
      if (idxStr !== null && idxStr !== undefined) {
        especializacion = especializaciones[parseInt(idxStr)]?.habilidades ?? [];
        for (const { clave, bonus } of especializacion) {
          if (!clave || !bonus) continue;
          const habilidad = this.system.habilidades?.[clave];
          if (habilidad !== undefined) {
            const existing = updates[`system.habilidades.${clave}.nivel`] ?? (habilidad.nivel ?? 0);
            updates[`system.habilidades.${clave}.nivel`] = existing + bonus;
          }
        }
      }
    }

    await this.update(updates);
    await profesion.update({ "flags.tierras-quebradas.magiaAplicada": magiaAplicada, "flags.tierras-quebradas.especializacion": especializacion });

    for (const v of (profesion.system.ventajas ?? [])) {
      await Item.create({
        name: v.nombre, type: "ventaja", system: { coste: v.coste ?? 0, tipo: v.tipo ?? "ventaja", efecto: v.efecto ?? "", fuente: "profesion" }
      }, { parent: this });
    }
  }

  // Mismo del anterior
  async _revertirProfesion(profesion) {
    const updates = { "system.profesion": "" };
    const magiaAplicada = profesion.getFlag("tierras-quebradas", "magiaAplicada");
    const especializacion = profesion.getFlag("tierras-quebradas", "especializacion") ?? [];

    for (const { clave, bonus } of [...(profesion.system.habilidades ?? []), ...especializacion]) {
      if (!clave || !bonus) continue;
      const destino = this._nivelProfesion(clave);
      if (!destino || (destino.magia && !magiaAplicada)) continue;
      updates[destino.ruta] = Math.max(0, (updates[destino.ruta] ?? destino.nivel) - bonus);
    }
    await this.update(updates);

    const ventajasProf = this.items.filter(i => i.type === "ventaja" && i.system.fuente === "profesion");
    for (const v of ventajasProf) await v.delete();
  }

  async _aplicarOrigen(origen) {
    const updates = {};

    if (origen.system.idiomaNoativo) {
      updates["system.idiomaNoativo"] = origen.system.idiomaNoativo;
      updates["system.habilidades.idioma1.nombre"] = origen.system.idiomaNoativo;
    }

    if (origen.system.religion) {
      updates["system.religion"] = origen.system.religion;
    }

    if (origen.system.ppBonus) {
      updates["system.puntosPP"] = (this.system.puntosPP ?? 0) + origen.system.ppBonus;
    }

    for (const { clave, bonus, nombre } of (origen.system.habilidades ?? [])) {
      if (!clave || !bonus) continue;
      const nivel = this.system.habilidades?.[clave]?.nivel ?? 0;
      updates[`system.habilidades.${clave}.nivel`] = nivel + bonus;
      if (nombre && clave.startsWith("idioma")) {
        updates[`system.habilidades.${clave}.nombre`] = nombre;
      }
    }

    await this.update(updates);
  }

  async _revertirOrigen(origen) {
    const updates = {};

    if (origen.system.idiomaNoativo) {
      updates["system.idiomaNoativo"] = "";
      if (this.system.habilidades?.idioma1?.nombre === origen.system.idiomaNoativo) {
        updates["system.habilidades.idioma1.nombre"] = "";
      }
    }

    if (origen.system.religion) {
      updates["system.religion"] = "";
    }

    if (origen.system.ppBonus) {
      updates["system.puntosPP"] = Math.max(0, (this.system.puntosPP ?? 0) - origen.system.ppBonus);
    }

    for (const { clave, bonus, nombre } of (origen.system.habilidades ?? [])) {
      if (!clave || !bonus) continue;
      const nivel = this.system.habilidades?.[clave]?.nivel ?? 0;
      updates[`system.habilidades.${clave}.nivel`] = Math.max(0, nivel - bonus);
      if (nombre && clave.startsWith("idioma")) {
        updates[`system.habilidades.${clave}.nombre`] = "";
      }
    }

    await this.update(updates);
  }

  async _aplicarEspecie(especie) {
    const updates = {};

    const ppActual = this.system.puntosPP ?? 0;
    updates["system.puntosPP"] = ppActual - (especie.system.costePP ?? 0);

    const aplicado = {};
    for (const [clave, bonus] of [["cuerpo", especie.system.bonusCuerpo], ["mente", especie.system.bonusMente], ["espiritu", especie.system.bonusEspiritu]]) {
      if (!bonus) continue;
      const valor = this.system.caracteristicas?.[clave]?.valor ?? 5;
      const nuevo = Math.max(valor, Math.min(9, valor + bonus));
      aplicado[clave] = nuevo - valor;
      updates[`system.caracteristicas.${clave}.valor`] = nuevo;
    }

    await this.update(updates);
    await especie.update({ "flags.tierras-quebradas.aplicado": { cuerpo: 0, mente: 0, espiritu: 0, ...aplicado }, "flags.tierras-quebradas.puntosRepartidos": 0 });
    ui.notifications.info(game.i18n.format("TQ.Info.EspecieAplicada", { nombre: especie.name, pp: especie.system.costePP }));
  }

  async _revertirEspecie(especie) {
    const updates = {};

    updates["system.puntosPP"] = (this.system.puntosPP ?? 0) + (especie.system.costePP ?? 0);

    const aplicado = especie.getFlag("tierras-quebradas", "aplicado")
      ?? { cuerpo: especie.system.bonusCuerpo, mente: especie.system.bonusMente, espiritu: especie.system.bonusEspiritu };
    for (const [clave, bonus] of Object.entries(aplicado)) {
      if (!bonus) continue;
      updates[`system.caracteristicas.${clave}.valor`] = (this.system.caracteristicas?.[clave]?.valor ?? 5) - bonus;
    }

    await this.update(updates);
    ui.notifications.info(game.i18n.format("TQ.Info.EspecieRetirada", { nombre: especie.name, pp: especie.system.costePP }));
    const puntosRepartidos = especie.getFlag("tierras-quebradas", "puntosRepartidos") ?? 0;
    if (puntosRepartidos) ui.notifications.warn(game.i18n.format("TQ.Warn.EspeciePuntosRepartidos", { nombre: especie.name, n: puntosRepartidos }), { permanent: true });
  }

  async tirarHeridaProfunda() {
    const roll = await new Roll("1d3").evaluate();
    if (game.dice3d) await game.dice3d.showForRoll(roll, game.user, true, null, false);
    const pd = roll.total;
    const salud = this.system.salud;
    const heridas = Object.values(foundry.utils.deepClone(this.system.heridas ?? {}));
    let idx = heridas.findLastIndex(h => h.tipo === "grave");
    if (idx < 0) idx = heridas.length - 1;
    if (idx < 0) idx = heridas.push({ tipo: "grave", descripcion: "", dano: 0, sanando: false }) - 1;
    heridas[idx].dano = (heridas[idx].dano ?? 0) + pd;
    const magnitud = heridas[idx].dano;
    const pv = (salud.pvActual?.valor ?? 0) - pd;
    const updates = { "system.heridas": heridas, "system.salud.pvActual.valor": Math.max(0, pv) };
    let estado = "";
    if (pv <= 0) {
      const grave = heridas[idx].tipo === "grave";
      Object.assign(updates, { "system.salud.incapacitado": true, "system.salud.agonia": grave || (salud.agonia ?? false) });
      estado = game.i18n.format(grave ? "TQ.Lesion.ProfundaAgonia" : "TQ.Lesion.ProfundaIncapacitado", { nombre: this.name });
    }
    await this.update(updates);
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion">
        <div class="tq-card-titulo">${game.i18n.localize("TQ.Lesion.ProfundaTitulo")}</div>
        <hr/>
        <p>${game.i18n.format("TQ.Lesion.ProfundaTexto", { nombre: this.name, pd, magnitud, pv: Math.max(0, updates["system.salud.pvActual.valor"]) })}</p>${estado ? `<p><strong>${estado}</strong></p>` : ""}
      </div>`, ...TQRoll._rollModeData()
    });
    return pd;
  }

  async marcarArmaClavada() {
    await this.toggleStatusEffect("armaClavada", { active: true });
    ui.notifications.info(game.i18n.format("TQ.Lesion.Clavada", { nombre: this.name }));
  }

  async _perderOjo() {
    const tiene = n => this.items.some(i => i.type === "ventaja" && i.name === n);
    const tuerto = tiene("Falta de un ojo");
    const nombre = tuerto ? "Ceguera" : "Falta de un ojo";
    if (!tiene(nombre)) {
      const pack = game.packs.get("tierras-quebradas.ventajas");
      const entrada = pack ? (await pack.getIndex()).find(e => e.name === nombre) : null;
      const doc = entrada ? await pack.getDocument(entrada._id) : null;
      if (doc) await this.createEmbeddedDocuments("Item", [doc.toObject()]);
    }
    if (tuerto) await this.update({ "system.salud.ceguera": true });
    ui.notifications.warn(game.i18n.format(tuerto ? "TQ.Lesion.Ciego" : "TQ.Lesion.Tuerto", { nombre: this.name }));
  }

  async tirarLesion() {
    const LESIONES = [
      null,
      { min: 1, max: 4, clave: "Pierna" }, { min: 5, max: 8, clave: "Brazo" }, { min: 9, max: 10, clave: "Conmocion" }, { min: 11, max: 12, clave: "Profunda" }, { min: 13, max: 14, clave: "Facial" }, { min: 15, max: 17, clave: "Desangre" }, { min: 18, max: 19, clave: "Dolor" }, { min: 20, max: 20, clave: "Ojo" }
    ];

    const roll = await new Roll("1d20").evaluate();
    const resultadoRoll = roll.total;
    const entrada = LESIONES.find(e => e && resultadoRoll >= e.min && resultadoRoll <= e.max);
    const botones = resultadoRoll >= 11 && resultadoRoll <= 12
      ? `<div class="tq-card-botones"><button class="tq-lesion-profunda" data-actor-id="${this.uuid}">${game.i18n.localize("TQ.Lesion.Tirar1d3")}</button><button class="tq-lesion-clavada" data-actor-id="${this.uuid}">${game.i18n.localize("TQ.Lesion.ClavadaBoton")}</button></div>`
      : "";

    if (game.dice3d) await game.dice3d.showForRoll(roll, game.user, true, null, false);
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion">
        <div class="tq-card-titulo">${game.i18n.format("TQ.Lesion.Titulo", { resultado: resultadoRoll })}</div>
        <hr/>
        <p><strong>${game.i18n.localize(`TQ.Lesion.Tabla.${entrada.clave}.Titulo`)}</strong> <em>(${game.i18n.localize(`TQ.Lesion.Tabla.${entrada.clave}.Tipos`)})</em></p>
        <p>${game.i18n.localize(`TQ.Lesion.Tabla.${entrada.clave}.Efecto`)}</p>${botones}
      </div>`, ...TQRoll._rollModeData()
    });

    if (resultadoRoll >= 1 && resultadoRoll <= 4) {
      await this.update({ "system.salud.piernaInutilizada": true });
      ui.notifications.warn(game.i18n.format("TQ.Lesion.Pierna", { nombre: this.name }));
    }

    if (resultadoRoll >= 5 && resultadoRoll <= 8) {
      await this.update({ "system.salud.brazoInutilizado": true });
      ui.notifications.warn(game.i18n.format("TQ.Lesion.Brazo", { nombre: this.name }));
    }

    if (resultadoRoll >= 13 && resultadoRoll <= 14) {
      const atractivoActual = this.system.caracteristicas?.atractivo?.valor ?? 0;
      const atractivoNuevo = Math.max(-3, atractivoActual - 1);
      await this.update({ "system.caracteristicas.atractivo.valor": atractivoNuevo });
      ui.notifications.warn(game.i18n.format("TQ.Lesion.Atractivo", { nombre: this.name, desde: atractivoActual, hasta: atractivoNuevo }));
    }

    if (resultadoRoll >= 15 && resultadoRoll <= 17) {
      await this.update({ "system.salud.desangre": true });
      ui.notifications.warn(game.i18n.format("TQ.Lesion.Desangre", { nombre: this.name }));
    }

    if (resultadoRoll >= 18 && resultadoRoll <= 19) {
      await this.update({ "system.salud.dolorExtremo": true });
      ui.notifications.warn(game.i18n.format("TQ.Lesion.DolorExtremo", { nombre: this.name }));
    }

    if (resultadoRoll === 20) await this._perderOjo();

    if (resultadoRoll >= 9 && resultadoRoll <= 10) {
      const magnitud = await DialogV2.prompt({
        window: { title: game.i18n.localize("TQ.Lesion.ConmocionTitulo") }, content: `<div style="padding:8px">
          <label>${game.i18n.localize("TQ.Lesion.MagnitudLabel")}</label>
          <input type="number" id="tq-conmocion-mag" value="1" min="1" style="width:80px;margin-left:8px;" />
        </div>`, ok: { label: game.i18n.localize("TQ.Lesion.TirarCuerpo"), callback: () => parseInt(document.getElementById("tq-conmocion-mag").value) || 1 }
      });
      if (magnitud) {
    
        const cuerpo = this.system.caracteristicas?.cuerpo?.valor ?? 0;
        await TQRoll.tirar(game.i18n.localize("TQ.Lesion.TiradaConmocion"), cuerpo, magnitud, { actor: this });
      }
    }
  }


  calcPX(clave, cantidad = 1) {
    const habilidad = this.system.habilidades?.[clave];
    if (!habilidad) return null;
    const pxActual = habilidad.px ?? 0;
    const nivel = habilidad.nivel ?? 0;

    if (cantidad < 0) {
      return {
        updates: { [`system.habilidades.${clave}.px`]: Math.max(0, pxActual + cantidad) }, subio: false, nivelNuevo: nivel
      };
    }

    const px = pxActual + cantidad;
    const subio = px > nivel;
    return {
      updates: {
        [`system.habilidades.${clave}.nivel`]: subio ? nivel + 1 : nivel, [`system.habilidades.${clave}.px`]: subio ? px - (nivel + 1) : px
      }, subio, nivelNuevo: subio ? nivel + 1 : nivel
    };
  }

  async añadirPXHabilidad(clave, cantidad) {
    if (!cantidad || cantidad === 0) return;
    const resultado = this.calcPX(clave, cantidad);
    if (!resultado) return;
    await this.update(resultado.updates);
    if (resultado.subio) {
      const etiqueta = this.system.habilidades?.[clave]?.nombre && clave.startsWith("idioma")
        ? this.system.habilidades[clave].nombre
        : (game.i18n.localize(`TQ.Habilidades.${clave}`) || clave);
      ui.notifications.info(game.i18n.format("TQ.Info.HabilidadSube", { nombre: etiqueta, nivel: resultado.nivelNuevo }));
    }
  }

  async aplicarFinDeSesionPX() {
    const habs = this.system.habilidades;
    const updates = {};
    const conPX = [];
    const subidas = [];

    const donesPara = this.system.donesPara ?? [];
    for (const [clave, habilidad] of Object.entries(habs)) {
      if (!habilidad.exito) continue;
      const px = donesPara.includes(clave) ? 2 : 1;
      const resultado = this.calcPX(clave, px);
      if (!resultado) continue;
      Object.assign(updates, resultado.updates);
      updates[`system.habilidades.${clave}.exito`] = false;
      const etiqueta = habilidad.nombre && clave.startsWith("idioma")
        ? habilidad.nombre
        : (game.i18n.localize(`TQ.Habilidades.${clave}`) || clave);
      conPX.push({ etiqueta, px });
      if (resultado.subio) subidas.push({ etiqueta, nivelNuevo: resultado.nivelNuevo });
    }

    const camposMarca = [
      "pasionAmorUsada", "pasionOdioUsada", "pasionExtraUsada", "motivacionUsada",
      "rasgoPos1Usada", "rasgoPos2Usada", "rasgoPos3Usada",
      "rasgoNeg1Usada", "rasgoNeg2Usada", "rasgoNeg3Usada"
    ];
    const marcasActivas = camposMarca.filter(c => this.system[c]);
    let fortunaGanada = 0;
    if (marcasActivas.length > 0) {
      const fortuna = this.system.fortuna;
      const fortunaNueva = Math.min(fortuna.actual + marcasActivas.length, fortuna.max);
      fortunaGanada = fortunaNueva - fortuna.actual;
      if (fortunaGanada > 0) updates["system.fortuna.actual"] = fortunaNueva;
      for (const campo of marcasActivas) updates[`system.${campo}`] = false;
    }

    if (!Object.keys(updates).length) {
      return ui.notifications.info(game.i18n.localize("TQ.Info.SinHabilidadesExito"));
    }

    await this.update(updates);

    let msg = `<div class="tq-result-card complicacion"><div class="tq-card-titulo">${game.i18n.format("TQ.FinSesion.TituloNombre", { nombre: this.name })}</div><hr/>`;
    if (conPX.length) {
      const px1 = conPX.filter(e => e.px === 1).map(e => e.etiqueta);
      const px2 = conPX.filter(e => e.px === 2).map(e => e.etiqueta);
      if (px1.length) msg += `<p><strong>+1 PX:</strong> ${px1.join(", ")}</p>`;
      if (px2.length) msg += `<p><strong>+2 PX:</strong> ${px2.join(", ")}</p>`;
    }
    if (subidas.length) msg += `<p><strong>${game.i18n.localize("TQ.FinSesion.SubidaNivel")}</strong> ${subidas.map(s => `${s.etiqueta} → ${game.i18n.format("TQ.FinSesion.Nivel", { nivel: s.nivelNuevo })}`).join(", ")}</p>`;
    if (fortunaGanada > 0) msg += `<p>${game.i18n.format("TQ.FinSesion.FortunaTrasfondo", { fortuna: fortunaGanada })}</p>`;
    msg += `</div>`;
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: this }), content: msg });
  }

  async asignarPXHito(totalPXFijo = null) {

    const habs = this.system.habilidades;

    let opcionesHTML = "";
    for (const [clave, habilidad] of Object.entries(habs)) {
      let etiqueta;
      if (habilidad.nombre && clave.startsWith("idioma")) etiqueta = habilidad.nombre;
      else etiqueta = game.i18n.localize(`TQ.Habilidades.${clave}`) || clave;
      const pxNeed = (habilidad.nivel ?? 0) + 1;
      opcionesHTML += `<label style="display:flex;align-items:center;gap:6px;margin:1px 0;font-size:12px;cursor:pointer;">
        <input type="checkbox" id="hab_${clave}" name="hab_${clave}" value="${clave}" class="tq-apuntar-check" />
        <label for="hab_${clave}" class="tq-circulo tq-apuntar-circulo" style="width:16px;height:16px;cursor:pointer;flex-shrink:0;"></label>
        <span style="flex:1;">${etiqueta}</span>
        <span style="font-size:10px;opacity:0.7;">Nv.${habilidad.nivel ?? 0} · ${habilidad.px ?? 0}/${pxNeed} PX</span>
      </label>`;
    }

    const pxFinal = totalPXFijo ?? game.settings.get("tierras-quebradas", "pxAventura") ?? 3;
    const pxCabecera = `<p style="font-weight:bold;margin-bottom:8px;">${game.i18n.format("TQ.FinAventura.PXDisponibles", { px: pxFinal })} <input type="hidden" name="totalPX" value="${pxFinal}" /></p>`;

    const html = `
      <div style="padding:4px;">
        ${pxCabecera}
        <p style="font-size:11px;opacity:0.7;margin-bottom:6px;">${game.i18n.localize("TQ.FinAventura.MaxUnoPorHabilidad")}</p>
        <div style="max-height:300px;overflow-y:auto;border:1px solid var(--tq-bg-mid);padding:4px;border-radius:4px;">
          ${opcionesHTML}
        </div>
      </div>`;

    const config = await DialogV2.wait({
      window: { title: game.i18n.format("TQ.FinAventura.Titulo", { nombre: this.name }), width: 420 }, content: html, rejectClose: false, buttons: [
        {
          action: "asignar", label: game.i18n.localize("TQ.Botones.Asignar"), default: true, callback: (_ev, button) => {
            const campos = button.form;
            const totalPX = parseInt(campos.elements.totalPX?.value) || 3;
            const seleccionadas = [...campos.querySelectorAll("input[type=checkbox]:checked")].map(cb => cb.value);
            return { totalPX, seleccionadas };
          }
        }, { action: "cancelar", label: game.i18n.localize("TQ.Botones.Cancelar") }
      ]
    });
    if (!config || config === "cancelar") return;

    const { totalPX, seleccionadas } = config;
    if (!seleccionadas.length) return ui.notifications.warn(game.i18n.localize("TQ.Warn.SinHabilidadesSeleccionadas"));
    if (seleccionadas.length > totalPX) {
      return ui.notifications.warn(game.i18n.format("TQ.Warn.DemasiadosPX", { max: totalPX, marcadas: seleccionadas.length }));
    }

    const updates = {};
    const subidas = [];

    for (const clave of seleccionadas) {
      const resultado = this.calcPX(clave, 1);
      if (!resultado) continue;
      Object.assign(updates, resultado.updates);
      if (resultado.subio) {
        const habilidad = habs[clave];
        const etiqueta = habilidad.nombre && clave.startsWith("idioma")
          ? habilidad.nombre
          : (game.i18n.localize(`TQ.Habilidades.${clave}`) || clave);
        subidas.push({ etiqueta, nivelNuevo: resultado.nivelNuevo });
      }
    }

    await this.update(updates);

    const nombres = [];
    for (const claveHabilidad of seleccionadas) {
      const habilidadBucle = habs[claveHabilidad];
      if (habilidadBucle.nombre && claveHabilidad.startsWith("idioma")) nombres.push(habilidadBucle.nombre);
      else nombres.push(game.i18n.localize(`TQ.Habilidades.${claveHabilidad}`) || claveHabilidad);
    }
    let msg = `<div class="tq-result-card complicacion"><div class="tq-card-titulo">${game.i18n.format("TQ.FinAventura.Titulo", { nombre: this.name })}</div><hr/>`;
    msg += `<p><strong>+1 PX:</strong> ${nombres.join(", ")}</p>`;
    if (subidas.length) {
      msg += `<p><strong>${game.i18n.localize("TQ.FinSesion.SubidaNivel")}</strong> ${subidas.map(s => `${s.etiqueta} → ${game.i18n.format("TQ.FinSesion.Nivel", { nivel: s.nivelNuevo })}`).join(", ")}</p>`;
    }
    msg += `</div>`;
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: this }), content: msg });
  }


  async _preUpdate(changed, options, userId) {
    await super._preUpdate(changed, options, userId);
    if (changed.system?.lealtad) {
      options._oldLealtad = {};
      for (const r of ["caos", "ley", "elementos", "antepasados"]) {
        options._oldLealtad[r] = this.system.lealtad?.[r] ?? 0;
      }
    }
  }

  async _onUpdate(changed, options, userId) {
    await super._onUpdate(changed, options, userId);
    if (game.userId !== userId) return;
    await estadosDesdeSalud(this, changed.system?.salud);

    if (changed.system?.lealtad && options._oldLealtad && game.userId === userId) {
      const hitoUpdates = {};
      let msg50 = [], msg100 = [];
      for (const r of ["caos", "ley", "elementos", "antepasados"]) {
        const oldVal = options._oldLealtad[r] ?? 0;
        const newVal = this.system.lealtad?.[r] ?? 0;
        if (oldVal < 50 && newVal >= 50) {
          const espActual = this.system.caracteristicas?.espiritu?.valor ?? 5;
          hitoUpdates["system.caracteristicas.espiritu.valor"] = (hitoUpdates["system.caracteristicas.espiritu.valor"] ?? espActual) + 1;
          msg50.push(r);
        }
        if (oldVal < 100 && newVal >= 100) {
          const destMax = this.system.destino?.max ?? 1;
          const destActual = this.system.destino?.actual ?? 0;
          hitoUpdates["system.destino.max"] = (hitoUpdates["system.destino.max"] ?? destMax) + 1;
          hitoUpdates["system.destino.actual"] = (hitoUpdates["system.destino.actual"] ?? destActual) + 1;
          msg100.push(r);
        }
      }
      if (Object.keys(hitoUpdates).length) {
        await this.update(hitoUpdates);
        if (msg50.length) {
          ChatMessage.create({
            speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-bendicion-msg"><strong>${game.i18n.format("TQ.Lealtad.Hito50Titulo", { religiones: msg50.join(", ") })}</strong><p>${game.i18n.format("TQ.Lealtad.Hito50Texto", { nombre: this.name })}</p></div>`
          });
        }
        if (msg100.length) {
          ChatMessage.create({
            speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-bendicion-msg"><strong>${game.i18n.format("TQ.Lealtad.Hito100Titulo", { religiones: msg100.join(", ") })}</strong><p>${game.i18n.format("TQ.Lealtad.Hito100Texto", { nombre: this.name })}</p></div>`
          });
        }
      }
    }

    if (!options.tqDesdeRecibir && changed.system?.heridas !== undefined) {
      const heridas = Object.values(changed.system.heridas ?? {});
      const numLeves = heridas.filter(h => h.tipo === "leve").length;
      const numGraves = heridas.filter(h => h.tipo === "grave").length;
      const circuloUpdates = {
        "system.salud.heridasLeves1": numLeves >= 1,
        "system.salud.heridasLeves2": numLeves >= 2,
        "system.salud.heridasLeves3": numLeves >= 3,
        "system.salud.heridasLeves4": numLeves >= 4,
        "system.salud.heridasGraves1": numGraves >= 1,
        "system.salud.heridasGraves2": numGraves >= 2,
      };
      await this.update(circuloUpdates, { tqDesdeRecibir: true });
      return;
    }

    const saludCambiada = changed.system?.salud;
    if (!saludCambiada) return;
    const camposHerida = ["heridasLeves1", "heridasLeves2", "heridasLeves3", "heridasLeves4", "heridasGraves1", "heridasGraves2"];
    if (!camposHerida.some(f => f in saludCambiada)) return;

    if (this.type === "pj" && (saludCambiada.heridasGraves1 === true || saludCambiada.heridasGraves2 === true)) {
      ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }), content: `<div class="tq-result-card complicacion"><div class="tq-card-titulo">${game.i18n.localize("TQ.Combate.DesgasteArmadura")}</div><hr/><p>${game.i18n.format("TQ.Combate.DesgasteArmaduraTexto", { nombre: this.name })}</p></div>`
      });
    }

    const salud = this.system.salud;
    const carga = this.system.carga?.valor ?? 0;
    const fuerza = this.system.derivadas?.fuerza?.valor ?? 3;

    const porHeridas = (salud.heridasLeves1 && salud.heridasLeves2) || salud.heridasGraves1 || salud.heridasGraves2;
    const porCarga = carga > fuerza * 3;
    const debeDebilitado = porHeridas || porCarga;

    if (debeDebilitado !== (salud.debilitado ?? false)) {
      await this.update({ "system.salud.debilitado": debeDebilitado });
    }

    const debeIncapacitado = salud.heridasGraves2 || (salud.heridasLeves1 && salud.heridasLeves2 && salud.heridasGraves1) || (salud.heridasLeves1 && salud.heridasLeves2 && salud.heridasLeves3 && salud.heridasLeves4);
    if (debeIncapacitado !== (salud.incapacitado ?? false)) {
      await this.update({ "system.salud.incapacitado": debeIncapacitado });
    }
  }

  async _onCreate(data, options, userId) {
    await super._onCreate(data, options, userId);
    if (game.userId !== userId) return;
    const pvMax = this.system.salud?.pvMax?.valor ?? 0;
    if (pvMax > 0) await this.update({ "system.salud.pvActual.valor": pvMax });
  }

  async _dialogoSeleccionTokens(titulo, tokens) {
    if (!tokens.length) return [];
    const filas = tokens.map(t => `
      <div style="display:flex;align-items:center;gap:8px;margin:4px 0;">
        <input type="checkbox" id="tok-${t.id}" data-id="${t.id}" />
        <label for="tok-${t.id}" style="flex:1;cursor:pointer;">${t.name}</label>
        <span style="font-size:0.85em;opacity:0.7;">${t.melee}</span>
      </div>`).join("");
    const ids = await foundry.applications.api.DialogV2.wait({
      window: { title: titulo, width: 320 },
      content: `<div style="padding:4px 0;">${filas}</div>`,
      rejectClose: false,
      buttons: [
        { action: "ok", label: "OK", default: true, callback: (_ev, btn) => {
          return [...btn.form.querySelectorAll("input[type=checkbox]:checked")].map(cb => cb.dataset.id);
        }},
        { action: "cancel", label: game.i18n.localize("TQ.Cancelar") }
      ]
    });
    return Array.isArray(ids) ? ids : null;
  }

  async _tirarMeleeMultiple(arma, puntuacion, md, modDesglose, targetActor) {
    const modo = await new Promise(resolve => {
      const lbl1 = game.i18n.localize("TQ.Melee.YoElUnico");
      const lbl2 = game.i18n.localize("TQ.Melee.DefensorElUnico");
      const btnStyle = "flex:1;white-space:nowrap;padding:8px 10px;cursor:pointer;";
      Hooks.once("renderDialogV2", (app, html) => {
        const root = html?.element ?? html;
        root?.querySelectorAll?.("[data-modo-choice]")?.forEach(btn => {
          btn.addEventListener("click", () => { resolve(btn.dataset.modoChoice); app.close(); });
        });
      });
      foundry.applications.api.DialogV2.wait({
        window: { title: game.i18n.localize("TQ.Melee.MeleeMultipleTitulo"), width: 420 },
        content: `<p style="margin:0 0 10px;">${game.i18n.localize("TQ.Melee.Inferioridad")}</p><div style="display:flex;gap:8px;padding-bottom:4px;"><button data-modo-choice="1vsN" type="button" style="${btnStyle}">${lbl1}</button><button data-modo-choice="Nvs1" type="button" style="${btnStyle}">${lbl2}</button></div>`,
        buttons: [{ action: "cancel", label: game.i18n.localize("TQ.Cancelar") }],
        rejectClose: false,
      }).then(() => resolve(null));
    });
    if (!modo) return;

    const todosTokens = (game.scenes.active?.tokens ?? [])
      .filter(t => t.actor && t.actor.uuid !== this.uuid)
      .map(t => {
        const rival = TQRoll._prepararDatosRival(t.actor);
        return { id: t.actor.uuid, name: t.name, melee: rival.puntuacion, danho: rival };
      });

    const danhoArma = { ...this._datosDanhoArma(arma, md), armado: TQRoll.esArmado(arma) };
    if (this.system.salud?.dolorExtremo) modDesglose.push({ label: game.i18n.localize("TQ.Salud.dolorExtremo"), valor: -2, signo: "−", valorAbs: 2 });

    if (modo === "1vsN") {
      const candidatos = todosTokens;
      const ids = await this._dialogoSeleccionTokens(game.i18n.localize("TQ.Melee.SeleccionarOponentes"), candidatos);
      if (!ids?.length) return;
      const oponentes = ids.map(id => candidatos.find(t => t.id === id)).filter(Boolean)
        .map(o => ({ actorId: o.id, nombre: o.name, puntuacion: o.melee, danho: o.danho ?? null }));
      if (!oponentes.length) return;

      const bonoSuperioridad1vsN = (oponentes.length - 1) * 2;
      const filasOponentes = await TQRoll.rollOponentesMultiple(oponentes, bonoSuperioridad1vsN);

      const optsDialogo = await TQRoll.dialogoTirada(arma.name, puntuacion, {
        actor: this, modo: "melee-multiple", esCombate: true, habClave: arma.system.habilidad,
        longitudArma: arma.system.longitud ?? "media", maniobraOponentes: oponentes.map(o => ({ id: o.actorId, nombre: o.nombre })),
        modDesglose: modDesglose.length ? modDesglose : null,
        bonificadorDefecto: this._sumModsMagicosHabilidad(arma.system.habilidad, arma.id),
        danho: danhoArma
      });
      if (!optsDialogo) return;
      if (optsDialogo.dosFortuna) await TQRoll._gastarDosFortuna(this, optsDialogo);

      await TQRoll.tirarMeleeMultiple({
        unico: this, unicoPuntuacion: optsDialogo.puntuacionFinal + (optsDialogo.bonificador ?? 0),
        unicoDanho: danhoArma, unicoNombre: this.name, filasOponentes, modo: "1vsN",
        modDesglose: optsDialogo.modDesgloseLocal?.length ? optsDialogo.modDesgloseLocal : null,
        dosFortuna: optsDialogo.dosFortuna,
        maniobra: optsDialogo.maniobra ? { ...optsDialogo.maniobra, objetivo: optsDialogo.maniobra.objetivo ?? oponentes[0].actorId } : null
      });
    } else {
      if (!targetActor) {
        ui.notifications.warn(game.i18n.localize("TQ.Warn.Nvs1SinDefensor"));
        return;
      }
      const candidatos = todosTokens.filter(t => t.id !== (targetActor?.uuid ?? ""));
      const idsAliados = await this._dialogoSeleccionTokens(game.i18n.localize("TQ.Melee.SeleccionarAliados"), candidatos);
      if (!idsAliados) return;
      const aliados = idsAliados.map(id => candidatos.find(t => t.id === id)).filter(Boolean);

      const defRival = TQRoll._prepararDatosRival(targetActor);

      const [filaDefensor] = await TQRoll.rollOponentesMultiple(
        [{ actorId: targetActor.uuid, nombre: targetActor.name, puntuacion: defRival.puntuacion, danho: null }]
      );

      const bonoSuperioridad = aliados.length * 2;
      const aliadosOponentes = aliados.map(a => ({ actorId: a.id, nombre: a.name, puntuacion: a.melee, danho: a.danho }));
      const filasAliados = aliadosOponentes.length ? await TQRoll.rollOponentesMultiple(aliadosOponentes, bonoSuperioridad) : [];

      const optsJugador = await TQRoll.dialogoTirada(arma.name, puntuacion, {
        actor: this, modo: "melee-multiple", esCombate: true, habClave: arma.system.habilidad,
        longitudArma: arma.system.longitud ?? "media", maniobraSinBarrido: true,
        modDesglose: modDesglose.length ? modDesglose : null,
        bonificadorDefecto: this._sumModsMagicosHabilidad(arma.system.habilidad, arma.id),
        danho: danhoArma
      });
      if (!optsJugador) return;

      let filaPJ;
      if (optsJugador.dosFortuna) {
        const modoTiradaPJ = TQRoll.modoActual();
        const debPJ = this.system?.salud?.debilitado ?? false;
        const carasPJ = debPJ ? 6 : 10;
        const rPJ1 = await TQRoll._tirarExplosivo(carasPJ, modoTiradaPJ);
        const rPJ2 = await TQRoll._tirarExplosivo(carasPJ, modoTiradaPJ);
        await TQRoll._gastarDosFortuna(this, optsJugador);
        const pjDiceTotal = rPJ1.total + rPJ2.total;
        const pjDadoDisplay = `${TQRoll._dadoDisplay(rPJ1.total, rPJ1.tiradas)} + ${TQRoll._dadoDisplay(rPJ2.total, rPJ2.tiradas)}`;
        const pjPuntuacion = optsJugador.puntuacionFinal + (optsJugador.bonificador ?? 0);
        const pjTotal = pjDiceTotal + pjPuntuacion + bonoSuperioridad;
        const pjContenido = await foundry.applications.handlebars.renderTemplate(
          "systems/tierras-quebradas/templates/dialogs/tirada-multimelee-rivales.hbs",
          { filas: [{ nombre: this.name, dadoDisplay: pjDadoDisplay, puntuacion: pjPuntuacion, bonoSuperioridad: bonoSuperioridad || null, total: pjTotal }] }
        );
        await ChatMessage.create({ content: pjContenido, ...TQRoll._rollModeData(modoTiradaPJ) });
        filaPJ = {
          actorId: this.uuid, nombre: this.name, puntuacion: pjPuntuacion, danho: danhoArma,
          dadoDisplay: pjDadoDisplay, bonoSuperioridad: bonoSuperioridad || null, total: pjTotal,
          diceTotal: pjDiceTotal, tiradas: [...rPJ1.tiradas, ...rPJ2.tiradas],
          complicaciones: (rPJ1.dado === 1 ? 1 : 0) + (rPJ2.dado === 1 ? 1 : 0)
        };
      } else {
        const pjPuntuacion = optsJugador.puntuacionFinal + (optsJugador.bonificador ?? 0);
        [filaPJ] = await TQRoll.rollOponentesMultiple(
          [{ actorId: this.uuid, nombre: this.name, puntuacion: pjPuntuacion, danho: danhoArma }],
          bonoSuperioridad
        );
      }

      const filasOponentes = [filaPJ, ...filasAliados];
      const defDanho = { danoArma: defRival.danoArma, tipo: defRival.tipo, md: defRival.md, manos: "1m", noLetal: defRival.noLetal ?? false, bonoDano: 0, armado: defRival.armado };

      await TQRoll.tirarMeleeMultiple({
        unico: targetActor, unicoPuntuacion: defRival.puntuacion, unicoDanho: defDanho,
        unicoNombre: targetActor?.name ?? game.i18n.localize("TQ.Combate.Defensor"),
        filasOponentes, modo: "Nvs1",
        modDesglose: null, dosFortuna: optsJugador.dosFortuna, pjActorId: this.uuid,
        unicoDicePreroll: filaDefensor.diceTotal,
        unicoTiradasPreroll: filaDefensor.tiradas,
        unicoDadoDisplayPreroll: filaDefensor.dadoDisplay,
        maniobra: optsJugador.maniobra ? { ...optsJugador.maniobra, objetivo: targetActor.uuid, rivalArma: TQRoll._armaRivalDe(defRival) } : null
      });
    }
  }

  async _tirarGolpeAislado(arma, puntuacion, md, tipoAccion, modDesglose, targetActor) {
    const habClave = arma.system.habilidad;
    const danho = this._datosDanhoArma(arma, md);

    const _datosDefensa = (actor) => {
      if (!actor) return null;
      if (actor.type === "pj") {
        const esquivar = actor.system.habilidades?.esquivar;
        const esquivarTotal = esquivar?.total ?? 0;
        if (esquivarTotal > 0) return {
          puntuacion: esquivarTotal,
          habLabel: game.i18n.localize("TQ.Habilidades.esquivar"),
          debilitado: actor.system.salud?.debilitado ?? false
        };
        const agilidad = actor.system.bases?.agilidad?.valor ?? 0;
        return {
          puntuacion: agilidad,
          habLabel: game.i18n.localize("TQ.Bases.agilidad"),
          debilitado: actor.system.salud?.debilitado ?? false
        };
      }
      const habs = actor.system.habilidades ?? {};
      for (const [k, v] of Object.entries(habs)) {
        if (k.toLowerCase().includes("esquivar")) {
          const total = typeof v === "number" ? v : (v.total ?? v.nivel ?? 0);
          if (total > 0) return { puntuacion: total, habLabel: k, debilitado: actor.system.salud?.debilitado ?? false };
        }
      }
      const agilidad = actor.system.bases?.agilidad?.valor ?? 0;
      return { puntuacion: agilidad, habLabel: game.i18n.localize("TQ.Bases.agilidad"), debilitado: actor.system.salud?.debilitado ?? false };
    };

    const _getDefensorDatos = (actor) => {
      const datos = _datosDefensa(actor);
      return datos && { ...datos, puntuacion: datos.puntuacion + actor._bonoDemoniaco("esquivar") };
    };

    const actoresEscena = [];
    const actoresMap = new Map();
    if (!targetActor) {
      for (const token of (canvas.scene?.tokens ?? [])) {
        const actor = token.actor;
        if (!actor || actor.uuid === this.uuid) continue;
        if (!actoresMap.has(actor.uuid)) {
          const dd = _getDefensorDatos(actor);
          actoresMap.set(actor.uuid, actor);
          actoresEscena.push({ uuid: actor.uuid, name: actor.name, puntuacion: dd?.puntuacion ?? 0, habLabel: dd?.habLabel ?? game.i18n.localize("TQ.Habilidades.esquivar"), debilitado: dd?.debilitado ?? false });
        }
      }
    }

    const defDatos = targetActor ? _getDefensorDatos(targetActor) : null;
    const rivalDatosGA = {
      puntuacion: defDatos?.puntuacion ?? 0,
      habLabel: defDatos?.habLabel ?? game.i18n.localize("TQ.Habilidades.esquivar"),
      debilitado: defDatos?.debilitado ?? false,
      tieneTarget: !!targetActor,
      actoresEscena
    };

    if (!targetActor && actoresEscena.length > 0) {
      const hookId = Hooks.on("renderDialogV2", (_app, html) => {
        const actorSel = html.querySelector(".tq-ga-actor-select");
        if (!actorSel) return;
        Hooks.off("renderDialogV2", hookId);
        const puntuacionInput = html.querySelector("#rival_puntuacion_ga");
        const debilitadoInput = html.querySelector("#debilitado_bonus_ga");
        const uuidInput = html.querySelector("#target_actor_uuid_ga");
        const debAviso = html.querySelector("#tq-ga-deb-aviso");
        const update = () => {
          const opt = actorSel.options[actorSel.selectedIndex];
          if (!opt?.value) return;
          if (puntuacionInput) puntuacionInput.value = opt.dataset.puntuacion ?? "0";
          if (debilitadoInput) debilitadoInput.value = opt.dataset.debilitado === "true" ? "2" : "0";
          if (uuidInput) uuidInput.value = opt.value;
          if (debAviso) debAviso.style.display = opt.dataset.debilitado === "true" ? "" : "none";
        };
        actorSel.addEventListener("change", update);
        if (actorSel.options.length > 1) { actorSel.selectedIndex = 1; update(); }
      });
    }

    const etiquetaAccion = tipoAccion === "ignora"
      ? game.i18n.localize("TQ.Melee.IgnoraMelee")
      : game.i18n.localize("TQ.Melee.TrataDeEscapar");
    const textoContextual = tipoAccion === "ignora" ? "TQ.Melee.TextoIgnoraMelee" : null;

    const resultado = await TQRoll.dialogoTirada(etiquetaAccion, puntuacion, {
      actor: this,
      targetActor,
      modo: tipoAccion === "ignora" ? "golpe-aislado" : "trata-de-escapar",
      esCombate: true,
      habClave,
      modDesglose: modDesglose.length ? modDesglose : null,
      bonificadorDefecto: this._sumModsMagicosHabilidad(habClave, arma.id),
      danho,
      rivalDatosGA,
      actoresMapGA: actoresMap,
      textoContextual
    });

    if (this.type === "pj" && resultado && resultado.exitos >= 0) {
      const habilidad = this.system.habilidades?.[habClave];
      if (habilidad && !habilidad.exito) {
        await this.update({ [`system.habilidades.${habClave}.exito`]: true });
      }
    }
  }

  async _tirarExplosion(arma) {
    const [, cantidad, caras] = String(arma.system.danoArma ?? "").match(/^\s*(\d+)d(\d+)/) ?? [];
    if (!cantidad) return ui.notifications.warn(game.i18n.format("TQ.Explosion.SinDados", { nombre: arma.name }));
    const dados = [];
    for (let i = 0; i < Number(cantidad); i++) dados.push((await new Roll(`1d${caras}`).evaluate()).total);
    const filas = dados.map((_, i) => {
      const cuantos = dados.length - i;
      const pd = dados.slice(0, cuantos).reduce((a, b) => a + b, 0);
      return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:4px 0;">
        <span>${i * 2}-${(i + 1) * 2} m: <strong>${pd} PD</strong> (${cuantos}d${caras})</span>
        <button class="tq-explosion-aplicar" type="button" data-danho="${pd}" style="width:auto;flex-shrink:0;">${game.i18n.localize("TQ.Botones.AplicarDanho")}</button>
      </div>`;
    }).join("");
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `<div class="tq-tirada-resultado parcial tq-tablas-card">
  <div class="tq-chat-header"><span class="tq-chat-etiqueta">${arma.name}</span></div>
  <p style="text-align:center;margin:6px 0;"><i class="fas fa-dice-d6"></i> ${cantidad}d${caras}: ${dados.join(" + ")} = <strong>${dados.reduce((a, b) => a + b, 0)} PD</strong></p>
  ${filas}
  <p style="font-size:11px;margin:6px 0 0;">${game.i18n.localize("TQ.Explosion.Ayuda")}</p>
</div>`,
      ...TQRoll._rollModeData()
    });
  }

  async _tirarDistanciaEnfrentada(arma, puntuacion, md, reaccion, modDesglose, targetActor) {
    const habClave = arma.system.habilidad;
    const modos = reaccion === "a-cubierto" ? "distancia-cubierto" : "distancia-escudo";
    const esProyectil = arma.system.alcance === "proyectil";
    const danho = this._datosDanhoArma(arma, md);

    const _datosDefensa = (actor) => {
      if (!actor) return null;
      if (modos === "distancia-cubierto") {
        if (actor.type === "pj") {
          const esquivar = actor.system.habilidades?.esquivar;
          const total = esquivar?.total ?? 0;
          if (total > 0) return { puntuacion: total, habLabel: game.i18n.localize("TQ.Habilidades.esquivar") };
          return { puntuacion: actor.system.bases?.agilidad?.valor ?? 0, habLabel: game.i18n.localize("TQ.Bases.agilidad") };
        }
        const habs = actor.system.habilidades ?? {};
        for (const [k, v] of Object.entries(habs)) {
          if (k.toLowerCase().includes("esquivar")) {
            const total = typeof v === "number" ? v : (v.total ?? v.nivel ?? 0);
            if (total > 0) return { puntuacion: total, habLabel: k };
          }
        }
        return { puntuacion: actor.system.bases?.agilidad?.valor ?? 0, habLabel: game.i18n.localize("TQ.Bases.agilidad") };
      } else {
        if (actor.type === "pj") {
          const escudo = actor.system.habilidades?.escudo;
          return { puntuacion: escudo?.total ?? 0, habLabel: game.i18n.localize("TQ.Habilidades.escudo") };
        }
        const habs = actor.system.habilidades ?? {};
        for (const [k, v] of Object.entries(habs)) {
          if (k.toLowerCase().includes("escudo")) {
            const total = typeof v === "number" ? v : (v.total ?? v.nivel ?? 0);
            return { puntuacion: total, habLabel: k };
          }
        }
        return { puntuacion: 0, habLabel: game.i18n.localize("TQ.Habilidades.escudo") };
      }
    };

    const _getDefensorDatos = (actor) => {
      const datos = _datosDefensa(actor);
      return datos && { ...datos, puntuacion: datos.puntuacion + actor._bonoDemoniaco(modos === "distancia-cubierto" ? "esquivar" : "escudo") };
    };

    const actoresEscena = [];
    const actoresMap = new Map();
    if (!targetActor) {
      for (const token of (canvas.scene?.tokens ?? [])) {
        const actor = token.actor;
        if (!actor || actor.uuid === this.uuid) continue;
        if (!actoresMap.has(actor.uuid)) {
          const dd = _getDefensorDatos(actor);
          actoresMap.set(actor.uuid, actor);
          actoresEscena.push({ uuid: actor.uuid, name: actor.name, puntuacion: dd?.puntuacion ?? 0, habLabel: dd?.habLabel ?? game.i18n.localize("TQ.Habilidades.esquivar") });
        }
      }
    }

    const defDatos = targetActor ? _getDefensorDatos(targetActor) : null;
    const rivalDatosDA = {
      puntuacion: defDatos?.puntuacion ?? 0,
      habLabel: defDatos?.habLabel ?? game.i18n.localize("TQ.Habilidades.esquivar"),
      tieneTarget: !!targetActor,
      actoresEscena,
      mostrarPenalizador: modos === "distancia-cubierto" && esProyectil
    };

    if (!targetActor && actoresEscena.length > 0) {
      const hookId = Hooks.on("renderDialogV2", (_app, html) => {
        const actorSel = html.querySelector(".tq-da-actor-select");
        if (!actorSel) return;
        Hooks.off("renderDialogV2", hookId);
        const puntuacionInput = html.querySelector("#defensor_puntuacion_da");
        const uuidInput = html.querySelector("#target_actor_uuid_da");
        const update = () => {
          const opt = actorSel.options[actorSel.selectedIndex];
          if (!opt?.value) return;
          if (puntuacionInput) puntuacionInput.value = opt.dataset.puntuacion ?? "0";
          if (uuidInput) uuidInput.value = opt.value;
        };
        actorSel.addEventListener("change", update);
        if (actorSel.options.length > 1) { actorSel.selectedIndex = 1; update(); }
      });
    }

    const resultado = await TQRoll.dialogoTirada(arma.name, puntuacion, {
      actor: this,
      targetActor,
      modo: modos,
      esCombate: true,
      habClave,
      modDesglose: modDesglose.length ? modDesglose : null,
      bonificadorDefecto: this._sumModsMagicosHabilidad(habClave, arma.id),
      danho,
      rivalDatosDA,
      actoresMapDA: actoresMap,
      esProyectil
    });

    if (this.type === "pj" && resultado && resultado.exitos > 0) {
      const habilidad = this.system.habilidades?.[habClave];
      if (habilidad && !habilidad.exito) {
        await this.update({ [`system.habilidades.${habClave}.exito`]: true });
      }
    }

    return resultado;
  }

  async abrirDialogoEnfrentada(habNombreDisplay, habTotal, habClave = null) {
    const targetActor = game.user.targets.first()?.actor ?? null;

    const _getHabs = (actor) => {
      if (!actor) return [];
      if (actor.type === "pj") {
        return Object.entries(actor.system.habilidades ?? {})
          .filter(([, h]) => h && typeof h === "object")
          .map(([clave, h]) => ({
            nombre: game.i18n.localize(`TQ.Habilidades.${clave}`) || clave, total: h.total ?? 0
          }))
          .sort((a, b) => a.nombre.localeCompare(b.nombre));
      }
      return Object.entries(actor.system.habilidades ?? {})
        .map(([nombre, valor]) => ({ nombre, total: typeof valor === "number" ? valor : (valor.total ?? valor.nivel ?? 0) }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre));
    };

    const actoresEscena = [];
    const actoresMap = new Map();
    if (!targetActor) {
      for (const token of (canvas.scene?.tokens ?? [])) {
        const actor = token.actor;
        if (!actor || actor.uuid === this.uuid) continue;
        if (!actoresMap.has(actor.uuid)) {
          actoresMap.set(actor.uuid, actor);
          actoresEscena.push({ uuid: actor.uuid, name: actor.name });
        }
      }
    }

    const contenido = await foundry.applications.handlebars.renderTemplate(
      "systems/tierras-quebradas/templates/dialogs/tirada-enfrentada.hbs", {
        habNombreA: habNombreDisplay, habTotalA: habTotal, tieneTarget: !!targetActor, nombreTarget: targetActor?.name ?? "", habsTarget: _getHabs(targetActor), actoresEscena
      }
    );

    if (!targetActor) {
      const hookId = Hooks.on("renderDialogV2", (_app, html) => {
        if (!html.querySelector?.(".tq-enfrentada-no-target")) return;
        Hooks.off("renderDialogV2", hookId);
        const actorSel = html.querySelector("[name=actorUuid]");
        const habSel = html.querySelector("[name=habOponente]");
        if (!actorSel || !habSel) return;
        actorSel.addEventListener("change", () => {
          const actor = actoresMap.get(actorSel.value);
          const habs = actor ? _getHabs(actor) : [];
          habSel.disabled = !habs.length;
          habSel.innerHTML = habs.length
            ? habs.map(h => `<option value="${h.total}|${h.nombre}">${h.nombre} (${h.total})</option>`).join("")
            : `<option value="">${game.i18n.localize("TQ.Dialogo.EligeActorPrimero")}</option>`;
        });
      });
    }

    const config = await DialogV2.wait({
      window: { title: game.i18n.localize("TQ.Tirada.Enfrentada"), width: 380 }, content: contenido, rejectClose: false, buttons: [
        {
          action: "lanzar", label: game.i18n.localize("TQ.Botones.Lanzar"), default: true, callback: (_ev, button) => {
            const campos = button.form.elements;
            const habVal = campos.habOponente?.value;
            if (!habVal) return null;
            const sep = habVal.indexOf("|");
            return {
              habTotalB: parseInt(habVal.substring(0, sep)), habNombreB: habVal.substring(sep + 1), actorUuid: campos.actorUuid?.value ?? null, mod: parseInt(campos.modificador?.value) || 0
            };
          }
        }, { action: "cancelar", label: game.i18n.localize("TQ.Botones.Cancelar") }
      ]
    });

    if (!config || config === "cancelar") return;

    const oponenteActor = targetActor ?? actoresMap.get(config.actorUuid) ?? null;

    await TQRoll.tirarEnfrentada(
      this, habNombreDisplay, habTotal, oponenteActor, config.habNombreB, config.habTotalB, { habClave, mod: config.mod ?? 0 }
    );
  }
}
