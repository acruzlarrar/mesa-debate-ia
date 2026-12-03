// Publica Ollama en internet para que lo use la aplicación desplegada en Vercel.
// Vercel -> túnel de Cloudflare -> este filtro (pide OLLAMA_TOKEN) -> Ollama
// Uso: npm run tunel (con Ollama en marcha). Ctrl+C lo cierra.
import { spawn } from "node:child_process"
import { createHash, timingSafeEqual } from "node:crypto"
import { createServer } from "node:http"

const OLLAMA = "http://127.0.0.1:11434"
const PUERTO = 11435
const MAX_BYTES = 100_000
const MODELO = process.env.OLLAMA_MODEL || "deepseek-r1:8b"
const TOKEN = process.env.OLLAMA_TOKEN ?? ""

if (TOKEN.length < 32) {
  console.error("Falta OLLAMA_TOKEN en .env.local (32 caracteres como mínimo).")
  process.exit(1)
}

const huella = (texto) => createHash("sha256").update(texto).digest()
const ESPERADA = huella(`Bearer ${TOKEN}`)

const responder = (res, estado, datos) =>
  res
    .writeHead(estado, { "Content-Type": "application/json" })
    .end(typeof datos === "string" ? datos : JSON.stringify(datos))

const generar = (cuerpo, signal) =>
  fetch(`${OLLAMA}/api/generate`, { method: "POST", body: cuerpo, signal })

// Solo se deja pasar la llamada que usa la aplicación: nada de listar,
// descargar ni borrar modelos.
const filtro = createServer(async (req, res) => {
  if (!timingSafeEqual(huella(req.headers.authorization ?? ""), ESPERADA)) {
    console.warn("[túnel] petición rechazada: sin contraseña válida")
    return responder(res, 401, { error: "no autorizado" })
  }
  if (req.method !== "POST" || req.url !== "/api/generate") {
    return responder(res, 404, { error: "no disponible" })
  }
  const corte = new AbortController()
  res.on("close", () => corte.abort())
  const inicio = Date.now()
  try {
    const trozos = []
    let bytes = 0
    for await (const trozo of req) {
      bytes += trozo.length
      if (bytes > MAX_BYTES) {
        return responder(res, 413, { error: "petición demasiado grande" })
      }
      trozos.push(trozo)
    }
    const r = await generar(Buffer.concat(trozos), corte.signal)
    const texto = await r.text()
    console.log(`[túnel] HTTP ${r.status} en ${(Date.now() - inicio) / 1000} s`)
    responder(res, r.status, texto)
  } catch {
    if (corte.signal.aborted) return
    console.error("[túnel] Ollama no responde")
    responder(res, 503, { error: "Ollama no disponible" })
  }
})

// Cloudflare corta a los 100 s y cargar el modelo puede tardar más: se deja cargado
async function cargarModelo() {
  try {
    const r = await generar(
      JSON.stringify({
        model: MODELO,
        keep_alive: "30m",
        options: { num_ctx: 8192 },
      })
    )
    await r.text()
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return true
  } catch (e) {
    console.error(`[túnel] No se ha podido cargar ${MODELO} en Ollama: ${e.message}`)
    return false
  }
}

console.log(`Cargando ${MODELO}…`)
// Recién encendido el ordenador, la primera carga puede pasar de los 5 minutos
// que espera fetch. Ollama sigue cargando, así que se vuelve a intentar.
let cargado = false
for (let intento = 1; intento <= 3 && !cargado; intento++) {
  if (intento > 1) await new Promise((seguir) => setTimeout(seguir, 5000))
  cargado = await cargarModelo()
}
if (!cargado) process.exit(1)
setInterval(cargarModelo, 20 * 60_000)

filtro.on("error", (e) => {
  console.error(`No se puede abrir el puerto ${PUERTO}: ${e.message}`)
  process.exit(1)
})
filtro.listen(PUERTO, "127.0.0.1", () => {
  const tunel = spawn(
    process.env.CLOUDFLARED_PATH || "cloudflared",
    ["tunnel", "--no-autoupdate", "--url", `http://127.0.0.1:${PUERTO}`],
    { stdio: ["ignore", "ignore", "pipe"] }
  )
  let registro = ""
  let direccion
  tunel.stderr.on("data", (d) => {
    if (direccion) return
    registro += d
    direccion = registro.match(/https:[/][/][a-z0-9-]+[.]trycloudflare[.]com/)?.[0]
    if (direccion) {
      console.log(`Túnel abierto. En Vercel:
  OLLAMA_URL=${direccion}
  OLLAMA_TOKEN=(el mismo valor que en .env.local)
La dirección cambia cada vez que se abre el túnel.`)
    }
  })
  tunel.on("error", (e) => {
    console.error(`No se puede ejecutar cloudflared: ${e.message}`)
    process.exit(1)
  })
  tunel.on("exit", (codigo) => {
    console.error(`El túnel se ha cerrado (código ${codigo}).`)
    if (!direccion) console.error(registro)
    process.exit(1)
  })
  process.on("exit", () => tunel.kill())
  for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => process.exit(0))
})
