"use client"

import type { BoopFace, BoopFaceAction } from "boopface/lite"
import { useEffect, useRef, type HTMLAttributes, type Ref } from "react"

import type { GestoId, Participante, PerfilId } from "@/lib/debate"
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
      }
    }
  }
}

export type Hablante = Participante | "deepseek"

// Paleta de globals.css: BoopFace necesita los colores como atributos
export const COLORES: Record<Hablante, string> = {
  openai: "#ffafcc",
  mistral: "#a2d2ff",
  deepseek: "#cdb4db",
}
const TINTA = "#3a2749"

export const ACCIONES: Record<GestoId, BoopFaceAction> = {
  entusiasmo: "smug-bounce",
  orgullo: "smug",
  ironia: "wink",
  acuerdo: "affirm",
  empatia: "love",
  sorpresa: "surprise",
  duda: "wary",
  examen: "inspect",
  reflexion: "ponder",
  desacuerdo: "shake",
  enfado: "angry",
  confusion: "dizzy",
}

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
// Si alguien toca el robot, la acción a medias puede no terminar nunca
const MAXIMO_POR_ACCION = 9000

/**
 * Robot de BoopFace (https://boopface.com) con el color de quien habla. Repite
 * en bucle el gesto indicado seguido de los de su personalidad. Va sin skin:
 * las skins llevan brillos, y aquí el aspecto de dibujo lo dan los filtros de
 * trazo.tsx.
 */
export function Avatar({
  quien,
  perfil,
  accion,
  habla = false,
}: {
  quien: Hablante
  perfil?: PerfilId
  accion?: BoopFaceAction
  /** Empieza hablando un momento antes de entrar en el bucle */
  habla?: boolean
}) {
  const ref = useRef<BoopFace>(null)

  useEffect(() => {
    const avatar = ref.current
    const acciones = [
      ...(accion ? [accion] : []),
      ...(perfil ? CARACTER[perfil] : []),
    ]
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
      if (habla && activo) {
        avatar.play("speaking")
        await esperar(2000)
      }
      const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches
      for (let i = 0; activo; i = (i + 1) % acciones.length) {
        await Promise.race([
          avatar.play(acciones[i]),
          esperar(MAXIMO_POR_ACCION),
        ])
        if (quieto) return
        clearTimeout(reloj)
        if (activo) await esperar(PAUSA)
      }
    }
    animar(avatar)
    return () => {
      activo = false
      clearTimeout(reloj)
    }
  }, [perfil, accion, habla])

  return (
    <span className="robot" data-perfil={perfil} aria-hidden="true">
      <span className="avatar">
        <boop-face
          ref={ref}
          color={COLORES[quien]}
          eye-color={TINTA}
          auto-sleep="0"
        />
      </span>
      {perfil && <Accesorio perfil={perfil} />}
    </span>
  )
}
