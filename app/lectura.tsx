"use client"

import { useEffect, useEffectEvent, useRef, useState } from "react"

import type { Hablante } from "@/lib/debate"
import {
  duracionDe,
  entonacion,
  palabraEn,
  repartirVoces,
  separarFrases,
  separarPalabras,
  type Frase,
} from "@/lib/lectura"

const PAUSA_ENTRE_FRASES = 300
const PAUSA_FINAL = 700
const ESPERA_DE_VOCES = 1500
// Las voces que se piden por internet pueden no llegar a sonar
const ESPERA_DE_VOZ = 6000

export const hayVoz = () => "speechSynthesis" in window

/** Al abrir la página la lista está vacía: el navegador la carga aparte. */
function cargarVoces() {
  return new Promise<SpeechSynthesisVoice[]>((listo) => {
    const entregar = () => listo(speechSynthesis.getVoices())
    if (speechSynthesis.getVoices().length) return entregar()
    speechSynthesis.addEventListener("voiceschanged", entregar, { once: true })
    setTimeout(entregar, ESPERA_DE_VOCES)
  })
}

type Opciones = {
  frases: Frase[]
  /** Palabra por la que empezar */
  desde: number
  /** Quién lee en voz alta; sin ella, solo avanza el subrayado */
  voz?: Hablante
  alLlegarA: (palabra: number) => void
  alTerminar: () => void
  alFallarVoz: (motivo: string) => void
}

/** Va leyendo frase a frase y devuelve la función que lo detiene. */
function leer({ frases, desde, voz, alLlegarA, alTerminar, alFallarVoz }: Opciones) {
  let activo = true
  let paso: ReturnType<typeof setTimeout> // de palabra en palabra
  let vigia: ReturnType<typeof setTimeout> // por si la voz se queda colgada
  let elegida: SpeechSynthesisVoice | undefined
  // Lo que tarda de verdad la voz frente a lo calculado; se ajusta en cada frase
  let ritmo = 1

  function parar() {
    activo = false
    clearTimeout(paso)
    clearTimeout(vigia)
    if (voz) speechSynthesis.cancel()
  }

  function fallar(motivo: string) {
    if (!activo) return
    parar()
    alFallarVoz(motivo)
  }

  /** Marca las palabras por tiempo, desde la número i de la frase. */
  function avanzar({ inicio, palabras }: Frase, i: number, alAcabar?: () => void) {
    alLlegarA(inicio + i)
    const ms = duracionDe(palabras[i], !!voz) * ritmo
    if (i + 1 < palabras.length) {
      paso = setTimeout(() => avanzar({ inicio, palabras }, i + 1, alAcabar), ms)
    } else if (alAcabar) {
      paso = setTimeout(alAcabar, ms + PAUSA_ENTRE_FRASES)
    }
  }

  function seguir(n: number, saltar = 0) {
    if (n === frases.length) {
      paso = setTimeout(alTerminar, PAUSA_FINAL)
    } else if (voz) {
      decir(voz, n, saltar)
    } else {
      avanzar(frases[n], saltar, () => seguir(n + 1))
    }
  }

  function decir(quien: Hablante, n: number, saltar: number) {
    const frase = frases[n]
    const palabras = frase.palabras.slice(saltar)
    const trozo = { inicio: frase.inicio + saltar, palabras }
    const previsto = palabras.reduce((t, p) => t + duracionDe(p, true), 0)
    let comienzo = 0

    const locucion = new SpeechSynthesisUtterance(palabras.join(""))
    locucion.lang = elegida?.lang ?? "es-ES"
    if (elegida) locucion.voice = elegida
    Object.assign(locucion, entonacion(quien, elegida))

    function acabar() {
      if (!activo) return
      clearTimeout(paso)
      clearTimeout(vigia)
      // Con frases muy cortas la medida no es fiable
      if (palabras.length > 3) {
        ritmo = Math.min(2, Math.max(0.5, (performance.now() - comienzo) / previsto))
      }
      seguir(n + 1)
    }

    locucion.onstart = () => {
      if (!activo) return
      comienzo = performance.now()
      clearTimeout(vigia)
      vigia = setTimeout(() => {
        // Ha empezado pero no avisa de que ha acabado
        locucion.onend = null
        locucion.onerror = null
        speechSynthesis.cancel()
        acabar()
      }, previsto * 3 + ESPERA_DE_VOZ)
      avanzar(trozo, 0)
    }
    // Algunas voces dicen por qué palabra van; con las demás se calcula
    locucion.onboundary = (e) => {
      if (!activo || e.name !== "word") return
      clearTimeout(paso)
      alLlegarA(trozo.inicio + palabraEn(palabras, e.charIndex))
    }
    locucion.onend = acabar
    locucion.onerror = () => fallar("La voz no está disponible ahora mismo.")

    vigia = setTimeout(
      () => fallar("La voz no está disponible ahora mismo."),
      ESPERA_DE_VOZ
    )
    speechSynthesis.speak(locucion)
  }

  async function empezar() {
    const n = frases.findIndex((f) => desde < f.inicio + f.palabras.length)
    if (n < 0) return alTerminar()
    if (voz) {
      speechSynthesis.cancel()
      const voces = await cargarVoces()
      if (!activo) return
      elegida = repartirVoces(voces)?.[voz]
      if (voces.length && !elegida) {
        return fallar("Este navegador no tiene ninguna voz en español.")
      }
    }
    seguir(n, Math.max(0, desde - frases[n].inicio))
  }

  // Un momento después, para que el cancel() anterior no se lleve esta lectura
  paso = setTimeout(empezar, 60)
  return parar
}

export type ControlLectura = {
  leyendo: boolean
  conVoz: boolean
  alTerminar: () => void
  alFallarVoz: (motivo: string) => void
}

/**
 * Lee un texto repartido en bloques y lo va subrayando. Al pausar se queda en
 * la palabra por la que iba. Devuelve una función que pinta cada bloque.
 */
export function useLectura(
  quien: Hablante,
  bloques: string[],
  { leyendo, conVoz, alTerminar, alFallarVoz }: ControlLectura
) {
  const [posicion, setPosicion] = useState(-1)
  const actual = useRef<HTMLSpanElement>(null)
  const voz = conVoz ? quien : undefined
  const frases = separarFrases(bloques)

  const empezar = useEffectEvent(() =>
    leer({
      frases,
      desde: posicion,
      voz,
      alLlegarA: setPosicion,
      alTerminar: () => {
        setPosicion(Infinity)
        alTerminar()
      },
      alFallarVoz,
    })
  )

  useEffect(() => {
    if (!leyendo) return
    const parar = empezar()
    // Si no, la voz sigue sonando al recargar la página
    addEventListener("pagehide", parar)
    return () => {
      removeEventListener("pagehide", parar)
      parar()
    }
  }, [leyendo, voz])

  // Al empezar una frase que no se ve, la página baja hasta ella
  const empiezaFrase = frases.some((f) => f.inicio === posicion)
  useEffect(() => {
    if (!leyendo || !empiezaFrase || !actual.current) return
    const { top, bottom } = actual.current.getBoundingClientRect()
    if (top > innerHeight * 0.15 && bottom < innerHeight * 0.9) return
    const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches
    actual.current.scrollIntoView({
      block: "center",
      behavior: quieto ? "auto" : "smooth",
    })
  }, [leyendo, empiezaFrase, posicion])

  return function pintar(bloque: number) {
    const inicio = bloques
      .slice(0, bloque)
      .reduce((total, b) => total + separarPalabras(b).length, 0)
    return (
      <span>
        {separarPalabras(bloques[bloque]).map((palabra, i) => (
          <span
            key={i}
            ref={inicio + i === posicion ? actual : undefined}
            className={
              inicio + i === posicion
                ? "palabra leida actual"
                : inicio + i < posicion
                  ? "palabra leida"
                  : "palabra"
            }
          >
            {palabra}
          </span>
        ))}
      </span>
    )
  }
}
