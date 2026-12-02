import type { RespuestaDebate, Turno } from "@/lib/debate"
import { celebrarDebate } from "@/lib/server/debate"
import { ErrorDebate } from "@/lib/server/errores"
import { validarConfiguracion } from "@/lib/server/validar"

// Segundos que Vercel deja trabajar a la función
export const maxDuration = 300

export async function POST(request: Request) {
  const id = crypto.randomUUID().slice(0, 8)
  const turnos: Turno[] = []

  try {
    const cuerpo: unknown = await request.json().catch(() => {
      throw new ErrorDebate(
        "entrada_invalida",
        null,
        "El cuerpo de la petición no es un JSON válido."
      )
    })
    const config = validarConfiguracion(cuerpo)
    const sintesis = await celebrarDebate(id, config, turnos, request.signal)
    return Response.json({
      ok: true,
      id,
      pregunta: config.pregunta,
      turnos,
      sintesis,
    } satisfies RespuestaDebate)
  } catch (e) {
    const error =
      e instanceof ErrorDebate
        ? e
        : new ErrorDebate("error_interno", null, "Error interno del servidor.")
    if (e !== error) console.error(`[debate ${id}] error inesperado`, e)
    else if (error.codigo === "entrada_invalida") {
      console.warn(
        `[debate ${id}] petición rechazada sin llamar a los modelos: ${error.message}`
      )
    } else if (error.codigo === "configuracion") {
      console.error(`[debate ${id}] configuración: ${error.message}`)
    }
    return Response.json(
      {
        ok: false,
        id,
        error: {
          codigo: error.codigo,
          proveedor: error.proveedor,
          mensaje: error.message,
        },
        turnos,
      } satisfies RespuestaDebate,
      { status: error.estado }
    )
  }
}
