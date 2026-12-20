const { DialogV2 } = foundry.applications.api;

const conEtiqueta = key => ({ key, get label() { return game.i18n.localize(`TQ.Hechiceria.${key}`); } });

export const VERBOS_MAGIA = ["aumentar", "conocer", "disminuir", "dirigir", "inhibir", "invocar", "modificar", "transformar"].map(conEtiqueta);

export const ESFERAS_MAGIA = ["agua", "aire", "caos", "cuerpo", "espiritu", "fuego", "ley", "mente", "planta", "tierra"].map(conEtiqueta);

const ETIQUETAS = new Set(["armasEspada", "armasAsta", "armasMangos", "armasPunhal", "escudo", "pelea", "arco", "ballesta", "honda", "lanzar", "canonDeMano", "idioma2", "idioma3"]);

const VERBOS = VERBOS_MAGIA.map(v => v.key);
const ESFERAS = ESFERAS_MAGIA.map(e => e.key);

export const esMagiaPorElegir = clave => /^(verbo|esfera)(Primari|Secundari|Terciari)[oa]$/.test(clave ?? "");

export const etiquetaEleccion = clave => ETIQUETAS.has(clave) ? game.i18n.localize(`TQ.Eleccion.${clave}`) : [...VERBOS_MAGIA, ...ESFERAS_MAGIA].find(x => x.key === clave)?.label ?? clave;

function opcionesDe(h) {
  if (!esMagiaPorElegir(h.clave)) return h.opciones ?? [];
  return h.clave.startsWith("verbo") ? VERBOS : ESFERAS;
}

function grupoDe(opciones) {
  if (VERBOS.includes(opciones[0])) return "verbos";
  return ESFERAS.includes(opciones[0]) ? "esferas" : "habilidades";
}

export function filasEleccion(habilidades, elecciones = {}) {
  const filas = (habilidades ?? [])
    .map((h, idx) => ({ idx, clave: h.clave, bonus: h.bonus, nombre: esMagiaPorElegir(h.clave) ? game.i18n.localize(`TQ.Elecciones.${h.clave}`) : (h.nombre ?? etiquetaEleccion(h.clave)), claves: opcionesDe(h), elegida: elecciones[idx] ?? "" }))
    .filter(f => f.claves.length);
  return filas.map(f => ({
    ...f, grupo: grupoDe(f.claves), opciones: f.claves.map(clave => ({
      clave, label: etiquetaEleccion(clave), selected: clave === f.elegida, disabled: clave !== f.elegida && filas.some(x => x.elegida === clave)
    }))
  }));
}

export function resolverElecciones(habilidades, elecciones) {
  return (habilidades ?? []).map((h, idx) => elecciones[idx] ? { ...h, clave: elecciones[idx], opciones: [...opcionesDe(h)] } : h);
}

export function textoFaltan(faltan) {
  if (!faltan) return game.i18n.localize("TQ.Elecciones.Completo");
  return game.i18n.format(faltan === 1 ? "TQ.Elecciones.FaltaUna" : "TQ.Elecciones.Faltan", { faltan });
}

function sincronizar(raiz) {
  const selects = [...raiz.querySelectorAll(".tq-eleccion")];
  const elegidas = selects.map(s => s.value).filter(v => v);
  for (const s of selects) {
    for (const o of s.options) o.disabled = !!o.value && o.value !== s.value && elegidas.includes(o.value);
  }
  const faltan = selects.length - elegidas.length;
  const estado = raiz.querySelector(".cc-eleccion-estado");
  estado.textContent = textoFaltan(faltan);
  estado.classList.toggle("completo", !faltan);
  raiz.querySelector('button[data-action="confirmar"]').disabled = faltan > 0;
}

export async function elegirNiveles(profesion) {
  const habilidades = profesion.system.habilidades ?? [];
  const filas = filasEleccion(habilidades);
  if (!filas.length) return habilidades;

  const orden = ["habilidades", "verbos", "esferas"].flatMap(g => filas.filter(f => f.grupo === g));
  const conMagia = filas.some(f => f.grupo !== "habilidades");
  const vacia = `<option value="">${game.i18n.localize("TQ.Elecciones.Elige")}</option>`;
  const contenido = orden.map(f => `
    <div class="cc-eleccion-fila">
      <span class="cc-eleccion-nombre">${f.nombre} <span class="cc-eleccion-bonus">+${f.bonus}</span></span>
      <select class="cc-arma-select tq-eleccion" name="eleccion-${f.idx}" data-idx="${f.idx}">${vacia}${f.opciones.map(o => `<option value="${o.clave}">${o.label}</option>`).join("")}</select>
    </div>`).join("");

  const elecciones = await DialogV2.wait({
    window: { title: `${game.i18n.localize(conMagia ? "TQ.CC.VerbosEsferas" : "TQ.CC.EligeTusArmas")} — ${profesion.name}` },
    position: { width: 420 },
    content: `<div class="cc-section cc-elecciones-armas"><p class="cc-hint">${game.i18n.localize(conMagia ? "TQ.Elecciones.AyudaMagia" : "TQ.Elecciones.AyudaArmas")}</p>${contenido}<p class="cc-eleccion-estado"></p></div>`,
    rejectClose: false,
    render: (_event, dialogo) => {
      dialogo.element.addEventListener("change", () => sincronizar(dialogo.element));
      sincronizar(dialogo.element);
    },
    buttons: [
      { action: "confirmar", label: game.i18n.localize("TQ.Botones.Confirmar"), default: true, callback: (_event, _boton, dialogo) => Object.fromEntries([...dialogo.element.querySelectorAll(".tq-eleccion")].map(s => [s.dataset.idx, s.value])) },
      { action: "cancelar", label: game.i18n.localize("TQ.Botones.Cancelar") }
    ]
  });
  if (!elecciones || elecciones === "cancelar") return null;
  return resolverElecciones(habilidades, elecciones);
}
