import { describe, expect, it } from "vitest"

import {
  duracionDe,
  entonacion,
  palabraEn,
  repartirVoces,
  separarFrases,
  separarPalabras,
} from "@/lib/lectura"

const voz = (name: string, lang = "es-ES") => ({ name, lang })

describe("separación del texto", () => {
  it("no pierde ni cambia nada al partirlo en palabras", () => {
    const texto = "Hola, «mundo».\n\n¿Qué tal?  Bien: 3,5 de 10."
    expect(separarPalabras(texto).join("")).toBe(texto)
  })

  it("corta en los finales de frase y numera las palabras seguidas", () => {
    const frases = separarFrases(["Dijo «hola». ¿Y tú? Nada", "Otro bloque"])
    expect(frases.map((f) => [f.inicio, f.palabras.join("").trim()])).toEqual([
      [0, "Dijo «hola»."],
      [2, "¿Y tú?"],
      [4, "Nada"],
      [5, "Otro bloque"],
    ])
  })

  it("no corta los decimales, pero sí los párrafos sin punto", () => {
    expect(separarFrases(["Un 3.5 vale"])).toHaveLength(1)
    expect(separarFrases(["Un título\n\nUn párrafo"])).toHaveLength(2)
  })

  it("parte por una coma las frases demasiado largas", () => {
    const larga = `${"palabra ".repeat(20)}coma, ${"palabra ".repeat(5)}fin.`
    expect(separarFrases([larga]).map((f) => f.palabras.length)).toEqual([21, 6])
  })

  it("un texto vacío no tiene frases", () => {
    expect(separarFrases(["", " "])).toEqual([])
  })
})

it("encuentra la palabra de cada carácter", () => {
  const palabras = separarPalabras("uno dos  tres")
  expect([0, 3, 4, 8, 9, 99].map((c) => palabraEn(palabras, c))).toEqual([
    0, 0, 1, 1, 2, 2,
  ])
})

it("las palabras largas duran más, y con voz más que en silencio", () => {
  expect(duracionDe("extraordinario", false)).toBeGreaterThan(duracionDe("y ", false))
  expect(duracionDe("hola", true)).toBeGreaterThan(duracionDe("hola", false))
})

describe("reparto de voces", () => {
  it("da una distinta a cada IA y a Mistral la de hombre", () => {
    const r = repartirVoces([
      voz("Samantha", "en-US"),
      voz("Microsoft Sabina", "es-MX"),
      voz("Microsoft Helena"),
      voz("Microsoft Pablo"),
      voz("Microsoft Laura"),
    ])!
    expect(r.mistral.name).toBe("Microsoft Pablo")
    expect(r.openai.name).toBe("Microsoft Helena")
    expect(r.deepseek.name).toBe("Microsoft Laura")
  })

  it("reconoce los nombres con tilde y prefiere las voces naturales", () => {
    const r = repartirVoces([
      voz("Microsoft Helena"),
      voz("Microsoft Elvira Online (Natural)"),
      voz("Álvaro"),
    ])!
    expect(r.mistral.name).toBe("Álvaro")
    expect(r.openai.name).toBe("Microsoft Elvira Online (Natural)")
  })

  it("con dos voces, las que debaten no comparten la suya", () => {
    const r = repartirVoces([voz("Google español"), voz("Google US", "es-US")])!
    expect(r.openai).not.toBe(r.mistral)
    expect(r.deepseek).toBeDefined()
  })

  it("con una sola voz, las distingue el tono", () => {
    const r = repartirVoces([voz("Única", "es_MX")])!
    const tonos = (["openai", "mistral", "deepseek"] as const).map(
      (q) => entonacion(q, r[q]).pitch
    )
    expect(new Set(tonos).size).toBe(3)
  })

  it("sin voces en español no elige ninguna", () => {
    expect(repartirVoces([voz("Samantha", "en-US"), voz("Eesti", "et")])).toBeUndefined()
  })
})
