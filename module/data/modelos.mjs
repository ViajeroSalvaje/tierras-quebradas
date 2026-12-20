import { ESQUEMA } from "./esquema.mjs";

function campo(valor) {
  const { fields } = foundry.data;
  if (valor === null) return new fields.AnyField({ required: false, nullable: true, initial: null });
  if (Array.isArray(valor)) return new fields.ArrayField(new fields.AnyField(), { initial: () => foundry.utils.deepClone(valor) });
  if (typeof valor === "number") return new fields.NumberField({ required: true, nullable: true, initial: valor });
  if (typeof valor === "string") return new fields.StringField({ required: true, blank: true, nullable: true, initial: valor });
  if (typeof valor === "boolean") return new fields.BooleanField({ initial: valor });
  if (!Object.keys(valor).length) return new fields.ObjectField({ initial: () => ({}) });
  return new fields.SchemaField(esquema(valor));
}

function esquema(datos) {
  return Object.fromEntries(Object.entries(datos).map(([clave, valor]) => [clave, campo(valor)]));
}

function datosDe(documento, tipo) {
  const { templates = [], ...propio } = ESQUEMA[documento][tipo];
  return [...templates.map(n => ESQUEMA[documento].templates[n]), propio].reduce((a, b) => foundry.utils.mergeObject(a, foundry.utils.deepClone(b)), {});
}

export function modelos(documento) {
  return Object.fromEntries(ESQUEMA[documento].types.map(tipo => {
    const datos = datosDe(documento, tipo);
    return [tipo, class extends foundry.abstract.TypeDataModel {
      static defineSchema() { return esquema(datos); }
    }];
  }));
}
