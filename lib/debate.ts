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

/** Gestos que puede elegir cada modelo para acompañar lo que dice. */
export const GESTOS = {
  entusiasmo: "Con entusiasmo",
  orgullo: "Con orgullo",
  ironia: "Con ironía",
  acuerdo: "Dando la razón",
  empatia: "Con empatía",
  sorpresa: "Con sorpresa",
  duda: "Con recelo",
  examen: "Examinando los datos",
  reflexion: "Pensándolo",
  desacuerdo: "En desacuerdo",
  enfado: "Con enfado",
  confusion: "Con confusión",
} as const

export type GestoId = keyof typeof GESTOS

/** Gesto de cada perfil, por si el modelo no elige ninguno válido. */
export const GESTO_DE_PERFIL: Record<PerfilId, GestoId> = {
  analitica: "examen",
  esceptica: "duda",
  pragmatica: "examen",
  creativa: "entusiasmo",
  empatica: "empatia",
  estratega: "reflexion",
  pedagogica: "entusiasmo",
  conciliadora: "acuerdo",
}

export const MAX_PREGUNTA = 500

export type Participante = "openai" | "mistral"
export type Hablante = Participante | "deepseek"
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
  /** Expresión que ha elegido el modelo para esta intervención */
  gesto: GestoId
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
