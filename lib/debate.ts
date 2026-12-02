// Datos y tipos compartidos por el navegador y el servidor.
// Las instrucciones de cada perfil NO están aquí: viven en lib/server/perfiles.ts.

export const PERFILES = {
  optimista: {
    nombre: "Optimista",
    descripcion: "Busca oportunidades y confía en el progreso",
  },
  esceptico: {
    nombre: "Escéptico",
    descripcion: "Duda de todo y pide pruebas",
  },
  pragmatico: {
    nombre: "Pragmático",
    descripcion: "Mira costes, plazos y qué se puede hacer mañana",
  },
  filosofo: {
    nombre: "Filósofo",
    descripcion: "Cuestiona los conceptos y las implicaciones éticas",
  },
} as const

export type PerfilId = keyof typeof PERFILES

export const MAX_PREGUNTA = 500

export type Participante = "openai" | "mistral"
export type Proveedor = Participante | "ollama"

export const NOMBRES: Record<Proveedor, string> = {
  openai: "OpenAI",
  mistral: "Mistral",
  ollama: "DeepSeek (Ollama)",
}

export type Configuracion = {
  pregunta: string
  perfiles: Record<Participante, PerfilId>
}

export type Turno = {
  orden: number
  hablante: Participante
  nombre: string
  perfil: PerfilId
  modelo: string
  texto: string
}

export type Sintesis = {
  hablante: "deepseek"
  rol: "moderadora"
  modelo: string
  acuerdos: string[]
  desacuerdos: string[]
  cuestionAbierta: string
}

export type CodigoError =
  | "entrada_invalida"
  | "configuracion"
  | "no_disponible"
  | "tiempo_agotado"
  | "error_proveedor"
  | "respuesta_invalida"
  | "error_interno"

export type RespuestaDebate =
  | {
      ok: true
      id: string
      pregunta: string
      turnos: Turno[]
      sintesis: Sintesis
    }
  | {
      ok: false
      id: string
      error: {
        codigo: CodigoError
        /** Qué parte ha fallado; null si no es culpa de ningún proveedor */
        proveedor: Proveedor | null
        mensaje: string
      }
      /** Intervenciones que sí se generaron antes del fallo */
      turnos: Turno[]
    }
