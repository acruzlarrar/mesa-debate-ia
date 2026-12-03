import "server-only"

import {
  NOMBRES,
  PERFILES,
  type Configuracion,
  type ExpresionId,
  type Participante,
  type Proveedor,
  type Sintesis,
  type Turno,
} from "@/lib/debate"
import { ErrorDebate } from "./errores"
import {
  CATALOGO,
  ESQUEMA_INTERVENCION,
  instruccionExpresion,
  leerIntervencion,
  validarExpresion,
} from "./expresiones"
import { INSTRUCCIONES } from "./perfiles"
import {
  comprobarClaves,
  modeloDe,
  pedirA,
  pedirAOllama,
  respuestaInvalida,
} from "./proveedores"

// Dos rondas: así cada modelo contesta al menos una vez a lo que ha dicho el otro
const ORDEN: Participante[] = ["openai", "mistral", "openai", "mistral"]
const TOTAL_LLAMADAS = ORDEN.length + 1

// Los límites evitan que el modelo encadene frases sin fin
const FRASE = { type: "string", maxLength: 400 }
const LISTA = { type: "array", maxItems: 3, items: FRASE }
const ESQUEMA_SINTESIS = {
  type: "object",
  properties: {
    acuerdos: LISTA,
    desacuerdos: LISTA,
    cuestionAbierta: FRASE,
    expresion: { type: "string", enum: CATALOGO },
  },
  required: ["acuerdos", "desacuerdos", "cuestionAbierta", "expresion"],
}

const transcribir = (turnos: Turno[]) =>
  turnos
    .map((t) => {
      const perfil = t.personalidad ? ` (${PERFILES[t.personalidad].nombre})` : ""
      return `${t.nombre}${perfil}:\n${t.texto}`
    })
    .join("\n\n")

function instruccionesDe(
  hablante: Participante,
  config: Configuracion,
  turnos: Turno[]
) {
  const rival = hablante === "openai" ? "mistral" : "openai"
  return [
    INSTRUCCIONES[config.perfiles[hablante]],
    `Participas como ${NOMBRES[hablante]} en un debate con ${NOMBRES[rival]}.`,
    "Mantén tu personalidad en todo momento. Responde en español, en un máximo de 100 palabras, en texto corrido, sin listas, sin Markdown y sin escribir tu nombre al principio.",
    "No inventes estudios, experimentos, porcentajes ni citas, tampoco presentándolos como hipotéticos. Si te falta un dato, dilo. Los ejemplos tienen que ser situaciones cotidianas, sin resultados numéricos.",
    "Contesta con un JSON con los campos texto (tu intervención) y expresion.",
    instruccionExpresion(
      turnos.filter((t) => t.modelo === hablante).map((t) => t.expresion)
    ),
  ].join("\n")
}

function entradaDe(pregunta: string, turnos: Turno[]) {
  const ultimo = turnos.at(-1)
  if (!ultimo) {
    return `Pregunta del debate: ${pregunta}\n\nAbres el debate: expón tu postura.`
  }
  return `Pregunta del debate: ${pregunta}\n\nIntervenciones hasta ahora:\n\n${transcribir(turnos)}\n\nTe toca: responde a un argumento concreto de la última intervención de ${ultimo.nombre} y aporta algo nuevo.`
}

/** Registra cada llamada sin incluir claves, cabeceras ni textos. */
async function registrar<T extends { expresion: ExpresionId }>(
  id: string,
  numero: number,
  proveedor: Proveedor,
  detalle: string,
  llamada: () => Promise<T>
) {
  const etiqueta = `[debate ${id}] ${numero}/${TOTAL_LLAMADAS} ${proveedor}`
  const inicio = performance.now()
  const segundos = () => ((performance.now() - inicio) / 1000).toFixed(1)
  console.log(`${etiqueta} -> modelo=${modeloDe(proveedor)} ${detalle}`)
  try {
    const resultado = await llamada()
    console.log(
      `${etiqueta} <- OK en ${segundos()} s expresion=${resultado.expresion}`
    )
    return resultado
  } catch (e) {
    const codigo = e instanceof ErrorDebate ? e.codigo : "error_interno"
    console.error(`${etiqueta} <- FALLO ${codigo} en ${segundos()} s`)
    throw e
  }
}

const esListaDeTextos = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string")

function leerSintesis(texto: string): Sintesis {
  let datos: Partial<Sintesis> | null
  try {
    datos = JSON.parse(texto)
  } catch {
    throw respuestaInvalida("ollama")
  }
  if (
    !esListaDeTextos(datos?.acuerdos) ||
    !esListaDeTextos(datos.desacuerdos) ||
    typeof datos.cuestionAbierta !== "string" ||
    !datos.cuestionAbierta.trim()
  ) {
    throw respuestaInvalida("ollama")
  }
  return {
    modelo: "deepseek",
    rol: "moderadora",
    version: modeloDe("ollama"),
    acuerdos: datos.acuerdos,
    desacuerdos: datos.desacuerdos,
    cuestionAbierta: datos.cuestionAbierta.trim(),
    expresion: validarExpresion(datos.expresion),
  }
}

const INSTRUCCIONES_MODERADORA = [
  "Eres la moderadora neutral de un debate entre OpenAI y Mistral. Resume solo lo que aparece en las intervenciones, sin añadir argumentos tuyos ni tomar partido.",
  "Responde en español con un JSON que tenga: acuerdos (de 0 a 3 ideas que afirman los dos; si solo la defiende uno, no es un acuerdo), desacuerdos (de 1 a 3 puntos en los que chocan; cada uno es una afirmación con la forma «OpenAI defiende que…, mientras que Mistral defiende que…», nunca una pregunta ni una frase copiada del debate), cuestionAbierta (una sola pregunta breve sobre un punto concreto que ha surgido y queda sin resolver; no repitas la pregunta del debate) y expresion. Cada elemento es una única frase corta y completa. Si no hay acuerdos, deja esa lista vacía.",
  instruccionExpresion(),
].join("\n")

// Va al final de la entrada: con el resto de instrucciones, DeepSeek no la tiene en cuenta
const EXPRESION_FINAL =
  "Ahora escribe el JSON. Decide expresion por cómo ha acabado este debate concreto: success si han llegado a una solución común; affirm si uno le ha dado la razón al otro; refuse si ninguno ha cedido; wary si se han pedido pruebas que nadie ha dado; love si les han preocupado sobre todo las personas; wink si ha habido humor; surprise si ha salido una idea inesperada; dizzy si ha sido confuso."

function moderar(pregunta: string, turnos: Turno[], senal?: AbortSignal) {
  return pedirAOllama({
    instrucciones: INSTRUCCIONES_MODERADORA,
    entrada: `Pregunta del debate: ${pregunta}\n\nIntervenciones:\n\n${transcribir(turnos)}\n\n${EXPRESION_FINAL}`,
    esquema: ESQUEMA_SINTESIS,
    senal,
  }).then(leerSintesis)
}

/**
 * Coordina el debate completo. Va añadiendo las intervenciones a `turnos` para
 * que quien llama conserve las ya generadas si un proveedor falla a mitad.
 */
export async function celebrarDebate(
  id: string,
  config: Configuracion,
  turnos: Turno[],
  senal?: AbortSignal
): Promise<Sintesis> {
  comprobarClaves()

  for (const hablante of ORDEN) {
    const perfil = config.perfiles[hablante]
    const orden = turnos.length + 1
    const { texto, expresion } = await registrar(
      id,
      orden,
      hablante,
      `perfil=${perfil}`,
      async () =>
        leerIntervencion(
          hablante,
          await pedirA[hablante]({
            instrucciones: instruccionesDe(hablante, config, turnos),
            entrada: entradaDe(config.pregunta, turnos),
            esquema: ESQUEMA_INTERVENCION,
            senal,
          })
        )
    )
    turnos.push({
      orden,
      modelo: hablante,
      nombre: NOMBRES[hablante],
      personalidad: perfil,
      version: modeloDe(hablante),
      texto,
      expresion,
    })
  }

  const sintetizar = (detalle: string) =>
    registrar(id, TOTAL_LLAMADAS, "ollama", detalle, () =>
      moderar(config.pregunta, turnos, senal)
    )
  try {
    return await sintetizar("rol=moderadora")
  } catch (e) {
    // Una síntesis cortada o mal formada suele salir bien a la segunda
    if (!(e instanceof ErrorDebate) || e.codigo !== "respuesta_invalida") throw e
    return sintetizar("rol=moderadora reintento")
  }
}
