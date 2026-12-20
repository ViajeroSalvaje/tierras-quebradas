const RUTA = "flags.tierras-quebradas.estadosHastaRonda";
const ESTADOS_COMBATE = ["ocupado", "derribado"];

export async function aplicarEstadoCombate(actor, id, rondas = null) {
  if (!actor) return;
  if (!actor.isOwner) return ui.notifications.warn(game.i18n.localize("TQ.Estado.SinPermiso"));
  await actor.toggleStatusEffect(id, { active: true });
  const ronda = game.combat?.started ? game.combat.round : null;
  await actor.update({ [`${RUTA}.${id}`]: rondas !== null && ronda !== null ? ronda + rondas : null });
  ui.notifications.info(game.i18n.format(`TQ.Estado.Boton.${id}`, { nombre: actor.name }));
}

export async function caducarEstados(combate, cambios, userId) {
  const gm = game.users?.activeGM;
  if (!("round" in cambios) || (gm ? gm.id !== game.user.id : !game.user.isGM)) return;
  for (const c of combate.combatants ?? []) {
    const actor = c.actor, hasta = actor?.getFlag("tierras-quebradas", "estadosHastaRonda");
    if (!hasta) continue;
    for (const [id, ronda] of Object.entries(hasta)) {
      if (ronda === null || combate.round <= ronda) continue;
      await actor.update({ [`${RUTA}.${id}`]: null });
      if (actor.statuses.has(id)) await actor.toggleStatusEffect(id, { active: false });
    }
  }
}

export async function olvidarCaducidad(efecto, userId) {
  const actor = efecto.parent;
  if (game.userId !== userId || actor?.documentName !== "Actor") return;
  for (const id of efecto.statuses ?? []) {
    if (ESTADOS_COMBATE.includes(id) && !actor.statuses.has(id) && actor.getFlag("tierras-quebradas", `estadosHastaRonda.${id}`) != null) await actor.update({ [`${RUTA}.${id}`]: null });
  }
}
