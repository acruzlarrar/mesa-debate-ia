// Lógica de la lectura en voz alta y del subrayado. No usa el navegador, para
// poder probarla; lo que sí lo usa está en app/lectura.tsx.

import type { Hablante } from "./debate"

export type Frase = {
  /** Posición de su primera palabra en todo el texto */
  inicio: number
  palabras: string[]
}

const FIN_DE_FRASE = /[.!?…:;]["'»”)\]]*\s*$|\n/
const COMA = /,\s*$/
// Chrome corta las frases que pasan de unos 15 segundos
const FRASE_LARGA = 18

/** Cada palabra lleva el espacio que la sigue, para subrayarlo también. */
export const separarPalabras = (texto: string) => texto.match(/\S+\s*/g) ?? []

/** Trozos que se leen de una vez. Ninguno mezcla dos bloques de texto. */
export function separarFrases(bloques: string[]): Frase[] {
  const frases: Frase[] = []
  let inicio = 0
  for (const bloque of bloques) {
    let palabras: string[] = []
    const cerrar = () => {
      if (palabras.length) frases.push({ inicio, palabras })
      inicio += palabras.length
      palabras = []
    }
    for (const palabra of separarPalabras(bloque)) {
      palabras.push(palabra)
      if (
        FIN_DE_FRASE.test(palabra) ||
        (palabras.length >= FRASE_LARGA && COMA.test(palabra))
      ) {
        cerrar()
      }
    }
    cerrar()
  }
  return frases
}

/** Palabra a la que pertenece un carácter de la frase. */
export function palabraEn(palabras: string[], caracter: number) {
  let fin = 0
  const i = palabras.findIndex((p) => (fin += p.length) > caracter)
  return i < 0 ? palabras.length - 1 : i
}

/** Milisegundos por palabra: unas 230 por minuto en silencio, 160 con voz. */
export const duracionDe = (palabra: string, conVoz: boolean) => {
  const letras = palabra.trim().length
  return conVoz ? 130 + 50 * letras : 100 + 30 * letras
}

type Voz = { name: string; lang: string }

const DE_HOMBRE =
  /(?<!\p{L})(pablo|[aá]lvaro|jorge|ra[uú]l|juan|diego|carlos|enrique|dar[ií]o|el[ií]as|sa[uú]l|arnau|tom[aá]s|gonzalo|male|hombre)(?!\p{L})/iu
const NATURAL = /natural|neural|premium|enhanced|mejorada/i

const preferencia = (v: Voz) =>
  (/^es[-_]ES/i.test(v.lang) ? 2 : 0) + (NATURAL.test(v.name) ? 1 : 0)

/**
 * Reparte las voces en español que tenga el navegador: una distinta para cada
 * IA mientras haya bastantes. Mistral lleva voz de hombre, si la hay, para que
 * las dos que debaten no se confundan.
 */
export function repartirVoces<V extends Voz>(
  voces: V[]
): Record<Hablante, V> | undefined {
  const libres = voces
    .filter((v) => /^es([-_]|$)/i.test(v.lang))
    .sort((a, b) => preferencia(b) - preferencia(a))
  if (!libres.length) return undefined
  const [mejor] = libres
  const coger = (hombre: boolean) => {
    const i = libres.findIndex((v) => DE_HOMBRE.test(v.name) === hombre)
    return libres.splice(Math.max(0, i), 1)[0] ?? mejor
  }
  return { mistral: coger(true), openai: coger(false), deepseek: coger(false) }
}

/** Tono y velocidad propios, que las distinguen aunque compartan voz. */
export function entonacion(quien: Hablante, voz?: Voz) {
  if (quien === "openai") return { pitch: 1.2, rate: 1.08 }
  if (quien === "deepseek") return { pitch: 1, rate: 0.95 }
  // Una voz de hombre ya es grave de por sí
  return { pitch: voz && DE_HOMBRE.test(voz.name) ? 0.9 : 0.7, rate: 1 }
}
