"use client"

import type { BoopFace, BoopFaceAction } from "boopface/lite"
import { useEffect, useRef, type HTMLAttributes, type Ref } from "react"

import type { Hablante, PerfilId } from "@/lib/debate"
import { Accesorio } from "./accesorios"

declare module "react" {
  // React solo admite etiquetas propias declarándolas en este namespace
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      "boop-face": HTMLAttributes<HTMLElement> & {
        ref?: Ref<BoopFace>
        color?: string
        "eye-color"?: string
        "auto-sleep"?: string
        "wake-on"?: string
      }
    }
  }
}

// Paleta de globals.css: BoopFace necesita los colores como atributos
export const COLORES: Record<Hablante, string> = {
  openai: "#ffafcc",
  mistral: "#a2d2ff",
  deepseek: "#cdb4db",
}
const TINTA = "#3a2749"

/** Redondez de la cabeza, de 0 (cuadrada) a 100 (redonda). */
const FORMAS: Record<Hablante, number> = { openai: 100, mistral: 0, deepseek: 50 }

/** Lo que repite cada personalidad. El movimiento de cabeza va en globals.css. */
const CARACTER: Record<PerfilId, BoopFaceAction[]> = {
  analitica: ["inspect", "think"],
  esceptica: ["wary", "shake"],
  pragmatica: ["affirm", "success"],
  creativa: ["shape-wait", "bounce"],
  empatica: ["love", "bow"],
  estratega: ["ponder", "smug"],
  pedagogica: ["surprise", "affirm", "wink"],
  conciliadora: ["bow", "smug-bounce"],
}

const PAUSA = 450
const HABLANDO = 3500
const DORMIDO = 1800
// Si alguien toca el robot, la acción a medias puede no terminar nunca
const MAXIMO_POR_ACCION = 9000

/**
 * Robot de BoopFace (https://boopface.com). Cada modelo tiene su color, su forma
 * de cabeza y su acabado de cera. Va sin skin: las skins llevan brillos, y aquí
 * el aspecto de dibujo lo dan los filtros de trazo.tsx.
 *
 * Repite en bucle la acción indicada o, si no hay, las de la personalidad.
 */
export function Avatar({
  quien,
  perfil,
  accion,
  turno,
  hablando = false,
}: {
  quien: Hablante
  perfil?: PerfilId
  accion?: BoopFaceAction
  /** Al cambiar, vuelve a empezar la acción aunque sea la misma */
  turno?: string
  /** Se oye su voz: habla entre expresión y expresión */
  hablando?: boolean
}) {
  const ref = useRef<BoopFace>(null)

  useEffect(() => {
    const avatar = ref.current
    const acciones = accion ? [accion] : perfil ? CARACTER[perfil] : []
    if (!avatar || !acciones.length) return
    let activo = true
    let reloj: ReturnType<typeof setTimeout>
    const esperar = (ms: number) =>
      new Promise<void>((seguir) => {
        reloj = setTimeout(seguir, ms)
      })

    async function animar(avatar: BoopFace) {
      // Se carga aquí porque BoopFace solo existe en el navegador
      await import("boopface/lite")
      if (!activo) return
      avatar.setHeadRoundness(FORMAS[quien])
      const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches
      for (let i = 0; activo; i = (i + 1) % acciones.length) {
        // BoopFace solo despierta a quien está dormido
        if (acciones[i] === "wake") {
          avatar.play("sleep")
          await esperar(DORMIDO)
          if (!activo) return
        }
        await Promise.race([
          avatar.play(acciones[i]),
          esperar(MAXIMO_POR_ACCION),
        ])
        clearTimeout(reloj)
        if (quieto || !activo) return
        if (hablando) {
          avatar.play("speaking")
          await esperar(HABLANDO)
        } else if (acciones[i] === "idle") {
          return // el reposo no se repite: dura hasta la siguiente acción
        } else {
          await esperar(PAUSA)
        }
      }
    }
    animar(avatar)
    return () => {
      activo = false
      clearTimeout(reloj)
    }
  }, [quien, perfil, accion, turno, hablando])

  const accesorio = quien === "deepseek" ? "moderadora" : perfil
  return (
    <span
      className="robot"
      data-quien={quien}
      data-perfil={perfil}
      aria-hidden="true"
    >
      <span className="avatar">
        <boop-face
          ref={ref}
          color={COLORES[quien]}
          eye-color={TINTA}
          auto-sleep="0"
          // Si no, al mover el ratón se despierta en plena expresión
          wake-on="manual"
        />
      </span>
      {accesorio && <Accesorio de={accesorio} />}
    </span>
  )
}
