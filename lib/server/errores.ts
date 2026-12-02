import "server-only"

import type { CodigoError, Proveedor } from "@/lib/debate"

const ESTADO_HTTP: Record<CodigoError, number> = {
  entrada_invalida: 400,
  configuracion: 500,
  error_interno: 500,
  error_proveedor: 502,
  respuesta_invalida: 502,
  no_disponible: 503,
  tiempo_agotado: 504,
}

/** Error controlado: su mensaje se puede enseñar al usuario tal cual. */
export class ErrorDebate extends Error {
  constructor(
    readonly codigo: CodigoError,
    readonly proveedor: Proveedor | null,
    mensaje: string
  ) {
    super(mensaje)
    this.name = "ErrorDebate"
  }

  get estado() {
    return ESTADO_HTTP[this.codigo]
  }
}
