import { actorDe } from "./utils.mjs";

const SYS = "tierras-quebradas";
const CONSULTA = `${SYS}.remoto`;

export function soyGMActivo() {
  const gm = game.users?.activeGM;
  return gm ? gm.id === game.user.id : !!game.user.isGM;
}

function gmActivo() {
  return game.users?.activeGM ?? game.users?.find(u => u.isGM && u.active) ?? null;
}

function quienAplica(actor) {
  if (actor.isOwner && !game.user.isGM) return game.user;
  const jugador = game.users.find(u => u.active && !u.isGM && actor.testUserPermission(u, "OWNER"));
  if (jugador) return jugador;
  return game.user.isGM ? game.user : gmActivo();
}

export async function reducirArmadura(actor, valor) {
  const armadura = actor.items
    .filter(i => i.type === "armadura" && i.system.equipped !== false && i.system.zona !== "Escudo" && !i.system.esYelmo)
    .sort((a, b) => (b.system.proteccion ?? 0) - (a.system.proteccion ?? 0))[0];
  if (!armadura) return { sinArmadura: true };
  const proteccion = Math.max(0, (armadura.system.proteccion ?? 0) - valor);
  await armadura.update({ "system.proteccion": proteccion });
  return { armadura: armadura.name, proteccion };
}

async function anotarUsado(mensaje, clave) {
  if (!mensaje) return;
  const usados = mensaje.getFlag(SYS, "usados") ?? [];
  if (!usados.includes(clave)) await mensaje.update({ [`flags.${SYS}.usados`]: [...usados, clave] });
}

const ACCIONES = {
  danho: async ({ uuid, pd }) => { await actorDe(uuid)?.recibirDanho(pd); return null; },
  armadura: async ({ uuid, valor }) => { const actor = actorDe(uuid); return actor ? reducirArmadura(actor, valor) : null; },
  usado: async ({ mensajeId, clave }) => { await anotarUsado(game.messages.get(mensajeId), clave); return null; },
  flag: async ({ mensajeId, clave, valor }) => { await game.messages.get(mensajeId)?.update({ [`flags.${SYS}.${clave}`]: valor }); return null; }
};

export function registrarConsultas() {
  CONFIG.queries[CONSULTA] = ({ accion, datos }) => ACCIONES[accion]?.(datos) ?? null;
}

async function ejecutar(usuario, accion, datos) {
  if (!usuario) {
    ui.notifications.warn(game.i18n.localize("TQ.Remoto.SinNarrador"));
    return null;
  }
  if (usuario.id === game.user.id) return ACCIONES[accion](datos);
  return usuario.query(CONSULTA, { accion, datos });
}

export const danharA = (actor, pd) => ejecutar(quienAplica(actor), "danho", { uuid: actor.uuid, pd });

export const reducirArmaduraDe = (actor, valor) => ejecutar(quienAplica(actor), "armadura", { uuid: actor.uuid, valor });

export const usado = (mensaje, clave) => (mensaje?.getFlag(SYS, "usados") ?? []).includes(clave);

export async function marcarUsado(mensaje, clave) {
  if (!mensaje) return;
  if (mensaje.isOwner) return anotarUsado(mensaje, clave);
  const gm = gmActivo();
  if (gm) await ejecutar(gm, "usado", { mensajeId: mensaje.id, clave });
}

export async function flagMensaje(mensaje, clave, valor) {
  if (mensaje.isOwner) return mensaje.update({ [`flags.${SYS}.${clave}`]: valor });
  const gm = gmActivo();
  if (gm) await ejecutar(gm, "flag", { mensajeId: mensaje.id, clave, valor });
}
