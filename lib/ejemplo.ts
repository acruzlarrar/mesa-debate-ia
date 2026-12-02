import {
  EXPRESIONES,
  NOMBRE_DE,
  type Configuracion,
  type ExpresionId,
  type Hablante,
  type Turno,
} from "./debate"

const TEXTOS: Record<ExpresionId, string> = {
  idle: "Empiezo con calma: los robots también descansamos entre pregunta y pregunta.",
  bored: "Llevamos tres rondas con lo mismo y nadie propone nada nuevo. Qué aburrimiento.",
  "waiting-spin": "Espero tu respuesta. Mientras tanto, le doy vueltas a la idea.",
  "waiting-wrap": "Sigo esperando. Si miras hacia un lado, me asomo por el otro.",
  "waiting-wave": "¿Ya lo tienes? Cuento las olas mientras decides: una, dos, tres.",
  input: "Voy tomando nota de todo: primero la pausa, después el trabajo y al final el repaso.",
  affirm: "Sí, en eso te doy la razón: una pausa corta ayuda a concentrarse.",
  success: "¡Conseguido! Ya tenemos una propuesta que convence a las dos partes.",
  failure: "Me he equivocado en el cálculo, así que retiro ese argumento.",
  wary: "La propuesta es interesante, pero ¿qué evidencias tenemos de que funciona en grupos grandes?",
  inspect: "Miremos las condiciones con lupa: cuántos minutos, cuántas veces y a qué hora.",
  observe: "Espera, que me acerco a leer la letra pequeña. Aquí hay algo que nadie había visto.",
  think: "Déjame pensar. Si el recreo es más largo, ¿qué quitamos del horario?",
  ponder: "Hay razones a favor y razones en contra, y conviene sopesarlas despacio.",
  bow: "Gracias por explicarlo tan bien. Te cedo la palabra con mucho gusto.",
  angry: "¡Eso no es justo! Nadie ha preguntado a quienes tienen que cumplir la norma.",
  refuse: "No. Una prohibición total no resuelve el problema, solo lo esconde.",
  shake: "Prefiero mirar hacia otro lado antes que aceptar esa comparación.",
  surprise: "¿Cómo? ¿Que los robots necesitan recreo? ¡Eso sí que no lo esperaba!",
  love: "Me encanta esa idea: pensar primero en las personas siempre merece un corazón.",
  wink: "Dicen que los robots no tenemos sentido del humor. Tú y yo sabemos que sí.",
  smug: "No es por presumir, pero ese argumento me ha quedado redondo.",
  bounce: "¡Recreo, recreo! Es pensar en esta idea y ponerme a dar botes.",
  "smug-bounce": "Ya lo decía yo. Dos saltitos para celebrar que tenía razón.",
  dizzy: "Primero que sí, luego que no, después que depende… Tantas vueltas me marean.",
  random: "Si no hay forma de decidirlo, lo echamos a suertes. ¡Que gire la ruleta!",
  sleep: "Se ha hecho tarde. Cierro los ojos un momento mientras terminas.",
  wake: "¡Ya estoy! Me he despertado justo a tiempo para la conclusión.",
}

const LOS_TRES: Hablante[] = ["openai", "mistral", "deepseek"]

/**
 * Debate inventado con un turno por expresión. Con «todos» se reparten entre
 * los tres robots; si no, las 28 las hace el que se indique.
 */
export function crearEjemplo(
  perfiles: Configuracion["perfiles"]
): Record<"todos" | Hablante, Turno[]> {
  const turnosDe = (quien?: Hablante) =>
    (Object.keys(EXPRESIONES) as ExpresionId[]).map((expresion, i): Turno => {
      const modelo = quien ?? LOS_TRES[i % LOS_TRES.length]
      return {
        orden: i + 1,
        modelo,
        nombre: NOMBRE_DE[modelo],
        ...(modelo !== "deepseek" && { personalidad: perfiles[modelo] }),
        version: "ejemplo",
        texto: TEXTOS[expresion],
        expresion,
      }
    })
  return {
    todos: turnosDe(),
    openai: turnosDe("openai"),
    mistral: turnosDe("mistral"),
    deepseek: turnosDe("deepseek"),
  }
}
