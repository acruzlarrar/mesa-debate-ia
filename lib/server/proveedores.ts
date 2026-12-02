import "server-only"

import { NOMBRES, type Participante, type Proveedor } from "@/lib/debate"
import { ErrorDebate } from "./errores"

export type Peticion = {
  instrucciones: string
  entrada: string
  /** JSON Schema de la respuesta */
  esquema: object
  /** Se cancela si el navegador corta la petición */
  senal?: AbortSignal
}

// Se leen en cada llamada para que no queden fijadas al compilar
const entorno = {
  modelo: (p: Proveedor) =>
    ({
      openai: process.env.OPENAI_MODEL || "gpt-5.4-mini",
      mistral: process.env.MISTRAL_MODEL || "mistral-small-latest",
      ollama: process.env.OLLAMA_MODEL || "deepseek-r1:8b",
    })[p],
  clave: (p: Participante) =>
    (p === "openai"
      ? process.env.OPENAI_API_KEY
      : process.env.MISTRAL_API_KEY
    )?.trim(),
  // Sin espacios ni barra final, que se cuelan al copiar la dirección
  ollamaUrl: () =>
    process.env.OLLAMA_URL?.trim().replace(/\/+$/, "") ||
    "http://127.0.0.1:11434",
  ollamaToken: () => process.env.OLLAMA_TOKEN?.trim(),
  timeout: (p: Proveedor) =>
    p === "ollama"
      ? Number(process.env.TIMEOUT_OLLAMA_MS) || 285_000
      : Number(process.env.TIMEOUT_API_MS) || 45_000,
}

export const modeloDe = entorno.modelo

// Con un salto de línea o «••••» pegados por error, fetch falla sin enviar nada
const malCopiada = (clave: string) => !/^[!-~]+$/.test(clave)

/** Falla antes de empezar si una clave falta o está mal, para no gastar llamadas. */
export function comprobarClaves() {
  for (const p of ["openai", "mistral"] as const) {
    const clave = entorno.clave(p)
    if (!clave || malCopiada(clave)) {
      throw new ErrorDebate(
        "configuracion",
        p,
        clave
          ? `La clave de ${NOMBRES[p]} está mal copiada en el entorno del servidor: contiene espacios, saltos de línea o símbolos.`
          : `Falta la clave de ${NOMBRES[p]} en el entorno del servidor.`
      )
    }
  }
  const token = entorno.ollamaToken()
  if (token && malCopiada(token)) {
    throw new ErrorDebate(
      "configuracion",
      "ollama",
      "OLLAMA_TOKEN está mal copiado en el entorno del servidor: contiene espacios, saltos de línea o símbolos."
    )
  }
}

const SIN_OLLAMA =
  "No se puede conectar con Ollama. Comprueba que está en marcha y, si se usa un túnel, que sigue abierto."

// Lo que devuelven el túnel o Cloudflare cuando no llegan a Ollama
const TUNEL_CAIDO = [502, 503, 530]

function mensajeHttp(proveedor: Proveedor, estado: number) {
  const nombre = NOMBRES[proveedor]
  if (proveedor === "ollama" && estado === 404) {
    return `Ollama no tiene descargado el modelo ${entorno.modelo("ollama")}.`
  }
  if (proveedor === "ollama" && TUNEL_CAIDO.includes(estado)) {
    return SIN_OLLAMA
  }
  if (estado === 401 || estado === 403) {
    return `${nombre} ha rechazado las credenciales del servidor.`
  }
  if (estado === 429) {
    return `${nombre} ha rechazado la petición por límite de uso o falta de saldo.`
  }
  return `${nombre} ha devuelto un error (HTTP ${estado}).`
}

/**
 * POST común a los tres proveedores. Traduce cualquier fallo a un ErrorDebate.
 * El cuerpo de los errores no se reenvía ni se registra: el de OpenAI, por
 * ejemplo, incluye parte de la clave.
 */
async function postJson(
  proveedor: Proveedor,
  url: string,
  cuerpo: unknown,
  { clave, senal }: { clave?: string; senal?: AbortSignal }
): Promise<unknown> {
  const limite = AbortSignal.timeout(entorno.timeout(proveedor))
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(clave && { Authorization: `Bearer ${clave}` }),
      },
      body: JSON.stringify(cuerpo),
      signal: senal ? AbortSignal.any([limite, senal]) : limite,
    })
    if (!res.ok) {
      throw new ErrorDebate(
        proveedor !== "ollama"
          ? "error_proveedor"
          : TUNEL_CAIDO.includes(res.status)
            ? "no_disponible"
            : res.status === 524 // Cloudflare corta a los 100 s
              ? "tiempo_agotado"
              : "error_proveedor",
        proveedor,
        mensajeHttp(proveedor, res.status)
      )
    }
    return await res.json()
  } catch (e) {
    if (e instanceof ErrorDebate) throw e
    if (limite.aborted) {
      throw new ErrorDebate(
        "tiempo_agotado",
        proveedor,
        `${NOMBRES[proveedor]} no ha respondido a tiempo.`
      )
    }
    if (e instanceof SyntaxError) throw respuestaInvalida(proveedor)
    throw new ErrorDebate(
      "no_disponible",
      proveedor,
      proveedor === "ollama"
        ? SIN_OLLAMA
        : `No se puede conectar con ${NOMBRES[proveedor]}.`
    )
  }
}

export function respuestaInvalida(proveedor: Proveedor) {
  return new ErrorDebate(
    "respuesta_invalida",
    proveedor,
    `${NOMBRES[proveedor]} ha devuelto una respuesta vacía o con un formato inesperado.`
  )
}

function exigirTexto(proveedor: Proveedor, texto: unknown) {
  if (typeof texto !== "string" || !texto.trim()) {
    throw respuestaInvalida(proveedor)
  }
  return texto.trim()
}

/** OpenAI: Responses API. */
async function pedirAOpenAI({ instrucciones, entrada, esquema, senal }: Peticion) {
  const datos = (await postJson(
    "openai",
    "https://api.openai.com/v1/responses",
    {
      model: entorno.modelo("openai"),
      instructions: instrucciones,
      input: entrada,
      max_output_tokens: 1500,
      text: {
        format: { type: "json_schema", name: "intervencion", strict: true, schema: esquema },
      },
      store: false,
    },
    { clave: entorno.clave("openai"), senal }
  )) as {
    output?: { content?: { type: string; text?: string }[] }[]
  } | null
  const texto = datos?.output
    ?.flatMap((item) => item.content ?? [])
    .filter((c) => c.type === "output_text")
    .map((c) => c.text)
    .join("")
  return exigirTexto("openai", texto)
}

/** Mistral: Chat Completions API. */
async function pedirAMistral({ instrucciones, entrada, esquema, senal }: Peticion) {
  const datos = (await postJson(
    "mistral",
    "https://api.mistral.ai/v1/chat/completions",
    {
      model: entorno.modelo("mistral"),
      messages: [
        { role: "system", content: instrucciones },
        { role: "user", content: entrada },
      ],
      max_tokens: 800,
      response_format: {
        type: "json_schema",
        json_schema: { name: "intervencion", strict: true, schema: esquema },
      },
    },
    { clave: entorno.clave("mistral"), senal }
  )) as { choices?: { message?: { content?: unknown } }[] } | null
  return exigirTexto("mistral", datos?.choices?.[0]?.message?.content)
}

export const pedirA: Record<Participante, (p: Peticion) => Promise<string>> = {
  openai: pedirAOpenAI,
  mistral: pedirAMistral,
}

// Las marcas de control de DeepSeek no deben llegar dentro de los textos
const sinMarcas = (texto: string) =>
  texto.replace(/<[|｜][^<>]*[|｜]>|<[/]?think>/g, "")

/**
 * DeepSeek en local mediante Ollama, con la salida limitada a un JSON Schema.
 *
 * deepseek-r1 razona antes de contestar y a menudo no para hasta agotar el
 * límite, y `think: false` no lo evita con este modelo. Por eso se usa el modo
 * `raw` con su plantilla y el bloque <think> ya cerrado: contesta directamente.
 */
export async function pedirAOllama({
  instrucciones,
  entrada,
  esquema,
  senal,
}: Peticion) {
  const datos = (await postJson(
    "ollama",
    `${entorno.ollamaUrl()}/api/generate`,
    {
      model: entorno.modelo("ollama"),
      stream: false,
      keep_alive: "30m", // cargar el modelo desde disco puede tardar minutos
      format: esquema,
      options: { temperature: 0.2, num_ctx: 8192, num_predict: 1500 },
      raw: true,
      prompt: `<｜begin▁of▁sentence｜>${sinMarcas(instrucciones)}<｜User｜>${sinMarcas(entrada)}<｜Assistant｜><think>\n\n</think>\n\n`,
    },
    // Solo hace falta si Ollama está detrás del túnel (scripts/tunel.mjs)
    { clave: entorno.ollamaToken(), senal }
  )) as { response?: unknown } | null
  return exigirTexto("ollama", datos?.response)
}
