import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/debate/route"
import { EXPRESIONES, PERFILES, type PerfilId } from "@/lib/debate"
import { crearEjemplo } from "@/lib/ejemplo"
import { INSTRUCCIONES } from "@/lib/server/perfiles"

const CLAVES = { openai: "sk-secreta-openai", mistral: "secreta-mistral" }
const valida = {
  pregunta: "¿Debería haber deberes?",
  perfiles: { openai: "analitica", mistral: "esceptica" },
}
const sintesis = {
  acuerdos: ["a"],
  desacuerdos: ["b"],
  cuestionAbierta: "¿c?",
  expresion: "success",
}

type Llamada = { url: string; cuerpo: Record<string, unknown> }
let llamadas: Llamada[]
let fallo: ((url: string) => Response | Error | undefined) | undefined
let salidaOllama: string
let intervencion: (n: number) => string

const enviar = async (cuerpo: unknown) => {
  const res = await POST(
    new Request("http://x/api/debate", {
      method: "POST",
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    })
  )
  return { estado: res.status, json: await res.json() }
}

beforeEach(() => {
  llamadas = []
  fallo = undefined
  intervencion = (n) => JSON.stringify({ texto: `texto-${n}`, expresion: "wary" })
  salidaOllama = JSON.stringify(sintesis)
  vi.stubEnv("OPENAI_API_KEY", CLAVES.openai)
  vi.stubEnv("MISTRAL_API_KEY", CLAVES.mistral)
  for (const m of ["log", "warn", "error"] as const) {
    vi.spyOn(console, m).mockImplementation(() => {})
  }
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    llamadas.push({ url, cuerpo: JSON.parse(init.body as string) })
    const n = llamadas.length
    const f = fallo?.(url)
    if (f instanceof Error) throw f
    if (f) return f
    if (url.includes("openai")) {
      return Response.json({
        output: [
          { type: "reasoning" },
          { content: [{ type: "output_text", text: intervencion(n) }] },
        ],
      })
    }
    if (url.includes("mistral")) {
      return Response.json({ choices: [{ message: { content: intervencion(n) } }] })
    }
    return Response.json({ response: salidaOllama })
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("validación", () => {
  it.each([
    ["pregunta vacía", { ...valida, pregunta: "" }],
    ["pregunta con solo espacios", { ...valida, pregunta: "   " }],
    ["pregunta demasiado larga", { ...valida, pregunta: "x".repeat(501) }],
    ["perfil desconocido", { ...valida, perfiles: { openai: "pirata", mistral: "esceptica" } }],
    ["perfil heredado de Object", { ...valida, perfiles: { openai: "toString", mistral: "esceptica" } }],
    ["falta un perfil", { ...valida, perfiles: { openai: "analitica" } }],
    ["sin perfiles", { pregunta: "hola" }],
    ["cuerpo null", null],
    ["JSON roto", "{"],
  ])("rechaza %s sin llamar a los modelos", async (_, cuerpo) => {
    const { estado, json } = await enviar(cuerpo)
    expect(estado).toBe(400)
    expect(json.error.codigo).toBe("entrada_invalida")
    expect(llamadas).toHaveLength(0)
  })
})

describe("debate completo", () => {
  it("alterna OpenAI y Mistral y termina con la moderadora", async () => {
    const { estado, json } = await enviar(valida)
    expect(estado).toBe(200)
    expect(json.turnos.map((t: { modelo: string }) => t.modelo)).toEqual([
      "openai",
      "mistral",
      "openai",
      "mistral",
    ])
    expect(json.sintesis).toMatchObject({ modelo: "deepseek", ...sintesis })
    expect(llamadas.map((l) => new URL(l.url).host)).toEqual([
      "api.openai.com",
      "api.mistral.ai",
      "api.openai.com",
      "api.mistral.ai",
      "127.0.0.1:11434",
    ])
  })

  it("cada modelo recibe su perfil y lo que ha dicho el otro", async () => {
    await enviar(valida)
    expect(llamadas[0].cuerpo.instructions).toContain("analítica")
    const mensajes = JSON.stringify(llamadas[1].cuerpo.messages)
    expect(mensajes).toContain("escéptica")
    expect(mensajes).toContain("texto-1")
    expect(llamadas[2].cuerpo.input).toContain("texto-2")
    const moderadora = llamadas[4].cuerpo.prompt
    for (const n of [1, 2, 3, 4]) expect(moderadora).toContain(`texto-${n}`)
  })
})

describe("acuerdos", () => {
  it("se piden solo en la última intervención de cada uno", async () => {
    await enviar(valida)
    const pide = llamadas.slice(0, 4).map((l) => JSON.stringify(l.cuerpo).includes("Es tu última intervención"))
    expect(pide).toEqual([false, false, true, true])
  })

  it.each([
    ["Estoy de acuerdo con Mistral en que hay que definirlo.", 1],
    ["No estoy de acuerdo con Mistral.", 0],
    ["No comparto nada.", 0],
  ])("%s: la síntesis exige al menos %i", async (texto, minimo) => {
    intervencion = () => JSON.stringify({ texto, expresion: "think" })
    await enviar(valida)
    expect(llamadas[4].cuerpo.format).toMatchObject({
      properties: { acuerdos: { minItems: minimo } },
    })
  })
})

describe("personalidades", () => {
  it.each(Object.keys(PERFILES))("%s llega solo a quien la tiene", async (perfil) => {
    await enviar({ ...valida, perfiles: { openai: perfil, mistral: "esceptica" } })
    const instrucciones = INSTRUCCIONES[perfil as PerfilId]
    expect(llamadas[0].cuerpo.instructions).toContain(instrucciones)
    expect(llamadas[2].cuerpo.instructions).toContain(instrucciones)
    const mistral = JSON.stringify(llamadas[1].cuerpo.messages)
    expect(mistral).toContain(INSTRUCCIONES.esceptica)
    if (perfil !== "esceptica") expect(mistral).not.toContain(instrucciones)
  })
})

describe("expresiones", () => {
  it("el servidor añade el modelo y la personalidad a lo que genera cada uno", async () => {
    // Aunque el modelo diga ser otro
    intervencion = (n) =>
      JSON.stringify({ texto: `texto-${n}`, expresion: "wary", modelo: "deepseek" })
    const { json } = await enviar(valida)
    expect(json.turnos[1]).toEqual({
      orden: 2,
      modelo: "mistral",
      nombre: "Mistral",
      personalidad: "esceptica",
      version: "mistral-small-latest",
      texto: "texto-2",
      expresion: "wary",
    })
  })

  it.each(Object.keys(EXPRESIONES))("acepta %s", async (expresion) => {
    intervencion = () => JSON.stringify({ texto: "hola", expresion })
    salidaOllama = JSON.stringify({ ...sintesis, expresion })
    const { json } = await enviar(valida)
    expect(json.turnos[0]).toMatchObject({ texto: "hola", expresion })
    expect(json.sintesis.expresion).toBe(expresion)
  })

  it.each([
    ["falta", {}],
    ["es desconocida", { expresion: "bailar" }],
    ["es heredada de Object", { expresion: "constructor" }],
    ["no es un texto", { expresion: 7 }],
    ["es null", { expresion: null }],
  ])("si %s, conserva el texto y usa idle", async (_, campo) => {
    intervencion = () => JSON.stringify({ texto: "hola", ...campo })
    salidaOllama = JSON.stringify({ ...sintesis, expresion: undefined, ...campo })
    const { estado, json } = await enviar(valida)
    expect(estado).toBe(200)
    expect(json.turnos[0]).toMatchObject({ texto: "hola", expresion: "idle" })
    expect(json.sintesis).toMatchObject({ ...sintesis, expresion: "idle" })
  })

  it.each([
    ["sin JSON", "hola", "idle"],
    ["en un bloque de código", '```json\n{"texto":"hola","expresion":"bow"}\n```', "bow"],
  ])("entiende una respuesta %s", async (_, respuesta, expresion) => {
    intervencion = () => respuesta
    const { json } = await enviar(valida)
    expect(json.turnos[0]).toMatchObject({ texto: "hola", expresion })
  })

  it.each([
    ["sin texto", '{"expresion":"wary"}'],
    ["con el texto vacío", '{"texto":" ","expresion":"wary"}'],
    ["cortada", '{"texto":"hol'],
    ["que es una lista", "[]"],
  ])("una respuesta %s no vale como intervención", async (_, respuesta) => {
    intervencion = () => respuesta
    const { estado, json } = await enviar(valida)
    expect(estado).toBe(502)
    expect(json.error).toMatchObject({ codigo: "respuesta_invalida", proveedor: "openai" })
  })

  it("los tres modelos reciben el catálogo completo", async () => {
    await enviar(valida)
    const catalogo = Object.keys(EXPRESIONES)
    expect(catalogo).toHaveLength(28)
    const [openai, mistral, , , ollama] = llamadas.map((l) => l.cuerpo) as {
      text: { format: { schema: Esquema } }
      response_format: { json_schema: { schema: Esquema } }
      format: Esquema
      instructions: string
      prompt: string
    }[]
    type Esquema = { properties: { expresion: { enum: string[] } } }
    for (const esquema of [
      openai.text.format.schema,
      mistral.response_format.json_schema.schema,
      ollama.format,
    ]) {
      expect(esquema.properties.expresion.enum).toEqual(catalogo)
    }
    for (const id of catalogo) {
      expect(openai.instructions).toContain(`${id} (`)
      expect(ollama.prompt).toContain(`${id} (`)
    }
  })

  it("quita los asteriscos de Markdown sin tocar las operaciones", async () => {
    intervencion = () =>
      JSON.stringify({ texto: "Y *esto* o **lo otro**, pero 2*3*4 no", expresion: "wary" })
    const { json } = await enviar(valida)
    expect(json.turnos[0].texto).toBe("Y esto o lo otro, pero 2*3*4 no")
  })
})

describe("debate de ejemplo", () => {
  const ejemplo = crearEjemplo({ openai: "analitica", mistral: "esceptica" })

  it.each(["todos", "openai", "mistral", "deepseek"] as const)(
    "%s: un turno por cada una de las 28 expresiones",
    (quien) => {
      expect(ejemplo[quien].map((t) => t.expresion)).toEqual(Object.keys(EXPRESIONES))
      expect(new Set(ejemplo[quien].map((t) => t.modelo))).toEqual(
        new Set(quien === "todos" ? ["openai", "mistral", "deepseek"] : [quien])
      )
    }
  )
})

describe("fallos de integración", () => {
  it("Ollama apagado: 503 y conserva las intervenciones", async () => {
    fallo = (u) => (u.includes("11434") ? new TypeError("fetch failed") : undefined)
    const { estado, json } = await enviar(valida)
    expect(estado).toBe(503)
    expect(json.error).toMatchObject({ codigo: "no_disponible", proveedor: "ollama" })
    expect(json.turnos).toHaveLength(4)
  })

  it.each([
    [530, 503, "no_disponible"],
    [524, 504, "tiempo_agotado"],
    [401, 502, "error_proveedor"],
  ])("el túnel de Ollama devuelve %i: %i", async (http, esperado, codigo) => {
    fallo = (u) =>
      u.includes("11434") ? new Response("error", { status: http }) : undefined
    const { estado, json } = await enviar(valida)
    expect(estado).toBe(esperado)
    expect(json.error).toMatchObject({ codigo, proveedor: "ollama" })
  })

  it.each(["openai", "mistral"])("%s devuelve un error HTTP: 502", async (p) => {
    fallo = (u) =>
      u.includes(p)
        ? Response.json({ error: `clave ${CLAVES.openai}` }, { status: 401 })
        : undefined
    const { estado, json } = await enviar(valida)
    expect(estado).toBe(502)
    expect(json.error).toMatchObject({ codigo: "error_proveedor", proveedor: p })
    expect(JSON.stringify(json)).not.toContain("secreta")
  })

  it("tiempo agotado: 504", async () => {
    vi.stubEnv("TIMEOUT_API_MS", "20")
    vi.stubGlobal(
      "fetch",
      (_: string, { signal }: RequestInit) =>
        new Promise((_, rechazar) =>
          signal!.addEventListener("abort", () => rechazar(signal!.reason))
        )
    )
    const { estado, json } = await enviar(valida)
    expect(estado).toBe(504)
    expect(json.error).toMatchObject({ codigo: "tiempo_agotado", proveedor: "openai" })
  })

  it("síntesis vacía una vez: reintenta y completa el debate", async () => {
    let vez = 0
    fallo = (u) =>
      u.includes("11434") && ++vez === 1
        ? Response.json({ response: "" })
        : undefined
    const { estado, json } = await enviar(valida)
    expect(estado).toBe(200)
    expect(json.sintesis).toMatchObject(sintesis)
    expect(llamadas).toHaveLength(6)
  })

  it("síntesis con formato incorrecto dos veces: 502", async () => {
    salidaOllama = '{"acuerdos": "no es una lista"}'
    const { estado, json } = await enviar(valida)
    expect(estado).toBe(502)
    expect(json.error).toMatchObject({ codigo: "respuesta_invalida", proveedor: "ollama" })
    expect(llamadas).toHaveLength(6)
  })

  it("falta una clave: avisa sin gastar llamadas", async () => {
    vi.stubEnv("MISTRAL_API_KEY", "")
    const { estado, json } = await enviar(valida)
    expect(estado).toBe(500)
    expect(json.error).toMatchObject({ codigo: "configuracion", proveedor: "mistral" })
    expect(llamadas).toHaveLength(0)
  })

  it.each([
    ["OPENAI_API_KEY", "openai", "sk-secreta\nOTRA=1"],
    ["MISTRAL_API_KEY", "mistral", "••••••"],
    ["OLLAMA_TOKEN", "ollama", "secreta con espacios"],
  ])("%s mal copiada: lo dice sin mostrarla", async (variable, proveedor, valor) => {
    vi.stubEnv(variable, valor)
    const { estado, json } = await enviar(valida)
    expect(estado).toBe(500)
    expect(json.error).toMatchObject({ codigo: "configuracion", proveedor })
    expect(json.error.mensaje).toContain("mal copiad")
    expect(JSON.stringify(json)).not.toContain("secreta")
    expect(llamadas).toHaveLength(0)
  })

  it("ignora los espacios y la barra final que se cuelan al pegar", async () => {
    vi.stubEnv("OPENAI_API_KEY", `${CLAVES.openai}\n`)
    vi.stubEnv("OLLAMA_URL", " https://tunel.example/ \n")
    const { estado } = await enviar(valida)
    expect(estado).toBe(200)
    expect(llamadas[4].url).toBe("https://tunel.example/api/generate")
  })

  it("el registro no contiene claves", async () => {
    await enviar(valida)
    const registro = JSON.stringify(vi.mocked(console.log).mock.calls)
    expect(registro).toContain("ollama")
    expect(registro).not.toContain("secreta")
  })
})
