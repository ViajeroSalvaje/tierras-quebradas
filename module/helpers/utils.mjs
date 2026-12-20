export function tqRound(x) {
  return Math.ceil(x - 0.5);
}

export function modDanhoArma(actor, arma) {
  if (actor.type !== "pj" && /^\s*\d+(d\d+)?(\s*\+\s*\d+)+\s*$/.test(String(arma.system.danoArma ?? ""))) return 0;
  const { mDano1m, mDano2m } = actor.system.derivadas ?? {};
  return (arma.system.manos === "2m" ? mDano2m?.valor : mDano1m?.valor) ?? 0;
}

export function actorDe(ref) {
  if (!ref) return null;
  if (!ref.includes(".")) return game.actors.get(ref) ?? null;
  return fromUuidSync(ref) ?? null;
}
