export const ESTADOS_SALUD = { debilitado: "debilitado", incapacitado: "incapacitado", muerto: "dead", sanando: "sanando", desangre: "desangre", dolorExtremo: "dolorExtremo", ceguera: "ceguera", piernaInutilizada: "piernaInutilizada", brazoInutilizado: "brazoInutilizado", agonia: "agonia" };

export async function estadosDesdeSalud(actor, saludCambiada) {
  if (!saludCambiada) return;
  for (const [campo, id] of Object.entries(ESTADOS_SALUD)) {
    if (!(campo in saludCambiada)) continue;
    const activo = !!actor.system.salud?.[campo];
    if (actor.statuses.has(id) !== activo) await actor.toggleStatusEffect(id, { active: activo });
  }
}

export async function saludDesdeEstado(efecto, activo, userId) {
  const actor = efecto.parent;
  if (game.userId !== userId || actor?.documentName !== "Actor" || !actor.system?.salud) return;
  const cambios = {};
  for (const id of efecto.statuses ?? []) {
    const campo = Object.keys(ESTADOS_SALUD).find(k => ESTADOS_SALUD[k] === id);
    if (campo && actor.statuses.has(id) === activo && !!actor.system.salud[campo] !== activo) cambios[`system.salud.${campo}`] = activo;
  }
  if (Object.keys(cambios).length) await actor.update(cambios);
}
