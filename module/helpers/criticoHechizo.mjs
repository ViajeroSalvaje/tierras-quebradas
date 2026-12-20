import { TQRoll } from "../rolls/TQRoll.mjs";

const { DialogV2 } = foundry.applications.api;
const SIGUIENTE = { standard: "minutos", minutos: "horas" };
const t = (k, d) => d ? game.i18n.format(`TQ.Magia.Critico.${k}`, d) : game.i18n.localize(`TQ.Magia.Critico.${k}`);

export const numCriticos = exitos => exitos < 10 ? 0 : Math.min(3, Math.floor(exitos / 5) - 1);

export function textoCriticosHechizo(exitos) {
  const n = numCriticos(exitos);
  return n ? t(n === 1 ? "Uno" : "Varios", { n }) : null;
}

export async function elegirBeneficiosCritico(actor, { exitos, etiqueta, conLucha, duracion, espDuracion }) {
  const n = numCriticos(exitos);
  if (!n) return 0;
  const alargada = SIGUIENTE[duracion] ? game.i18n.format(`TQ.Hechizo.DuracionCarta.${SIGUIENTE[duracion]}`, { n: espDuracion, s: espDuracion * 6 }) : null;
  const opciones = [
    ["ahorrar", t("ahorrar")], conLucha && ["espiritu", t("espiritu")], ["blanco", t("blanco")], ["potencia", t("potencia")],
    alargada && ["alargar", t("alargar", { duracion: alargada })], ["otro", t("otro")]
  ].filter(Boolean);
  const contenido = `<p>${t("Texto", { exitos, n })}</p>${opciones.map(([k, l]) => `<label style="display:block;"><input type="checkbox" name="${k}" /> ${l}</label>`).join("")}`;
  let elegidos;
  for (;;) {
    elegidos = await DialogV2.wait({
      window: { title: t("Titulo"), width: 380 }, content: contenido, rejectClose: false,
      buttons: [{ action: "elegir", label: t("Confirmar"), default: true, callback: (_ev, b) => opciones.map(([k]) => k).filter(k => b.form.elements[k]?.checked) }]
    });
    if (!Array.isArray(elegidos)) return 0;
    if (elegidos.length <= n) break;
    ui.notifications.warn(t("Demasiados", { n }));
  }
  if (!elegidos.length) return 0;
  if (elegidos.includes("ahorrar")) {
    const esPJ = actor.type === "pj", campo = esPJ ? "system.hechiceria.pmActual" : "system.pm";
    const pmActual = esPJ ? (actor.system.hechiceria?.pmActual ?? 0) : (actor.system.pm ?? 0);
    const pmMax = esPJ ? (actor.system.hechiceria?.pmMax ?? pmActual) : (actor.system.pmMax ?? pmActual);
    await actor.update({ [campo]: Math.min(pmActual + 1, pmMax) });
  }
  const etiquetas = Object.fromEntries(opciones);
  const lineas = elegidos.map(k => k === "alargar" ? t("Alargada", { duracion: alargada }) : etiquetas[k]);
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }), ...TQRoll._rollModeData(),
    content: `<div class="tq-result-card exito"><div class="tq-card-titulo">${t("Resumen", { hechizo: etiqueta })}</div><hr/><p>${lineas.join("<br>")}</p></div>`
  });
  return elegidos.includes("espiritu") ? 2 : 0;
}
