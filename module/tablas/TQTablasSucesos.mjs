import { TQRoll } from "../rolls/TQRoll.mjs";

const TABLA_TRASTORNOS = "Compendium.tierras-quebradas.tablas-sucesos.RollTable.m83QjhZ6lEDEjP0e";

export const TABLA_COMPLICACIONES_MELE = [
  { range: [1, 2], clave: "Mele.1" }, { range: [3, 3], clave: "Mele.2" }, { range: [4, 4], clave: "Mele.3" }, { range: [5, 7], clave: "Mele.4" }, { range: [8, 10], clave: "Mele.5" }, { range: [11, 11], clave: "Mele.6" }, { range: [12, 14], clave: "Mele.7" }, { range: [15, 15], clave: "Mele.8" }, { range: [16, 17], clave: "Mele.9" }, { range: [18, 19], clave: "Mele.10" }, { range: [20, 20], clave: "Mele.11" }
];

export const TABLA_COMPLICACIONES_MAGIA = [
  { range: [1, 2], clave: "Magia.1" }, { range: [3, 3], clave: "Magia.2" }, { range: [4, 4], clave: "Magia.3" }, { range: [5, 6], clave: "Magia.4" }, { range: [7, 7], accion: "trastorno", clave: "Magia.5" }, { range: [8, 9], clave: "Magia.6" }, { range: [10, 11], clave: "Magia.7" }, { range: [12, 12], clave: "Magia.8" }, { range: [13, 13], clave: "Magia.9" }, { range: [14, 14], clave: "Magia.10" }, { range: [15, 15], clave: "Magia.11" }, { range: [16, 16], clave: "Magia.12" }, { range: [17, 17], accion: "crujido", clave: "Magia.13" }, { range: [18, 18], accion: "grieta", clave: "Magia.14" }, { range: [19, 19], clave: "Magia.15" }, { range: [20, 20], clave: "Magia.16" }
];

function botonComplicacion(entrada, actor, pm) {
  if (entrada?.accion === "trastorno") return `<button type="button" class="tq-complicacion-trastorno" data-actor-id="${actor?.uuid ?? ""}">${game.i18n.localize("TQ.Tablas.BotonTrastorno")}</button>`;
  if (entrada?.accion === "grieta") return `<button type="button" class="tq-complicacion-grieta">${game.i18n.localize("TQ.Tablas.BotonGrieta")}</button>`;
  if (entrada?.accion === "crujido" && pm != null) return `<p><strong>${game.i18n.format("TQ.Tablas.CrujidoPD", { pd: pm })}</strong></p>
    <p class="hint">${game.i18n.localize("TQ.Tablas.CrujidoAyuda")}</p>
    <button type="button" class="tq-complicacion-crujido" data-pd="${pm}">${game.i18n.format("TQ.Tablas.BotonCrujido", { pd: pm })}</button>`;
  return "";
}

export async function tirarTrastorno(actor) {
  const tabla = await fromUuid(TABLA_TRASTORNOS);
  if (!tabla) return ui.notifications.warn(game.i18n.localize("TQ.Tablas.SinTablaTrastornos"));
  const { roll, results } = await tabla.roll();
  const resultado = results[0];
  const modo = TQRoll._rollModeData();
  if (game.dice3d) await game.dice3d.showForRoll(roll, game.user, true, modo.whisper ?? null, modo.blind ?? false);
  const content = `<div class="tq-result-card complicacion">
    <div class="tq-card-titulo">${game.i18n.format("TQ.Tablas.TrastornoTitulo", { num: roll.total })}</div>
    <hr/>
    <p><strong>${resultado?.name ?? ""}.</strong> ${resultado?.description ?? ""}</p>
  </div>`;
  await ChatMessage.create({ speaker: actor ? ChatMessage.getSpeaker({ actor }) : ChatMessage.getSpeaker(), content, ...modo });
}

export async function tirarComplicacion(tabla, actor, { pm = null } = {}) {
  const roll = await new Roll("1d20").evaluate();
  const num = roll.total;
  const entrada = tabla.find(e => num >= e.range[0] && num <= e.range[1]);
  const content = `<div class="tq-result-card complicacion">
    <div class="tq-card-titulo">${game.i18n.format("TQ.Tablas.ComplicacionTitulo", { num })}</div>
    <hr/>
    <p>${game.i18n.localize(entrada ? `TQ.Tablas.Complicacion.${entrada.clave}` : "TQ.Tablas.ResultadoDesconocido")}</p>
    ${botonComplicacion(entrada, actor, pm)}
  </div>`;
  if (game.dice3d) await game.dice3d.showForRoll(roll, game.user, true, null, false);
  await ChatMessage.create({
    speaker: actor ? ChatMessage.getSpeaker({ actor }) : ChatMessage.getSpeaker(), content
  });
}
