import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/debate/route"
import { PERFILES, type PerfilId } from "@/lib/debate"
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
}

type Llamada = { url: string; cuerpo: Record<string, unknown> }
let llamadas: Llamada[]
let fallo: ((url: string) => Response | Error | undefined) | undefined
let salidaOllama: string
let marca: string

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
  marca = ""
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
          { content: [{ type: "output_text", text: `texto-${n}${marca}` }] },
        ],
      })
    }
    if (url.includes("mistral")) {
      return Response.json({ choices: [{ message: { content: `texto-${n}` } }] })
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
    expect(json.turnos.map((t: { hablante: string }) => t.hablante)).toEqual([
      "openai",
      "mistral",
      "openai",
      "mistral",
    ])
    expect(json.sintesis).toMatchObject({ hablante: "deepseek", ...sintesis })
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

describe("gestos", () => {
  it.each([
    ["\n[gesto: enfado]", "enfado"],
    [" [Gesto: Ironía].", "ironia"],
    ["\n**[gesto: acuerdo]**", "acuerdo"],
    ["\n[gesto: bailar]", "examen"],
    ["\n[gesto: constructor]", "examen"],
    ["", "examen"],
  ])("separa %j del texto", async (m, gesto) => {
    marca = m
    const { json } = await enviar(valida)
    expect(json.turnos[0]).toMatchObject({ texto: "texto-1", gesto })
    expect(llamadas[2].cuerpo.input).not.toMatch(/gesto/i)
  })

  it.each([
    [" [reflexión]", "texto-1", "reflexion"],
    [" **[enfado]**", "texto-1", "enfado"],
    [" [sic]", "texto-1 [sic]", "examen"],
  ])("entiende la marca sin la palabra gesto: %j", async (m, texto, gesto) => {
    marca = m
    const { json } = await enviar(valida)
    expect(json.turnos[0]).toMatchObject({ texto, gesto })
  })

  it("quita los asteriscos de Markdown sin tocar las operaciones", async () => {
    marca = " y *esto* o **lo otro**, pero 2*3*4 no"
    const { json } = await enviar(valida)
    expect(json.turnos[0].texto).toBe("texto-1 y esto o lo otro, pero 2*3*4 no")
  })

  it("no ofrece a cada modelo el gesto que ya ha usado", async () => {
    marca = " [gesto: enfado]"
    await enviar(valida)
    expect(llamadas[0].cuerpo.instructions).toContain("enfado (")
    expect(llamadas[0].cuerpo.instructions).not.toContain("desacuerdo (")
    expect(llamadas[2].cuerpo.instructions).not.toContain("enfado (")
    expect(JSON.stringify(llamadas[1].cuerpo.messages)).toContain("enfado (")
  })

  it("una respuesta con solo el gesto no vale como intervención", async () => {
    fallo = (u) =>
      u.includes("mistral")
        ? Response.json({ choices: [{ message: { content: "[gesto: duda]" } }] })
        : undefined
    const { estado, json } = await enviar(valida)
    expect(estado).toBe(502)
    expect(json.error).toMatchObject({ codigo: "respuesta_invalida", proveedor: "mistral" })
  })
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
