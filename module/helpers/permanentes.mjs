const { DialogV2 } = foundry.applications.api;

export const puedeSerPermanente = hechizo => !hechizo.system.inmediato && !hechizo.system.noPermanente;

export const espirituDeHechizo = hechizo => hechizo.system.espirituConsagrado || hechizo.system.pmCoste || 1;

export function espirituConsagradoTotal(actor) {
  const hechizos = actor.items.filter(i => i.type === "hechizo" && i.system.permanent).reduce((s, i) => s + espirituDeHechizo(i), 0);
  const sintonizados = actor.items
    .filter(i => i.type === "objetoMagico" && i.system.categoria === "encantado" && i.system.sintonizado && (actor.type !== "pj" || i.system.equipped !== false))
    .reduce((s, i) => s + (i.system.sintonizacion || 0), 0);
  return hechizos + sintonizados;
}

export async function preguntarPuntosConsagrar(nombre, min, max) {
  const puntos = await DialogV2.wait({
    window: { title: game.i18n.format("TQ.Magia.ConsagrarTitulo", { hechizo: nombre }) },
    content: `<div class="form-group"><label>${game.i18n.format("TQ.Magia.ConsagrarPuntos", { min, max })}</label><input type="number" name="puntos" value="${min}" min="${min}" max="${max}" /></div>`,
    rejectClose: false,
    buttons: [
      { action: "consagrar", label: game.i18n.localize("TQ.Magia.Consagrar"), default: true, callback: (_ev, b) => Math.min(max, Math.max(min, parseInt(b.form.elements.puntos.value) || min)) },
      { action: "cancelar", label: game.i18n.localize("TQ.Cancelar") }
    ]
  });
  return typeof puntos === "number" ? puntos : null;
}

export async function alternarPermanente(actor, hechizo) {
  if (hechizo.system.permanent) return hechizo.update({ "system.permanent": false, "system.espirituConsagrado": 0 });
  if (hechizo.system.inmediato) return ui.notifications.warn(game.i18n.format("TQ.Magia.PermanenteInmediato", { hechizo: hechizo.name }));
  if (hechizo.system.noPermanente) return ui.notifications.warn(game.i18n.format("TQ.Magia.PermanenteNoPermitido", { hechizo: hechizo.name }));
  const min = hechizo.system.pmCoste || 1, max = Math.max(min, hechizo.system.pmMax || 0);
  const puntos = max > min ? await preguntarPuntosConsagrar(hechizo.name, min, max) : min;
  if (puntos === null) return;
  const espMax = actor.system.caracteristicas?.espiritu?.valor ?? 0;
  if (espirituConsagradoTotal(actor) + puntos > espMax) return ui.notifications.warn(game.i18n.format("TQ.Magia.EspirituConsagradoMaximo", { max: espMax }));
  return hechizo.update({ "system.permanent": true, "system.espirituConsagrado": puntos });
}

export async function consagrarAlLanzar(actor, hechizo, puntos, surteEfecto) {
  if (!hechizo || hechizo.system.permanent || !puedeSerPermanente(hechizo)) return;
  if (!surteEfecto) return ui.notifications.info(game.i18n.format("TQ.Magia.PermanenteSinEfecto", { hechizo: hechizo.name }));
  const espMax = actor.system.caracteristicas?.espiritu?.valor ?? 0;
  if (espirituConsagradoTotal(actor) + puntos > espMax) return ui.notifications.warn(game.i18n.format("TQ.Magia.EspirituConsagradoMaximo", { max: espMax }));
  await hechizo.update({ "system.permanent": true, "system.espirituConsagrado": puntos });
  ui.notifications.info(game.i18n.format("TQ.Magia.PermanenteConsagrado", { hechizo: hechizo.name, n: puntos }));
}
