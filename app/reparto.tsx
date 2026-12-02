import { Tag, type TagProps } from "@plop-ui/react"
import type { BoopFaceAction } from "boopface/lite"

import { NOMBRE_DE, PERFILES, type Hablante, type PerfilId } from "@/lib/debate"
import { Avatar } from "./avatar"

// En globals.css, estos tonos de Plop UI son el rosa, el azul y el lila
export const TONOS: Record<Hablante, TagProps["tone"]> = {
  openai: "bubblegum",
  mistral: "mint",
  deepseek: "periwinkle",
}

// La moderadora, en medio de los dos que debaten
const SITIOS: Hablante[] = ["openai", "deepseek", "mistral"]

/**
 * Los tres robots con su nombre. Quien tiene el turno se ve más grande, con un
 * garabato detrás, y lo dice un texto: se distingue sin color ni movimiento.
 */
export function Reparto({
  personalidades,
  acciones,
  activo,
  turno,
  hablando,
}: {
  personalidades: Partial<Record<Hablante, PerfilId>>
  /** Los que no aparecen se quedan en reposo */
  acciones: Partial<Record<Hablante, BoopFaceAction>>
  activo?: Hablante
  /** Al cambiar, quien habla vuelve a hacer su expresión desde el principio */
  turno?: string
  hablando?: boolean
}) {
  return (
    <ul className="reparto">
      {SITIOS.map((quien) => {
        const perfil = personalidades[quien]
        return (
          <li
            key={quien}
            className={quien}
            aria-current={quien === activo || undefined}
          >
            <Avatar
              quien={quien}
              perfil={perfil}
              accion={acciones[quien] ?? "idle"}
              turno={quien === activo ? turno : undefined}
              hablando={quien === activo && hablando}
            />
            <Tag tone={TONOS[quien]} seed={quien} className="etiqueta">
              {NOMBRE_DE[quien]}
            </Tag>
            <span className="rol">
              {quien === "deepseek"
                ? "Moderadora"
                : perfil && PERFILES[perfil].nombre}
            </span>
            {quien === activo && <span className="en-turno">Tiene la palabra</span>}
          </li>
        )
      })}
    </ul>
  )
}
