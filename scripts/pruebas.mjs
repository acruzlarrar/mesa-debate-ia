// Ejecuta las pruebas de la entrega contra el servidor en marcha y guarda
// cada petición con su respuesta en evidencias/.
// Uso: node scripts/pruebas.mjs <debate|personalidades|afines|invalida|ollama-parado|ollama-recuperado>
import { mkdir, writeFile } from "node:fs/promises"

const URL_API = process.env.URL_API ?? "http://localhost:3000/api/debate"
const pregunta = "¿Debería prohibirse el uso de IA en las pruebas prácticas de programación?"
const base = { pregunta, perfiles: { openai: "analitica", mistral: "esceptica" } }
const debate = { peticion: base, estado: 200 }

const PRUEBAS = {
  debate: [debate],
  personalidades: [
    debate,
    // Solo cambia el perfil de OpenAI
    { peticion: { ...base, perfiles: { ...base.perfiles, openai: "creativa" } }, estado: 200 },
  ],
  // Dos personalidades que tienden a entenderse: otro tono y otras expresiones
  afines: [
    { peticion: { ...base, perfiles: { openai: "conciliadora", mistral: "pragmatica" } }, estado: 200 },
  ],
  invalida: [
    { peticion: { ...base, pregunta: "" }, estado: 400 },
    { peticion: { ...base, perfiles: { ...base.perfiles, openai: "pirata" } }, estado: 400 },
  ],
  "ollama-parado": [{ peticion: base, estado: 503 }],
  "ollama-recuperado": [debate],
}

const nombre = process.argv[2]
if (!Object.hasOwn(PRUEBAS, nombre ?? "")) {
  console.error(`Indica una prueba: ${Object.keys(PRUEBAS).join(", ")}`)
  process.exit(1)
}

const resultados = []
for (const { peticion, estado } of PRUEBAS[nombre]) {
  const res = await fetch(URL_API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(peticion),
  })
  const respuesta = await res.json()
  const correcta = res.status === estado
  if (!correcta) process.exitCode = 1
  console.log(`${correcta ? "OK   " : "FALLO"} HTTP ${res.status} (esperado ${estado}) id=${respuesta.id}`)
  console.log(JSON.stringify(respuesta, null, 2))
  resultados.push({ peticion, estadoHttp: res.status, respuesta })
}

// Solo se guardan como evidencia las pruebas que han salido como se esperaba
if (!process.exitCode) {
  await mkdir("evidencias", { recursive: true })
  await writeFile(`evidencias/${nombre}.json`, JSON.stringify(resultados, null, 2) + "\n")
}
