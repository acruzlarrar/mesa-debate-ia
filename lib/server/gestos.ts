import "server-only"

import {
  GESTO_DE_PERFIL,
  GESTOS,
  type GestoId,
  type PerfilId,
} from "@/lib/debate"

const CUANDO: Record<GestoId, string> = {
  entusiasmo: "defiendes una idea con ilusión",
  orgullo: "crees que tu argumento es imbatible",
  ironia: "bromeas o usas el sarcasmo",
  acuerdo: "le das la razón al otro en lo principal",
  empatia: "piensas en cómo se sienten las personas afectadas",
  sorpresa: "te asombra un dato o lo que ha dicho el otro",
  duda: "desconfías o pides pruebas",
  examen: "analizas datos, costes o pasos concretos",
  reflexion: "planteas una pregunta de fondo",
  desacuerdo: "rechazas lo que ha dicho el otro",
  enfado: "algo te indigna",
  confusion: "lo que ha dicho el otro no tiene sentido para ti",
}

// No encajan en quien abre el debate, que aún no contesta a nadie
const SOLO_AL_CONTESTAR: GestoId[] = [
  "acuerdo",
  "sorpresa",
  "desacuerdo",
  "confusion",
]

/** Solo ofrece los gestos que ese modelo no ha usado ya, para que varíen. */
export function instruccionGesto(usados: GestoId[], abre: boolean) {
  const excluidos = abre ? SOLO_AL_CONTESTAR : usados
  const opciones = (Object.keys(GESTOS) as GestoId[])
    .filter((id) => !excluidos.includes(id))
    .map((id) => `${id} (${CUANDO[id]})`)
  return `Al final, en una línea aparte, escribe el gesto que mejor acompaña a lo que acabas de decir, con este formato: [gesto: nombre]. Elígelo por el contenido de esta intervención, no por tu personalidad. Opciones: ${opciones.join("; ")}.`
}

const MARCA = /\s*[[(*]*\s*gesto\s*:\s*(\p{L}+)[\s\])*.]*$/iu
// A veces se dejan la palabra «gesto»: [examen]
const MARCA_CORTA = /\s*\**\[\s*(\p{L}+)\s*\][\s*.]*$/u

// Asteriscos de Markdown, que a veces ponen aunque se les pida que no
const ENFASIS = /(?<!\w)(\*{1,3})([^\s*](?:[^*\n]*[^\s*])?)\1(?!\w)/g

function leerGesto(nombre: string | undefined) {
  const id = nombre
    ?.normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
  return id && Object.hasOwn(GESTOS, id) ? (id as GestoId) : undefined
}

/** Separa la marca [gesto: …] del texto. Si falta o no vale, usa el del perfil. */
export function separarGesto(respuesta: string, perfil: PerfilId) {
  let texto = respuesta.replace(MARCA, "")
  let gesto = leerGesto(respuesta.match(MARCA)?.[1])
  if (texto === respuesta) {
    // Solo es una marca si nombra un gesto: puede ser un [sic] del texto
    gesto = leerGesto(respuesta.match(MARCA_CORTA)?.[1])
    if (gesto) texto = respuesta.replace(MARCA_CORTA, "")
  }
  return {
    texto: texto.replace(ENFASIS, "$2").trim(),
    gesto: gesto ?? GESTO_DE_PERFIL[perfil],
  }
}
