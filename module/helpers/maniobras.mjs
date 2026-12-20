const LARGAS = ["larga", "muy larga"];
const todas = () => true;

export const MANIOBRAS = {
  carga: { tipo: "tactica", mod: 0, permite: todas },
  defensaCompleta: { tipo: "tactica", mod: 3, permite: todas },
  subirGuardia: { tipo: "tactica", mod: 0, permite: todas },
  jugarsela: { tipo: "tactica", mod: 0, permite: todas },
  plantarLanza: { tipo: "tactica", mod: 0, permite: a => a.habilidad === "armasAsta" && a.tipo === "penetrante" },
  ponerPunhal: { tipo: "tactica", mod: 0, permite: a => ["pelea", "armasPunhal"].includes(a.habilidad) },
  presa: { tipo: "tactica", mod: -2, permite: a => a.habilidad === "pelea" },
  arrebatarArma: { tipo: "sustituye", permite: a => a.habilidad === "pelea" },
  combateCerrado: { tipo: "sustituye", permite: a => a.longitud === "corta" },
  derribar: { tipo: "sustituye", permite: a => ["pelea", "escudo"].includes(a.habilidad) || LARGAS.includes(a.longitud) },
  desarmar: { tipo: "sustituye", permite: todas },
  destrozarArmadura: { tipo: "sustituye", permite: a => a.tipo === "desgarradora" || /martillo/i.test(a.nombre ?? "") },
  distraer: { tipo: "sustituye", permite: a => a.habilidad === "pelea" },
  empujar: { tipo: "sustituye", permite: a => ["pelea", "escudo"].includes(a.habilidad) },
  romperArma: { tipo: "sustituye", permite: a => ["cortante", "contundente"].includes(a.tipo) },
  saltoDerribo: { tipo: "sustituye", permite: a => a.habilidad === "pelea" },
  barrido: { tipo: "acompana", permite: a => LARGAS.includes(a.longitud) && a.tipo !== "penetrante" },
  puntoDebilMitad: { tipo: "acompana", permite: todas },
  puntoDebilEscudo: { tipo: "acompana", permite: todas },
  combo: { tipo: "acompana", permite: todas },
  empalar: { tipo: "acompana", permite: a => a.tipo === "penetrante" },
  mantenerRaya: { tipo: "acompana", permite: a => a.habilidad === "armasAsta" && a.tipo === "penetrante" && LARGAS.includes(a.longitud) },
  noquear: { tipo: "acompana", permite: a => a.tipo === "contundente" }
};

export function modManiobra(clave, conDanho = false) {
  const maniobra = MANIOBRAS[clave];
  if (!maniobra) return 0;
  if (maniobra.tipo === "acompana") return -2;
  if (maniobra.tipo === "sustituye") return conDanho ? -2 : 0;
  return maniobra.mod;
}

export function maniobraSinDanho(clave, conDanho = false) {
  return clave === "defensaCompleta" || (MANIOBRAS[clave]?.tipo === "sustituye" && !conDanho);
}

export function nombreManiobra(clave) {
  return game.i18n.localize(`TQ.Maniobra.Nombre.${clave}`);
}

export function gruposManiobras(arma, excluir = []) {
  const sufijo = (clave, tipo) => {
    if (tipo === "acompana") return " (−2)";
    if (tipo === "sustituye") return " (0/−2)";
    const mod = MANIOBRAS[clave].mod;
    return mod > 0 ? ` (+${mod})` : mod < 0 ? ` (−${Math.abs(mod)})` : "";
  };
  return ["tactica", "sustituye", "acompana"].map(tipo => ({
    label: game.i18n.localize(`TQ.Maniobra.Grupo.${tipo}`),
    opciones: Object.entries(MANIOBRAS)
      .filter(([clave, m]) => m.tipo === tipo && m.permite(arma) && !excluir.includes(clave))
      .map(([clave]) => ({ clave, label: nombreManiobra(clave) + sufijo(clave, tipo) }))
  })).filter(grupo => grupo.opciones.length);
}
