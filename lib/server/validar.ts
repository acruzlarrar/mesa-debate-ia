import "server-only"

import {
  MAX_PREGUNTA,
  NOMBRES,
  PERFILES,
  type Configuracion,
  type Participante,
  type PerfilId,
} from "@/lib/debate"
import { ErrorDebate } from "./errores"

const esObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v)

const invalida = (mensaje: string) =>
  new ErrorDebate("entrada_invalida", null, mensaje)

function validarPerfil(perfiles: unknown, participante: Participante) {
  const perfil = esObjeto(perfiles) ? perfiles[participante] : undefined
  if (typeof perfil !== "string" || !Object.hasOwn(PERFILES, perfil)) {
    throw invalida(
      `Perfil desconocido para ${NOMBRES[participante]}. Valores permitidos: ${Object.keys(PERFILES).join(", ")}.`
    )
  }
  return perfil as PerfilId
}

/** Comprueba el cuerpo de la petición antes de contactar con ningún modelo. */
export function validarConfiguracion(cuerpo: unknown): Configuracion {
  if (!esObjeto(cuerpo)) {
    throw invalida("El cuerpo de la petición debe ser un objeto JSON.")
  }
  const pregunta =
    typeof cuerpo.pregunta === "string" ? cuerpo.pregunta.trim() : ""
  if (!pregunta) throw invalida("La pregunta no puede estar vacía.")
  if (pregunta.length > MAX_PREGUNTA) {
    throw invalida(`La pregunta no puede superar ${MAX_PREGUNTA} caracteres.`)
  }
  return {
    pregunta,
    perfiles: {
      openai: validarPerfil(cuerpo.perfiles, "openai"),
      mistral: validarPerfil(cuerpo.perfiles, "mistral"),
    },
  }
}
