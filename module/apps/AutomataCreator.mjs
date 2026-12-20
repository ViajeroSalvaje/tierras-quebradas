import { difToVM } from "./ArtefactoCreator.mjs";
import { TQRoll } from "../rolls/TQRoll.mjs";
import { norm } from "../helpers/importerComun.mjs";

const { HandlebarsApplicationMixin, ApplicationV2 } = foundry.applications.api;

const TIPOS_MOV = ["Andar", "Correr", "Nadar", "Trepar", "Volar", "Escalar"];
const VELOCIDADES = ["lento", "normal", "rapido"];
const BASES = ["agilidad", "comunicacion", "cultura", "hechiceria", "percepcion", "tecnica", "vigor"];
const MAX_DEBILIDADES = 2;

export class AutomataCreator extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ["tierras-quebradas", "tq-creator"],
    position: { width: 560, height: 580 },
    window: { title: "TQ.Automata.CreadorTitulo", resizable: true },
    form: { submitOnChange: false, closeOnSubmit: false }
  };

  static PARTS = {
    form: { template: "systems/tierras-quebradas/templates/apps/automata-creator.hbs", scrollable: [".tq-creator-body"] }
  };

  _paso = 1;

  _estado = {
    nombre: "", teaurgoId: null, teaurgoNombre: "", teaurgoNombreManual: "", teaurgoMente: 0, teaurgoMenteManual: 0, teaurgoAcademiaManual: 0, teaurgoArtesaniaManual: 0,
    planoAjeno: false, resultadoAcademia: 0, resultadoArtesania: 0,
    vmDisponible: 0, poolHabilidades: 0,
    caracteristicaPrincipal: "cuerpo", cuerpo: 0, mente: 0, tamano: 0,
    habilidades: [],
    movimientos: [{ tipo: "Andar", velocidad: "lento" }],
    mejoras: { cuerpo: 0, mente: 0, tamano: 0, atractivo: 0, armadura: 0 },
    boostsHab: {},
    poderes: [],
    debilidades: [],
    espiritu: 0,
    tirado: {}
  };

  static open() { return new AutomataCreator().render(true); }

  async _prepareContext() {
    const estado = this._estado;
    const actores = game.actors
      .filter(a => ["pj", "pnj"].includes(a.type))
      .map(a => ({ id: a.id, name: a.name, mente: a.system.caracteristicas?.mente?.valor ?? 0 }))
      .sort((a, b) => a.name.localeCompare(b.name, "es"));

    const vmDebilidades = estado.debilidades.length;
    const vmEfectivo = estado.vmDisponible + vmDebilidades;
    const vmGastado = this._vmTotal();
    const vmRestante = vmEfectivo - vmGastado;
    const poolGastado = estado.habilidades.reduce((acc, h) => acc + (h.nivel || 0), 0);
    const armaduraBase = Math.floor((estado.cuerpo || 0) / 2);

    const pasos = [
      { num: 1 }, { num: 2 }, { num: 3 }, { num: 4 }, { num: 5 }, { num: 6 }, { num: 7 }
    ].map(p => ({ ...p, label: game.i18n.localize(`TQ.Automata.Paso.${p.num}`), activo: p.num === this._paso, completado: p.num < this._paso }));

    const vmLibre = vmEfectivo - this._vmMovimiento() - this._vmMejoras() - this._vmPoderes();

    return {
      paso: this._paso, paso1: this._paso === 1, paso2: this._paso === 2,
      paso3: this._paso === 3, paso4: this._paso === 4, paso5: this._paso === 5, paso6: this._paso === 6, paso7: this._paso === 7,
      difFabricacion: this._difFabricacion(), academiaAprobada: this._academiaAprobada(),
      tieneTeaurgo: !!(estado.teaurgoId || (estado.teaurgoNombreManual && estado.teaurgoMenteManual > 0)),
      pasos, estado, actores, vmDebilidades, vmEfectivo, vmGastado, vmRestante, armaduraBase,
      poolGastado, poolRestante: estado.poolHabilidades - poolGastado,
      tiposMov: TIPOS_MOV, velocidades: VELOCIDADES,
      vmMov: this._vmMovimiento(), vmMejoras: this._vmMejoras(),
      vmBoosts: this._vmBoosts(), vmPoderes: this._vmPoderes(),
      puntosBoostDisponibles: vmLibre - this._vmBoosts(),
      cuerpoFinal: (estado.cuerpo || 0) + (estado.mejoras.cuerpo || 0),
      menteFinal: (estado.mente || 0) + (estado.mejoras.mente || 0),
      tamanoFinal: (estado.tamano || 0) + (estado.mejoras.tamano || 0),
      armaduraFinal: Math.floor(((estado.cuerpo || 0) + (estado.mejoras.cuerpo || 0)) / 2) + (estado.mejoras.armadura || 0),
      coste: estado.vmDisponible * 1000,
      movimientoStr: estado.movimientos.map(m => `${m.tipo}, ${m.velocidad}`).join(". ") + (estado.movimientos.length ? "." : ""),
      habilidadesResumen: estado.habilidades.map(h => ({ nombre: h.nombre, nivel: (h.nivel || 0) + (estado.boostsHab[h.nombre] || 0) }))
    };
  }

  _vmMovimiento() {
    let vm = 0;
    for (const [i, m] of this._estado.movimientos.entries()) {
      if (i > 0) vm += 1;
      if (m.velocidad === "normal") vm += 1;
      if (m.velocidad === "rapido") vm += 2;
    }
    return vm;
  }

  _vmMejoras() { return Object.values(this._estado.mejoras).reduce((acc, v) => acc + (v || 0), 0); }
  _vmBoosts() { return Object.values(this._estado.boostsHab).reduce((acc, v) => acc + Math.ceil((v || 0) / 3), 0); }
  _vmPoderes() { return this._estado.poderes.reduce((acc, p) => acc + (p.vm || 0), 0); }
  _vmTotal() { return this._vmMovimiento() + this._vmMejoras() + this._vmBoosts() + this._vmPoderes(); }

  async _tirar(campo, formula) {
    if (this._estado.tirado[campo]) return;
    const roll = await new Roll(formula).evaluate();
    await roll.toMessage({ flavor: game.i18n.format("TQ.Automata.TiradaStat", { stat: game.i18n.localize(`TQ.Caracteristicas.${campo}`), nombre: this._estado.nombre }), ...TQRoll._rollModeData() });
    this._estado[campo] = roll.total;
    this._estado.tirado[campo] = true;
    this.render();
  }

  async _baseDe(nombre) {
    const pack = game.packs.get("tierras-quebradas.habilidades");
    const doc = (pack ? await pack.getDocuments() : []).find(d => norm(d.name) === norm(nombre));
    if (doc) return { base: doc.system.base, estorbo: doc.system.estorbo ?? 0 };
    const { DialogV2 } = foundry.applications.api;
    const opciones = BASES.map(b => `<option value="${b}">${game.i18n.localize(`TQ.Bases.${b}`)}</option>`).join("");
    const base = await DialogV2.prompt({
      window: { title: nombre },
      content: `<p>${game.i18n.format("TQ.Automata.ElegirBase", { nombre })}</p><select name="base">${opciones}</select>`,
      ok: { label: game.i18n.localize("TQ.Botones.Anadir"), callback: (_ev, btn) => btn.form.elements.base.value }
    }).catch(() => null);
    return base ? { base, estorbo: 0 } : null;
  }

  _difFabricacion() { return this._estado.vmDisponible * 2; }
  _academiaAprobada() { const e = this._estado; return e.planoAjeno || (e.resultadoAcademia > 0 && e.resultadoAcademia >= this._difFabricacion()); }

  _guardarPaso5(el) {
    this._estado.planoAjeno = el.querySelector("[name=planoAjeno]")?.checked ?? this._estado.planoAjeno;
    this._estado.resultadoAcademia = parseInt(el.querySelector("[name=resultadoAcademia]")?.value) || 0;
    const artesania = el.querySelector("[name=resultadoArtesania]");
    if (artesania && !artesania.disabled) this._estado.resultadoArtesania = parseInt(artesania.value) || 0;
  }

  _guardarPaso1(el) {
    this._estado.nombre = el.querySelector("[name=nombre]")?.value?.trim() ?? this._estado.nombre;
    this._estado.teaurgoNombreManual = el.querySelector("[name=teaurgoNombreManual]")?.value?.trim() ?? "";
    this._estado.teaurgoMenteManual = parseInt(el.querySelector("[name=teaurgoMenteManual]")?.value) || 0;
    this._estado.teaurgoAcademiaManual = parseInt(el.querySelector("[name=teaurgoAcademiaManual]")?.value) || 0;
    this._estado.teaurgoArtesaniaManual = parseInt(el.querySelector("[name=teaurgoArtesaniaManual]")?.value) || 0;
    const sel = el.querySelector("[name=teaurgoId]");
    if (sel?.value) {
      this._estado.teaurgoId = sel.value;
      const actor = game.actors.get(sel.value);
      this._estado.teaurgoNombre = actor?.name ?? "";
      this._estado.teaurgoMente = actor?.system.caracteristicas?.mente?.valor ?? 0;
      this._estado.vmDisponible = this._estado.teaurgoMente;
      this._estado.poolHabilidades = this._estado.teaurgoMente * 3;
    } else if (this._estado.teaurgoMenteManual > 0) {
      this._estado.teaurgoId = null;
      this._estado.vmDisponible = this._estado.teaurgoMenteManual;
      this._estado.poolHabilidades = this._estado.teaurgoMenteManual * 3;
    }
  }

  _guardarPaso4(el) {
    for (const key of ["cuerpo", "mente", "tamano", "atractivo", "armadura"]) {
      const input = el.querySelector(`[name="mejora-${key}"]`);
      if (input) this._estado.mejoras[key] = Math.max(0, parseInt(input.value) || 0);
    }
    for (const h of this._estado.habilidades) {
      const input = el.querySelector(`[name="boost-${h.nombre}"]`);
      if (input) this._estado.boostsHab[h.nombre] = Math.max(0, parseInt(input.value) || 0);
    }
    for (const [i, m] of this._estado.movimientos.entries()) {
      const tipoSel = el.querySelector(`[name="mov-tipo-${i}"]`);
      const velSel = el.querySelector(`[name="mov-vel-${i}"]`);
      if (tipoSel) m.tipo = tipoSel.value;
      if (velSel) m.velocidad = velSel.value;
    }
  }

  _guardarPasoActual(el) {
    if (this._paso === 1) this._guardarPaso1(el);
    if (this._paso === 4) this._guardarPaso4(el);
    if (this._paso === 5) this._guardarPaso5(el);
  }

  _validarPasoActual(el) {
    if (this._paso === 1) {
      this._guardarPaso1(el);
      if (!this._estado.nombre) { ui.notifications.warn(game.i18n.localize("TQ.Automata.FaltaNombre")); return false; }
      if (!this._estado.teaurgoId) {
        if (!this._estado.teaurgoNombreManual) { ui.notifications.warn(game.i18n.localize("TQ.Automata.FaltaTeurgo")); return false; }
        if (!this._estado.teaurgoMenteManual) { ui.notifications.warn(game.i18n.localize("TQ.Automata.FaltaMente")); return false; }
      }
    }
    if (this._paso === 2) {
      if (!this._estado.cuerpo || !this._estado.mente) { ui.notifications.warn(game.i18n.localize("TQ.Automata.FaltanCaracteristicas")); return false; }
    }
    if (this._paso === 3) {
      const gastado = this._estado.habilidades.reduce((acc, h) => acc + (h.nivel || 0), 0);
      if (gastado > this._estado.poolHabilidades) { ui.notifications.warn(game.i18n.localize("TQ.Automata.PoolExcedido")); return false; }
    }
    if (this._paso === 4) {
      this._guardarPaso4(el);
      const vmEfectivo = this._estado.vmDisponible + this._estado.debilidades.length;
      if (this._vmTotal() > vmEfectivo) { ui.notifications.warn(game.i18n.localize("TQ.Automata.VMExcedido")); return false; }
    }
    if (this._paso === 5) {
      this._guardarPaso5(el);
      const e = this._estado, dif = this._difFabricacion();
      if (!this._academiaAprobada()) { ui.notifications.warn(game.i18n.localize("TQ.ArtefactoCreador.FaltaAcademia")); return false; }
      if (!(e.resultadoArtesania > 0 && e.resultadoArtesania >= dif)) { ui.notifications.warn(game.i18n.localize("TQ.ArtefactoCreador.FaltaArtesania")); return false; }
    }
    return true;
  }

  _actualizarPoolDisplay(el) {
    const gastado = this._estado.habilidades.reduce((acc, h) => acc + (h.nivel || 0), 0);
    const restante = this._estado.poolHabilidades - gastado;
    const span = el.querySelector(".pool-restante");
    if (span) { span.textContent = restante; span.classList.toggle("tq-rojo", restante < 0); }
  }

  _actualizarVMDisplay() {
    const el = this.element;
    const gastado = this._vmTotal();
    const vmEfectivo = this._estado.vmDisponible + this._estado.debilidades.length;
    const restante = vmEfectivo - gastado;
    const spanG = el?.querySelector(".vm-gastado");
    if (spanG) spanG.textContent = gastado;
    const spanR = el?.querySelector(".vm-restante");
    if (spanR) { spanR.textContent = restante; spanR.classList.toggle("tq-rojo", restante < 0); }
  }

  _actualizarBoostDisplay(el) {
    const estado = this._estado;
    const vmEfectivo = estado.vmDisponible + estado.debilidades.length;
    const disponibles = vmEfectivo - this._vmMovimiento() - this._vmMejoras() - this._vmPoderes() - this._vmBoosts();
    const span = el.querySelector(".boost-pts-restante");
    if (span) { span.textContent = disponibles; span.classList.toggle("tq-rojo", disponibles < 0); }
  }

  _vmDisplay(vm) {
    const span = document.createElement("span");
    span.className = "vm-display tq-valor-grande";
    span.textContent = vm;
    return span;
  }

  _poolDisplay(pool) {
    const span = document.createElement("span");
    span.className = "pool-display tq-valor-grande";
    span.textContent = pool;
    return span;
  }

  _onRender(context, options) {
    super._onRender(context, options);
    const el = this.element;

    el.querySelector(".creator-prev")?.addEventListener("click", () => {
      this._guardarPasoActual(el);
      this._paso--;
      this.render();
    });

    el.querySelector(".creator-next")?.addEventListener("click", () => {
      if (!this._validarPasoActual(el)) return;
      this._guardarPasoActual(el);
      this._paso++;
      this.render();
    });

    el.querySelector(".creator-crear")?.addEventListener("click", () => this._crearAutomata());

    if (this._paso === 1) {
      el.querySelector("[name=teaurgoId]")?.addEventListener("change", ev => {
        const actor = game.actors.get(ev.target.value);
        if (!actor) return;
        this._estado.teaurgoId = actor.id;
        this._estado.teaurgoNombre = actor.name;
        this._estado.teaurgoMente = actor.system.caracteristicas?.mente?.valor ?? 0;
        this._estado.vmDisponible = this._estado.teaurgoMente;
        this._estado.poolHabilidades = this._estado.teaurgoMente * 3;
        el.querySelector(".vm-display")?.replaceWith(this._vmDisplay(this._estado.vmDisponible));
        el.querySelector(".pool-display")?.replaceWith(this._poolDisplay(this._estado.poolHabilidades));
      });

      el.querySelector("[name=teaurgoMenteManual]")?.addEventListener("input", ev => {
        if (this._estado.teaurgoId) return;
        const mente = parseInt(ev.target.value) || 0;
        this._estado.teaurgoMenteManual = mente;
        const wasZero = this._estado.vmDisponible === 0;
        this._estado.vmDisponible = mente;
        this._estado.poolHabilidades = mente * 3;
        if (wasZero && mente > 0) {
          this._guardarPaso1(el);
          this.render();
        } else {
          const vmDisplay = el.querySelector(".vm-display");
          const poolDisplay = el.querySelector(".pool-display");
          if (vmDisplay) vmDisplay.textContent = mente;
          if (poolDisplay) poolDisplay.textContent = mente * 3;
        }
      });
    }

    if (this._paso === 2) {
      el.querySelectorAll(".tq-radio-btn").forEach(span => {
        span.addEventListener("click", () => {
          if (this._estado.tirado.cuerpo || this._estado.tirado.mente) return;
          this._estado.caracteristicaPrincipal = span.dataset.principal;
          this.render();
        });
      });

      const principal = c => this._estado.caracteristicaPrincipal === c ? "1d10+2" : "1d6+2";
      el.querySelector(".tirar-cuerpo")?.addEventListener("click", () => this._tirar("cuerpo", principal("cuerpo")));
      el.querySelector(".tirar-mente")?.addEventListener("click", () => this._tirar("mente", principal("mente")));
      el.querySelector(".tirar-tamano")?.addEventListener("click", () => this._tirar("tamano", "1d6-1d6"));
    }

    if (this._paso === 3) {
      el.querySelector(".hab-anadir")?.addEventListener("click", async () => {
        const { DialogV2 } = foundry.applications.api;
        const nombre = await DialogV2.prompt({
          window: { title: game.i18n.localize("TQ.Tooltips.AnadirHabilidad") },
          content: `<input type="text" name="nombre" placeholder="${game.i18n.localize("TQ.Placeholders.NombreHabilidad")}" autofocus />`,
          ok: { label: game.i18n.localize("TQ.Botones.Anadir"), callback: (_ev, btn) => btn.form.elements.nombre.value.trim() }
        }).catch(() => null);
        if (!nombre) return;
        if (this._estado.habilidades.some(h => h.nombre === nombre)) return;
        const base = await this._baseDe(nombre);
        if (!base) return;
        this._estado.habilidades.push({ nombre, nivel: 0, ...base });
        this.render();
      });

      el.querySelectorAll(".hab-nivel").forEach(input => {
        input.addEventListener("change", ev => {
          const nombre = ev.currentTarget.dataset.nombre;
          const h = this._estado.habilidades.find(h => h.nombre === nombre);
          if (h) h.nivel = Math.max(0, parseInt(ev.currentTarget.value) || 0);
          this._actualizarPoolDisplay(el);
        });
      });

      el.querySelectorAll(".hab-borrar").forEach(a => {
        a.addEventListener("click", ev => {
          const nombre = ev.currentTarget.dataset.nombre;
          this._estado.habilidades = this._estado.habilidades.filter(h => h.nombre !== nombre);
          this.render();
        });
      });

      const habDropzone = el.querySelector(".hab-dropzone");
      if (habDropzone) {
        habDropzone.addEventListener("dragover", ev => { ev.preventDefault(); habDropzone.classList.add("drag-over"); });
        habDropzone.addEventListener("dragleave", () => habDropzone.classList.remove("drag-over"));
        habDropzone.addEventListener("drop", async ev => {
          ev.preventDefault();
          habDropzone.classList.remove("drag-over");
          let data;
          try { data = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
          const item = await fromUuid(data.uuid);
          if (!item || item.type !== "habilidad") { ui.notifications.warn(game.i18n.localize("TQ.Automata.SoloHabilidades")); return; }
          if (this._estado.habilidades.some(h => h.nombre === item.name)) return;
          this._estado.habilidades.push({ nombre: item.name, nivel: 0, base: item.system.base, estorbo: item.system.estorbo ?? 0 });
          this.render();
        });
      }
    }

    if (this._paso === 4) {
      this._actualizarVMDisplay();

      el.querySelector(".mov-anadir")?.addEventListener("click", () => {
        this._guardarPaso4(el);
        this._estado.movimientos.push({ tipo: "Andar", velocidad: "lento" });
        this._actualizarVMDisplay();
        this.render();
      });
      el.querySelectorAll(".mov-borrar").forEach(a => {
        a.addEventListener("click", ev => {
          const idx = parseInt(ev.currentTarget.dataset.idx);
          if (idx === 0) return;
          this._guardarPaso4(el);
          this._estado.movimientos.splice(idx, 1);
          this._actualizarVMDisplay();
          this.render();
        });
      });

      el.querySelectorAll("[name^='mejora-'],[name^='boost-']").forEach(input => {
        input.addEventListener("change", () => {
          this._guardarPaso4(el);
          this._actualizarVMDisplay();
          this._actualizarBoostDisplay(el);
        });
      });
      el.querySelectorAll("[name^='mov-']").forEach(sel => {
        sel.addEventListener("change", () => {
          this._guardarPaso4(el);
          this._actualizarVMDisplay();
        });
      });

      const dropZone = el.querySelector(".poderes-dropzone");
      if (dropZone) {
        dropZone.addEventListener("dragover", ev => { ev.preventDefault(); dropZone.classList.add("drag-over"); });
        dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));
        dropZone.addEventListener("drop", async ev => {
          ev.preventDefault();
          dropZone.classList.remove("drag-over");
          let data;
          try { data = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
          if (data.type !== "Item") return;
          const item = await fromUuid(data.uuid);
          const esHechizo = item?.type === "hechizo";
          if (!item || (!esHechizo && (item.type !== "caracteristicaBestiario" || item.system.tipo !== "rasgo"))) {
            ui.notifications.warn(game.i18n.localize("TQ.Automata.SoloRasgos"));
            return;
          }
          if (this._estado.poderes.some(p => p.uuid === data.uuid)) return;
          const vm = esHechizo ? difToVM(item.system.dificultad ?? 15) : (item.system.vm || 1);
          const vmRestante = this._estado.vmDisponible + this._estado.debilidades.length - this._vmTotal();
          if (vm > vmRestante) { ui.notifications.warn(game.i18n.format("TQ.Automata.VMInsuficiente", { vm, restante: vmRestante })); return; }
          this._guardarPaso4(el);
          this._estado.poderes.push({ nombre: item.name, vm, uuid: data.uuid });
          this._actualizarVMDisplay();
          this.render();
        });
      }

      const capturarItemTemporal = async (datos, onCapturar) => {
        const item = await Item.create(datos);
        if (!item) return;
        const sheet = item.sheet;
        if (!sheet) return;
        let capturado = false;
        const closeOriginal = sheet.close.bind(sheet);
        sheet.close = async (...args) => {
          const r = await closeOriginal(...args);
          if (!capturado) {
            capturado = true;
            const live = game.items.get(item.id);
            if (live) { onCapturar(live); await live.delete(); }
          }
          return r;
        };
        await sheet.render(true);
      };

      el.querySelector(".poder-anadir")?.addEventListener("click", () => {
        capturarItemTemporal({ name: game.i18n.localize("TQ.Nuevo.rasgo"), type: "caracteristicaBestiario", system: { tipo: "rasgo", vm: 1 } }, (live) => {
          const vm = live.system.vm || 0;
          const vmRestante = this._estado.vmDisponible + this._estado.debilidades.length - this._vmTotal();
          if (vm > vmRestante) { ui.notifications.warn(game.i18n.format("TQ.Automata.VMInsuficiente", { vm, restante: vmRestante })); return; }
          this._guardarPaso4(el);
          this._estado.poderes.push({ nombre: live.name, vm, uuid: null, _itemData: live.toObject() });
          this._actualizarVMDisplay();
          this.render();
        });
      });

      el.querySelectorAll(".poder-borrar").forEach(a => {
        a.addEventListener("click", ev => {
          this._guardarPaso4(el);
          this._estado.poderes.splice(parseInt(ev.currentTarget.dataset.idx), 1);
          this._actualizarVMDisplay();
          this.render();
        });
      });

      el.querySelector(".debilidad-anadir")?.addEventListener("click", () => {
        if (this._estado.debilidades.length >= MAX_DEBILIDADES) { ui.notifications.warn(game.i18n.localize("TQ.DemonioAsistente.MaxDebilidades")); return; }
        capturarItemTemporal({ name: game.i18n.localize("TQ.Nuevo.debilidad"), type: "caracteristicaBestiario", system: { tipo: "debilidad" } }, (live) => {
          if (this._estado.debilidades.length >= MAX_DEBILIDADES) { ui.notifications.warn(game.i18n.localize("TQ.DemonioAsistente.MaxDebilidades")); return; }
          if (this._estado.debilidades.some(d => d.nombre === live.name)) return;
          this._guardarPaso4(el);
          this._estado.debilidades.push({ nombre: live.name, uuid: null, _itemData: live.toObject() });
          this.render();
        });
      });

      el.querySelectorAll(".debilidad-borrar").forEach(a => {
        a.addEventListener("click", ev => {
          this._guardarPaso4(el);
          this._estado.debilidades.splice(parseInt(ev.currentTarget.dataset.idx), 1);
          this.render();
        });
      });

      const debDropzone = el.querySelector(".debilidades-dropzone");
      if (debDropzone) {
        debDropzone.addEventListener("dragover", ev => { ev.preventDefault(); debDropzone.classList.add("drag-over"); });
        debDropzone.addEventListener("dragleave", () => debDropzone.classList.remove("drag-over"));
        debDropzone.addEventListener("drop", async ev => {
          ev.preventDefault();
          debDropzone.classList.remove("drag-over");
          let data;
          try { data = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
          if (data.type !== "Item") return;
          const item = await fromUuid(data.uuid);
          if (!item || item.type !== "caracteristicaBestiario" || item.system.tipo !== "debilidad") {
            ui.notifications.warn(game.i18n.localize("TQ.Automata.SoloDebilidades"));
            return;
          }
          if (this._estado.debilidades.length >= MAX_DEBILIDADES) { ui.notifications.warn(game.i18n.localize("TQ.DemonioAsistente.MaxDebilidades")); return; }
          if (this._estado.debilidades.some(d => d.nombre === item.name)) return;
          this._guardarPaso4(el);
          this._estado.debilidades.push({ nombre: item.name, uuid: data.uuid });
          this.render();
        });
      }

      el.querySelector(".debilidad-aleatoria")?.addEventListener("click", async () => {
        const hueco = MAX_DEBILIDADES - this._estado.debilidades.length;
        if (hueco <= 0) { ui.notifications.warn(game.i18n.localize("TQ.DemonioAsistente.MaxDebilidades")); return; }
        const n = Math.min(hueco, Math.max(1, parseInt(el.querySelector(".debilidad-aleatoria-num")?.value) || 1));
        const tablaPack = game.packs.get("tierras-quebradas.tablas-sucesos");
        let tabla = null;
        if (tablaPack) {
          const docs = await tablaPack.getDocuments();
          tabla = docs.find(t => t.name === "Debilidades de Bestiario");
        }
        if (!tabla) tabla = game.tables.getName("Debilidades de Bestiario");
        if (!tabla) { ui.notifications.warn(game.i18n.localize("TQ.Automata.SinTablaDebilidades")); return; }

        const packBestiario = game.packs.get("tierras-quebradas.rasgos-bestiario");
        let debCache = null;
        const getDebCache = async () => {
          if (debCache) return debCache;
          debCache = new Map();
          const docs = packBestiario ? await packBestiario.getDocuments() : [];
          for (const d of docs) debCache.set(d.name, d);
          return debCache;
        };
        const resolver = async (result) => {
          if (result.documentCollection) {
            const pack = game.packs.get(result.documentCollection);
            const item = pack ? await pack.getDocument(result.documentId).catch(() => null) : null;
            if (item) return item;
          }
          const texto = result.text?.trim();
          if (!texto) return null;
          const cache = await getDebCache();
          return cache.get(texto) ?? cache.get(texto.split(":")[0].trim()) ?? null;
        };

        const yaPresentes = new Set(this._estado.debilidades.map(d => d.nombre));
        for (let i = 0; i < n; i++) {
          const draw = await tabla.draw({ displayChat: false });
          for (const result of draw.results) {
            if (this._estado.debilidades.length >= MAX_DEBILIDADES) break;
            const item = await resolver(result);
            const nombre = item?.name ?? result.text?.split(":")[0].trim();
            if (!nombre || yaPresentes.has(nombre)) continue;
            yaPresentes.add(nombre);
            this._estado.debilidades.push({ nombre, uuid: item?.uuid ?? null });
          }
        }
        this._guardarPaso4(el);
        this.render();
      });
    }

    if (this._paso === 5) {
      const refrescar = () => { this._guardarPaso5(el); this.render(); };
      el.querySelector("[name=planoAjeno]")?.addEventListener("change", refrescar);
      el.querySelector("[name=resultadoAcademia]")?.addEventListener("change", refrescar);
      const tirar = async clave => {
        this._guardarPaso5(el);
        const actor = game.actors.get(this._estado.teaurgoId) ?? null;
        const habs = actor?.system.habilidades ?? {};
        const hab = habs[clave] ?? habs[game.i18n.localize(`TQ.Habilidades.${clave}`)];
        const manual = clave === "academia" ? this._estado.teaurgoAcademiaManual : this._estado.teaurgoArtesaniaManual;
        const puntuacion = actor ? (typeof hab === "number" ? hab : (hab?.total ?? 0)) : (manual || 0);
        const r = await TQRoll.dialogoTirada(game.i18n.localize(`TQ.Habilidades.${clave}`), puntuacion, { dificultadForzada: this._difFabricacion(), actor, habClave: clave });
        if (!r) return;
        this._estado[clave === "academia" ? "resultadoAcademia" : "resultadoArtesania"] = r.total;
        this.render();
      };
      el.querySelector(".tirar-academia")?.addEventListener("click", () => tirar("academia"));
      el.querySelector(".tirar-artesania")?.addEventListener("click", () => tirar("artesania"));
    }

    if (this._paso === 6) {
      el.querySelector(".tirar-espiritu")?.addEventListener("click", () => this._tirar("espiritu", "1d6+2"));
    }
  }

  async _crearAutomata() {
    this._guardarPaso4(this.element);
    const estado = this._estado;
    const habilidadesObj = {};
    for (const h of estado.habilidades) {
      const boost = estado.boostsHab[h.nombre] ?? 0;
      habilidadesObj[h.nombre] = { base: h.base, nivel: (h.nivel || 0) + boost, estorbo: h.estorbo ?? 0 };
    }

    const cuerpoFinal = (estado.cuerpo || 0) + (estado.mejoras.cuerpo || 0);
    const menteFinal = (estado.mente || 0) + (estado.mejoras.mente || 0);
    const tamanoFinal = (estado.tamano || 0) + (estado.mejoras.tamano || 0);
    const armaduraFinal = Math.floor(cuerpoFinal / 2) + (estado.mejoras.armadura || 0);
    const movStr = estado.movimientos.map(m => `${m.tipo}, ${m.velocidad}`).join(". ") + ".";

    const actor = await Actor.create({
      name: estado.nombre || game.i18n.localize("TQ.Automata.NuevoNombre"),
      type: "automata",
      system: {
        caracteristicas: {
          cuerpo: { valor: cuerpoFinal },
          mente: { valor: menteFinal },
          espiritu: { valor: estado.espiritu },
          atractivo: { valor: estado.mejoras.atractivo || 0 },
          tamano: { valor: tamanoFinal }
        },
        habilidades: habilidadesObj,
        valorMagico: estado.vmDisponible,
        coste: estado.vmDisponible * 1000,
        creador: estado.teaurgoNombre || estado.teaurgoNombreManual || "",
        proteccion: { valor: armaduraFinal, tipo: "dura" },
        alImpacto: 0,
        movimiento: movStr,
        notas: ""
      }
    });

    if (!actor) return;

    const itemsToCreate = [{
      name: game.i18n.localize("TQ.Automata.CuerpoArmadura"),
      type: "armadura",
      system: { proteccion: armaduraFinal, tipo: "dura", zona: "cuerpo", equipped: true }
    }];

    for (const p of estado.poderes) {
      if (p.uuid) {
        const src = await fromUuid(p.uuid);
        if (src) { itemsToCreate.push(src.toObject()); continue; }
      }
      if (p._itemData) {
        const data = foundry.utils.deepClone(p._itemData);
        data.system.vm = p.vm || data.system.vm;
        itemsToCreate.push(data);
        continue;
      }
      itemsToCreate.push({ name: p.nombre, type: "caracteristicaBestiario", system: { tipo: "rasgo", vm: p.vm } });
    }

    for (const d of estado.debilidades) {
      if (d.uuid) {
        const src = await fromUuid(d.uuid);
        if (src) { itemsToCreate.push(src.toObject()); continue; }
      }
      if (d._itemData) {
        itemsToCreate.push(foundry.utils.deepClone(d._itemData));
        continue;
      }
      itemsToCreate.push({ name: d.nombre, type: "caracteristicaBestiario", system: { tipo: "debilidad" } });
    }

    await actor.createEmbeddedDocuments("Item", itemsToCreate);
    this.close();
    actor.sheet.render(true);
  }
}
