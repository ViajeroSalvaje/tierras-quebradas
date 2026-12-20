import { enResolucion, declaracionDe, declarar } from "./TQCombat.mjs";

const aislar = el => { for (const t of ["click", "dblclick", "pointerdown", "focusin"]) el.addEventListener(t, ev => ev.stopPropagation()); };

function pintarEtapa(combate, html) {
  html.querySelector(".tq-etapa")?.remove();
  const ancla = html.querySelector(".encounter-controls");
  if (!ancla) return;
  const resolucion = enResolucion(combate);
  const caja = document.createElement("div");
  caja.className = `tq-etapa ${resolucion ? "resolucion" : "declaracion"}`;
  const nombre = document.createElement("span");
  nombre.className = "tq-etapa-nombre";
  nombre.textContent = game.i18n.localize(resolucion ? "TQ.Combate.Tracker.Resolucion" : "TQ.Combate.Tracker.Declaracion");
  caja.append(nombre);
  if (game.user.isGM) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "tq-etapa-boton";
    boton.textContent = game.i18n.localize(resolucion ? "TQ.Combate.Tracker.VolverDeclaracion" : "TQ.Combate.Tracker.PasarResolucion");
    boton.addEventListener("click", ev => { ev.stopPropagation(); combate.cambiarEtapa(); });
    caja.append(boton);
  }
  ancla.after(caja);
}

function sacarEstados(li) {
  const original = li.querySelector(".token-effects");
  const iconos = [...(original ?? li).querySelectorAll(original ? "img" : ".tq-estado img")].map(i => ({ img: i.getAttribute("src"), name: i.getAttribute("alt") ?? "" }));
  original?.remove();
  return iconos;
}

function pintarCombatiente(combatiente, li) {
  const estados = sacarEstados(li);
  li.querySelector(".tq-declaracion")?.remove();
  const { fase } = declaracionDe(combatiente);
  const puede = game.user.isGM || combatiente.isOwner;
  const caja = document.createElement("div");
  caja.className = "tq-declaracion";
  aislar(caja);

  const selector = document.createElement("select");
  selector.className = "tq-fase";
  selector.dataset.tooltipHtml = game.i18n.localize("TQ.Combate.Tracker.FaseAyuda");
  selector.dataset.tooltipClass = "tq-fase-tooltip";
  selector.setAttribute("aria-label", game.i18n.localize("TQ.Combate.Tracker.Fase"));
  for (const v of ["", "1", "2", "3", "4"]) {
    const op = document.createElement("option");
    op.value = v;
    op.textContent = v ? game.i18n.format("TQ.Combate.Tracker.FaseN", { n: v }) : game.i18n.localize("TQ.Combate.Tracker.SinFase");
    selector.append(op);
  }
  selector.value = fase ? String(fase) : "";
  selector.disabled = !puede;
  selector.addEventListener("change", ev => { ev.stopPropagation(); declarar(combatiente, { fase: selector.value ? Number(selector.value) : null }); });

  caja.append(selector);
  for (const { img, name } of estados) {
    const recuadro = document.createElement("span");
    recuadro.className = "tq-estado";
    recuadro.dataset.tooltip = "";
    recuadro.setAttribute("aria-label", name);
    const icono = document.createElement("img");
    icono.setAttribute("src", img);
    icono.setAttribute("alt", name);
    recuadro.append(icono);
    caja.append(recuadro);
  }
  (li.querySelector(".token-name") ?? li).append(caja);
}

export function pintarDeclaraciones(app, html) {
  const combate = app?.viewed ?? game.combat;
  if (!combate?.round) return;
  pintarEtapa(combate, html);
  for (const combatiente of combate.combatants) {
    const li = html.querySelector(`[data-combatant-id="${combatiente.id}"]`);
    if (li) pintarCombatiente(combatiente, li);
  }
}
