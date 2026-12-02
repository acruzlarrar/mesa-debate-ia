# Mesa de debate IA

OpenAI y Mistral debaten una pregunta con la personalidad que se elija para cada uno. Al terminar, DeepSeek, ejecutado en local con Ollama, resume los acuerdos, los desacuerdos y una cuestión abierta.

## Puesta en marcha

Requisitos: Node 20.9 o superior y Ollama con el modelo `deepseek-r1:8b` (`ollama pull deepseek-r1:8b`).

1. Instala las dependencias: `npm install`.
2. Copia `.env.example` como `.env.local` y rellena `OPENAI_API_KEY` y `MISTRAL_API_KEY`.
3. Arranca Ollama. Si está instalado en `D:\Ollama`, en PowerShell:
   ```powershell
   $env:OLLAMA_MODELS='D:\Ollama\models'; & 'D:\Ollama\ollama.exe' serve
   ```
4. En otra terminal, arranca la aplicación con `npm run dev` y abre <http://localhost:3000>.

## Cómo funciona el servidor

`POST /api/debate` recibe:

```json
{
  "pregunta": "¿Debería prohibirse el uso del móvil en los institutos?",
  "perfiles": { "openai": "optimista", "mistral": "esceptico" }
}
```

1. **Valida** la pregunta (no vacía, 500 caracteres como máximo) y los perfiles (`optimista`, `esceptico`, `pragmatico`, `filosofo`). Si algo falla, responde 400 sin llamar a ningún modelo.
2. **Debate** en dos rondas: OpenAI, Mistral, OpenAI, Mistral. Cada modelo recibe las instrucciones de su perfil y todas las intervenciones anteriores.
3. **Modera**: envía el diálogo completo a DeepSeek y comprueba que devuelve el formato pedido. Si la síntesis llega cortada o mal formada, lo intenta una vez más.

Son cinco llamadas a tres proveedores: dos a OpenAI, dos a Mistral y una a Ollama (dos si hay reintento). El registro del servidor muestra cada una con su proveedor, modelo, perfil y duración, sin claves.

Respuesta correcta:

```json
{
  "ok": true,
  "id": "…",
  "pregunta": "…",
  "turnos": [{ "orden": 1, "hablante": "openai", "nombre": "OpenAI", "perfil": "optimista", "modelo": "…", "texto": "…" }],
  "sintesis": { "hablante": "deepseek", "rol": "moderadora", "modelo": "…", "acuerdos": [], "desacuerdos": [], "cuestionAbierta": "…" }
}
```

### Cómo llega la personalidad al modelo

El navegador solo envía el identificador del perfil, por ejemplo `"filosofo"`. El servidor lo busca en `lib/server/perfiles.ts` y obtiene sus instrucciones. A OpenAI se las envía en el campo `instructions` y a Mistral en un mensaje con rol `system`. El navegador no puede enviar instrucciones propias.

Ejemplo real, en `evidencias/personalidades.json`: la misma pregunta («¿Debería prohibirse el uso del móvil en los institutos?») cambiando solo el perfil de OpenAI. Mistral es escéptico en los dos casos.

| Perfil de OpenAI | Cómo abre el debate |
| --- | --- |
| `optimista` | «No debería prohibirse de forma absoluta; mejor regular su uso. El móvil bien integrado puede ser una herramienta poderosa…» |
| `filosofo` | «Sí, pero con matices: no como un castigo moral al móvil, sino como una decisión pedagógica sobre qué tipo de atención queremos proteger.» |

El optimista rechaza la prohibición y destaca las oportunidades. El filósofo acepta restringirlo en clase y lleva la pregunta a los valores: «¿autonomía responsable o dependencia constante?».

### La moderadora

`deepseek-r1:8b` razona antes de contestar y en las pruebas a menudo no paraba hasta agotar el límite de tokens. Por eso el servidor le envía el bloque de razonamiento ya cerrado (modo `raw` de Ollama) y limita la respuesta con un JSON Schema. Así tarda unos 15-20 segundos. Es un modelo pequeño: a veces da por acordado algo que uno de los dos solo ha matizado.

### Errores

Si algo falla, la respuesta tiene `ok: false`, un `error` con `codigo`, `proveedor` y `mensaje`, y los `turnos` generados antes del fallo.

| HTTP | Código | Causa |
| --- | --- | --- |
| 400 | `entrada_invalida` | Pregunta vacía o demasiado larga, perfil desconocido o JSON incorrecto |
| 500 | `configuracion` | Falta una clave en el servidor |
| 500 | `error_interno` | Fallo inesperado del servidor |
| 502 | `error_proveedor` | El proveedor ha devuelto un error |
| 502 | `respuesta_invalida` | El proveedor ha respondido con un formato inesperado |
| 503 | `no_disponible` | No se puede conectar, por ejemplo porque Ollama está parado |
| 504 | `tiempo_agotado` | El proveedor no ha respondido a tiempo |

### Claves

Las claves se leen de variables de entorno en módulos marcados con `server-only`, que Next.js no permite importar desde el navegador. `.env.local` está en `.gitignore`.

### Organización del código

- `app/api/debate/route.ts`: endpoint y respuestas de error.
- `lib/server/validar.ts`: validación de la entrada.
- `lib/server/debate.ts`: orden de los turnos, contexto, moderación y registro.
- `lib/server/proveedores.ts`: llamadas a OpenAI, Mistral y Ollama.
- `app/mesa-debate.tsx`: interfaz.

## Pruebas

`npm test` ejecuta las pruebas automáticas con las APIs simuladas.

Las pruebas con los modelos reales necesitan la aplicación y Ollama en marcha. Cada una guarda su petición y su respuesta en `evidencias/` si sale como se espera:

| Prueba | Comando |
| --- | --- |
| Debate completo | `npm run pruebas debate` |
| Personalidades (solo cambia el perfil de OpenAI) | `npm run pruebas personalidades` |
| Entrada inválida | `npm run pruebas invalida` |
| Ollama no disponible | Detén Ollama (Ctrl+C en su terminal) y ejecuta `npm run pruebas ollama-parado` |
| Ollama recuperado | Arranca Ollama y ejecuta `npm run pruebas ollama-recuperado` |

`evidencias/registro-servidor.log` es el registro del servidor durante esas pruebas. Cada debate se localiza por su `id`.

## Limitación

El servidor busca Ollama en su propia máquina. Si la aplicación se despliega en Vercel, `127.0.0.1` es el servidor de Vercel y no el ordenador donde está Ollama, así que la moderación falla con un error 503. Para desplegarla habría que publicar Ollama con un túnel protegido e indicar su dirección en `OLLAMA_URL`.
