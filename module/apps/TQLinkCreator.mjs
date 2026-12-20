import { HABILIDADES_OPCIONES } from "../helpers/habilidades.mjs";

const { HandlebarsApplicationMixin, ApplicationV2 } = foundry.applications.api;
const opcion = (key, clave) => ({ key, get label() { return game.i18n.localize(clave); } });
const opciones = (grupo, claves) => claves.map(key => opcion(key, `${grupo}.${key}`));

export class TQLinkCreator extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "tq-link-creator",
    classes: ["tierras-quebradas", "tq-link-creator"],
    position: { width: 380, height: "auto" },
    window: { title: "TQ.LinkCreator.Titulo", resizable: false, minimizable: true }
  };

  static PARTS = {
    form: { template: "systems/tierras-quebradas/templates/apps/tq-link-creator.hbs" }
  };

  #tipo = "caracteristica";
  #valor = "cuerpo";
  #dificultad = 12;
  #modificador = 0;
  #rollMode = "publicroll";
  #jugadorId = "";

  static OPCIONES = {
    caracteristica: opciones("TQ.Caracteristicas", ["cuerpo", "mente", "espiritu", "atractivo", "tamano", "fuerza"]),
    base: opciones("TQ.Bases", ["agilidad", "comunicacion", "cultura", "percepcion", "tecnica", "vigor"]),
    habilidad: HABILIDADES_OPCIONES.map(h => ({ key: h.clave, label: h.label })),
    hechiceria: [opcion("hechiceria", "TQ.Bases.hechiceria"), opcion("fortuna", "TQ.Recursos.fortuna")],
    verbo: opciones("TQ.Hechiceria", ["aumentar", "conocer", "disminuir", "dirigir", "inhibir", "invocar", "modificar", "transformar"]),
    esfera: opciones("TQ.Hechiceria", ["agua", "aire", "fuego", "tierra", "cuerpo", "espiritu", "mente", "planta", "caos", "ley"])
  };

  async _prepareContext() {
    const jugadores = game.users.filter(u => !u.isGM && u.active).map(u => ({ key: u.id, label: u.name }));
    return {
      tipo: this.#tipo,
      valor: this.#valor,
      dificultad: this.#dificultad,
      modificador: this.#modificador,
      rollMode: this.#rollMode,
      jugadorId: this.#jugadorId,
      tipos: [
        ...["caracteristica", "base", "habilidad", "hechiceria", "verbo", "esfera"].map(key => ({ key, label: game.i18n.localize(`TQ.Enlace.Tipo.${key}`) }))
      ],
      opciones: TQLinkCreator.OPCIONES[this.#tipo] ?? [],
      rollModes: [
        ...["publicroll", "gmroll", "blindroll"].map(key => ({ key, label: game.i18n.localize(`TQ.Enlace.Modo.${key}`) }))
      ],
      jugadores
    };
  }

  _onRender(_context, _options) {
    const el = this.element;

    el.querySelector("[name='tipo']")?.addEventListener("change", ev => {
      this.#tipo = ev.target.value;
      const opciones = TQLinkCreator.OPCIONES[this.#tipo] ?? [];
      this.#valor = opciones[0]?.key ?? "";
      const valorSel = el.querySelector("[name='valor']");
      if (valorSel) {
        valorSel.innerHTML = opciones.map(o => `<option value="${o.key}">${o.label}</option>`).join("");
        valorSel.value = this.#valor;
      }
    });

    el.querySelector("[name='valor']")?.addEventListener("change", ev => { this.#valor = ev.target.value; });

    const slider = el.querySelector("[name='dificultad']");
    const difDisplay = el.querySelector(".tq-dif-display");
    slider?.addEventListener("input", ev => {
      this.#dificultad = parseInt(ev.target.value);
      if (difDisplay) difDisplay.textContent = ev.target.value;
    });

    el.querySelector("[name='modificador']")?.addEventListener("change", ev => { this.#modificador = parseInt(ev.target.value) || 0; });
    el.querySelector("[name='rollMode']")?.addEventListener("change", ev => { this.#rollMode = ev.target.value; });
    el.querySelector("[name='jugadorId']")?.addEventListener("change", ev => { this.#jugadorId = ev.target.value; });

    el.querySelector("[data-action='copiar-chat']")?.addEventListener("click", () => this._enviarChat(false));
    el.querySelector("[data-action='enviar-jugador']")?.addEventListener("click", () => this._enviarChat(true));
    el.querySelector("[data-action='copiar-portapapeles']")?.addEventListener("click", () => this._copiarPortapapeles());
  }

  _buildLink() {
    const tipo = this.#tipo;
    const valor = this.#valor;
    const dif = this.#dificultad;
    const mod = this.#modificador;
    const label = TQLinkCreator.OPCIONES[tipo]?.find(o => o.key === valor)?.label ?? valor;
    const modStr = mod !== 0 ? `, ${mod > 0 ? "+" : ""}${mod}` : "";
    return `<a class="tq-roll-link" data-tipo="${tipo}" data-valor="${valor}" data-dificultad="${dif}" data-modificador="${mod}" data-rollmode="${this.#rollMode}">${game.i18n.format("TQ.Enlace.Texto", { label, dif, mod: modStr })}</a>`;
  }

  async _enviarChat(aJugador) {
    if (aJugador && !this.#jugadorId) {
      ui.notifications.warn(game.i18n.localize("TQ.LinkCreator.EligeJugador"));
      return;
    }
    const enlace = this._buildLink();
    const whisper = aJugador && this.#jugadorId ? [this.#jugadorId] : [];
    await ChatMessage.create({
      content: `<div class="tq-link-mensaje"><p><strong>${game.i18n.localize("TQ.LinkCreator.ClickParaTirar")}</strong></p><p>${enlace}</p></div>`,
      whisper
    });
  }

  async _copiarPortapapeles() {
    const html = this._buildLink();
    await navigator.clipboard.write([new ClipboardItem({
      "text/html": new Blob([html], { type: "text/html" }),
      "text/plain": new Blob([html], { type: "text/plain" })
    })]);
    ui.notifications.info(game.i18n.localize("TQ.LinkCreator.Copiado"));
  }

  static resolveValue(actor, tipo, valor) {
    const sys = actor.system;
    switch (tipo) {
      case "caracteristica": {
        const puntuacion = valor === "fuerza"
          ? (sys.derivadas?.fuerza?.valor ?? 0)
          : (sys.caracteristicas?.[valor]?.valor ?? 0);
        return {
          puntuacion,
          etiqueta: TQLinkCreator.OPCIONES.caracteristica.find(o => o.key === valor)?.label ?? valor
        };
      }
      case "base":
        return {
          puntuacion: sys.bases?.[valor]?.valor ?? 0,
          etiqueta: TQLinkCreator.OPCIONES.base.find(o => o.key === valor)?.label ?? valor
        };
      case "habilidad": {
        const hab = sys.habilidades?.[valor];
        const baseVal = hab ? (sys.bases?.[hab.base]?.valor ?? 0) : 0;
        return {
          puntuacion: baseVal + (hab?.nivel ?? 0),
          etiqueta: TQLinkCreator.OPCIONES.habilidad.find(o => o.key === valor)?.label ?? valor
        };
      }
      case "hechiceria":
        if (valor === "fortuna") return {
          puntuacion: sys.fortuna?.actual ?? 0,
          etiqueta: game.i18n.localize("TQ.Recursos.fortuna")
        };
        return {
          puntuacion: sys.bases?.hechiceria?.valor ?? 0,
          etiqueta: game.i18n.localize("TQ.Bases.hechiceria")
        };
      case "verbo": {
        const baseHech = sys.bases?.hechiceria?.valor ?? 0;
        const nivel = sys.hechiceria?.verbos?.[valor] ?? 0;
        return {
          puntuacion: baseHech + nivel,
          etiqueta: TQLinkCreator.OPCIONES.verbo.find(o => o.key === valor)?.label ?? valor
        };
      }
      case "esfera": {
        const baseHech = sys.bases?.hechiceria?.valor ?? 0;
        const nivel = sys.hechiceria?.esferas?.[valor] ?? 0;
        return {
          puntuacion: baseHech + nivel,
          etiqueta: TQLinkCreator.OPCIONES.esfera.find(o => o.key === valor)?.label ?? valor
        };
      }
      default:
        return { puntuacion: 0, etiqueta: valor };
    }
  }
}
