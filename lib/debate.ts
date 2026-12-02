// Datos y tipos compartidos por el navegador y el servidor.
// Las instrucciones de cada perfil NO están aquí: viven en lib/server/perfiles.ts.

export const PERFILES = {
  analitica: {
    nombre: "Analítica",
    descripcion: "Divide el problema en partes y explica los supuestos de su argumento.",
  },
  esceptica: {
    nombre: "Escéptica",
    descripcion: "Cuestiona las afirmaciones, pide evidencias y busca contraejemplos.",
  },
  pragmatica: {
    nombre: "Pragmática",
    descripcion: "Propone soluciones aplicables y explica cómo llevarlas a la práctica.",
  },
  creativa: {
    nombre: "Creativa",
    descripcion: "Explora alternativas poco habituales y las ilustra con ejemplos.",
  },
  empatica: {
    nombre: "Empática",
    descripcion: "Examina cómo afectaría cada decisión a las personas implicadas.",
  },
  estratega: {
    nombre: "Estratega",
    descripcion: "Compara las consecuencias a corto y largo plazo y establece prioridades.",
  },
  pedagogica: {
    nombre: "Pedagógica",
    descripcion: "Explica las ideas con ejemplos sencillos y preguntas que ayudan a entenderlas.",
  },
  conciliadora: {
    nombre: "Conciliadora",
    descripcion: "Busca puntos en común y propone acuerdos entre posturas distintas.",
  },
} as const

export type PerfilId = keyof typeof PERFILES

/**
 * Los 28 estados de BoopFace. La clave es el valor que devuelve el modelo y que
 * recibe avatar.play().
 */
export const EXPRESIONES = {
  idle: "Reposo",
  bored: "Aburrido",
  "waiting-spin": "Espera · giro",
  "waiting-wrap": "Espera · vuelta",
  "waiting-wave": "Espera · ola",
  input: "Escribiendo",
  affirm: "Asentir",
  success: "Éxito",
  failure: "Fallo",
  wary: "Recelo",
  inspect: "Examinar",
  observe: "Observar",
  think: "Pensar",
  ponder: "Cavilar",
  bow: "Reverencia",
  angry: "Enfado",
  refuse: "Negar",
  shake: "Apartar la vista",
  surprise: "Sorpresa",
  love: "Amor",
  wink: "Guiño",
  smug: "Presumido",
  bounce: "Rebote",
  "smug-bounce": "Rebote presumido",
  dizzy: "Mareo",
  random: "Azar",
  sleep: "Dormir",
  wake: "Despertar",
} as const

export type ExpresionId = keyof typeof EXPRESIONES

export const MAX_PREGUNTA = 500

export type Participante = "openai" | "mistral"
export type Hablante = Participante | "deepseek"
export type Proveedor = Participante | "ollama"

export const NOMBRES: Record<Proveedor, string> = {
  openai: "OpenAI",
  mistral: "Mistral",
  ollama: "DeepSeek (Ollama)",
}

/** Cómo se llama cada robot en la tarjeta. */
export const NOMBRE_DE: Record<Hablante, string> = {
  openai: "OpenAI",
  mistral: "Mistral",
  deepseek: "DeepSeek",
}

export type Configuracion = {
  pregunta: string
  perfiles: Record<Participante, PerfilId>
}

export type Turno = {
  orden: number
  /** Quién habla. Lo pone el servidor, no el modelo */
  modelo: Hablante
  nombre: string
  /** La moderadora no tiene; solo interviene así en el debate de ejemplo */
  personalidad?: PerfilId
  /** Versión del modelo, por ejemplo mistral-small-latest */
  version: string
  texto: string
  /** La ha elegido el modelo para esta intervención */
  expresion: ExpresionId
}

export type Sintesis = {
  modelo: "deepseek"
  rol: "moderadora"
  version: string
  acuerdos: string[]
  desacuerdos: string[]
  cuestionAbierta: string
  expresion: ExpresionId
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
