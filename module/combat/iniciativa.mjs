const menteDe = actor => actor?.system?.caracteristicas?.mente?.valor;

export function iniciativaAlEntrar(combatiente, datos) {
  if (datos?.initiative != null) return;
  const mente = menteDe(combatiente.actor);
  if (Number.isFinite(mente)) combatiente.updateSource({ initiative: mente });
}

export async function iniciativaAlCambiarMente(actor, cambios) {
  if (!foundry.utils.hasProperty(cambios ?? {}, "system.caracteristicas.mente")) return;
  const gm = game.users?.activeGM;
  if (gm ? gm.id !== game.user.id : !game.user.isGM) return;
  const mente = menteDe(actor);
  if (!Number.isFinite(mente)) return;
  for (const combate of game.combats ?? []) {
    const lista = combate.combatants.filter(c => (c.actor === actor || (actor.uuid && c.actor?.uuid === actor.uuid)) && c.initiative !== mente);
    if (lista.length) await combate.updateEmbeddedDocuments("Combatant", lista.map(c => ({ _id: c.id, initiative: mente })));
  }
}
