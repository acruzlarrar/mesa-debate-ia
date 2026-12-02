import "server-only"

import { EXPRESIONES, type ExpresionId, type Proveedor } from "@/lib/debate"
import { respuestaInvalida } from "./proveedores"

/** Qué quiere decir cada expresión, para que el modelo sepa cuándo usarla. */
const CUANDO: Record<ExpresionId, string> = {
  idle: "hablas con calma, sin una emoción clara",
  bored: "la discusión se repite y te aburre",
  "waiting-spin": "esperas con curiosidad una respuesta",
  "waiting-wrap": "esperas a que el otro se aclare",
  "waiting-wave": "esperas con paciencia y buen humor",
  input: "enumeras o tomas nota de pasos concretos",
  affirm: "das la razón al otro en algo",
  success: "celebras una solución o un acuerdo",
  failure: "reconoces un error o lamentas un mal resultado",
  wary: "desconfías de una afirmación o pides pruebas",
  inspect: "examinas con detalle datos, costes o condiciones",
  observe: "te fijas en algo que se había pasado por alto",
  think: "razonas en voz alta antes de concluir",
  ponder: "sopesas ventajas e inconvenientes",
  bow: "agradeces, te disculpas o cedes la palabra",
  angry: "algo te indigna",
  refuse: "rechazas de plano una propuesta",
  shake: "no quieres ni considerar una comparación o un argumento",
  surprise: "te asombra lo que ha dicho el otro o un caso inesperado",
  love: "defiendes a las personas con cariño o algo te encanta",
  wink: "bromeas o usas la ironía",
  smug: "crees que tu argumento es imbatible",
  bounce: "te entusiasma una idea",
  "smug-bounce": "celebras que tenías razón",
  dizzy: "el razonamiento del otro te parece un lío",
  random: "lo dejas al azar o propones algo inesperado",
  sleep: "das por agotado un tema",
  wake: "reaccionas a un argumento que cambia el debate",
}

export const CATALOGO = Object.keys(EXPRESIONES) as ExpresionId[]

/** Petición del campo `expresion`, común a los tres modelos. */
export const instruccionExpresion = (usadas: ExpresionId[] = []) =>
  [
    "El campo expresion es la cara que pone tu robot al decirlo. Elígela por lo que dices en esta intervención y no solo por tu personalidad. Tiene que ser uno de estos valores:",
    CATALOGO.map((id) => `${id} (${CUANDO[id]})`).join("; ") + ".",
    ...(usadas.length
      ? [`Ya has usado ${usadas.join(", ")}: no la repitas si otra encaja igual de bien.`]
      : []),
  ].join(" ")

/** Si falta o no está en el catálogo, el robot se queda en reposo. */
export function validarExpresion(valor: unknown): ExpresionId {
  const id = typeof valor === "string" ? valor.trim().toLowerCase() : ""
  return Object.hasOwn(EXPRESIONES, id) ? (id as ExpresionId) : "idle"
}

export const ESQUEMA_INTERVENCION = {
  type: "object",
  properties: {
    // El texto va antes para que la expresión se elija con lo que ya ha dicho
    texto: { type: "string" },
    expresion: { type: "string", enum: CATALOGO },
  },
  required: ["texto", "expresion"],
  additionalProperties: false,
}

// Asteriscos de Markdown, que a veces ponen aunque se les pida que no
const ENFASIS = /(?<!\w)(\*{1,3})([^\s*](?:[^*\n]*[^\s*])?)\1(?!\w)/g
const BLOQUE_DE_CODIGO = /^```(?:json)?\s*|\s*```$/g

/**
 * Lee { texto, expresion }. El texto se conserva aunque la expresión no valga,
 * e incluso si el modelo contesta sin JSON.
 */
export function leerIntervencion(proveedor: Proveedor, respuesta: string) {
  const contenido = respuesta.trim().replace(BLOQUE_DE_CODIGO, "")
  let datos: { texto?: unknown; expresion?: unknown } | null
  try {
    datos = JSON.parse(contenido)
  } catch {
    // Un JSON a medias no es una intervención
    datos = contenido.startsWith("{") ? null : { texto: contenido }
  }
  const texto =
    typeof datos?.texto === "string"
      ? datos.texto.replace(ENFASIS, "$2").trim()
      : ""
  if (!texto) throw respuestaInvalida(proveedor)
  return { texto, expresion: validarExpresion(datos?.expresion) }
}
