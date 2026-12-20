const SYS = "tierras-quebradas";

export function enResolucion(combate) {
  return !!combate?.round && combate.getFlag?.(SYS, "resolucion") === combate.round;
}

export function declaracionDe(combatiente) {
  const d = combatiente.getFlag?.(SYS, "declaracion");
  if (!d || d.ronda !== (combatiente.parent?.round ?? 0)) return { fase: null };
  return { fase: d.fase ?? null };
}

export function declarar(combatiente, cambios) {
  return combatiente.setFlag(SYS, "declaracion", { ...declaracionDe(combatiente), ...cambios, ronda: combatiente.parent?.round ?? 0 });
}

export class TQCombat extends Combat {
  _sortCombatants(a, b) {
    const esPJ = c => c.actor?.type === "pj" ? 1 : 0;
    if (enResolucion(a.parent)) {
      const fa = declaracionDe(a).fase ?? 5;
      const fb = declaracionDe(b).fase ?? 5;
      if (fa !== fb) return fa - fb;
      if (esPJ(a) !== esPJ(b)) return esPJ(b) - esPJ(a);
    }
    const ia = a.initiative ?? Infinity;
    const ib = b.initiative ?? Infinity;
    if (ia !== ib) return ia - ib;
    return esPJ(a) - esPJ(b);
  }

  async cambiarEtapa() {
    return this.update({ [`flags.${SYS}.resolucion`]: enResolucion(this) ? null : this.round, turn: 0 });
  }

  async nextTurn() {
    if (!this.round || enResolucion(this)) return super.nextTurn();
    const resto = this.turns.slice((this.turn ?? -1) + 1);
    const quedan = this.settings?.skipDefeated ? resto.some(c => !c.isDefeated) : resto.length > 0;
    if (quedan) return super.nextTurn();
    if (game.user.isGM) return this.cambiarEtapa();
    ui.notifications.info(game.i18n.localize("TQ.Combate.Tracker.EsperaResolucion"));
    return this;
  }

  _onUpdate(changed, options, userId) {
    const reordenar = "round" in changed || foundry.utils.hasProperty(changed, `flags.${SYS}.resolucion`);
    if (reordenar) {
      this.turns = this.combatants.contents.sort(this._sortCombatants);
      if (this.turn !== null) this.turns.forEach((c, i) => c.turnNumber = i);
    }
    super._onUpdate(changed, options, userId);
    if (reordenar && this.isView) ui.combat.render();
  }
}
