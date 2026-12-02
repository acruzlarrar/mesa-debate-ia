# Mesa de debate IA

OpenAI y Mistral debaten una pregunta con la personalidad que se elija para cada uno. Al terminar, DeepSeek, ejecutado en local con Ollama, resume los acuerdos, los desacuerdos y una cuestión abierta. El debate se recorre turno a turno.

![Configuración de la tarjeta](evidencias/capturas/1-configuracion-con-teclado.png)

Lo que se ha ido haciendo, y por qué, está en [MEMORIA.md](MEMORIA.md).

## Puesta en marcha

Requisitos: Node 20.9 o superior y Ollama con el modelo `deepseek-r1:8b` (`ollama pull deepseek-r1:8b`).

1. Instala las dependencias: `npm install`.
2. Copia `.env.example` como `.env.local` y rellena `OPENAI_API_KEY` y `MISTRAL_API_KEY`.
3. Arranca Ollama. Si está instalado en `D:\Ollama`, en PowerShell:
   ```powershell
   $env:OLLAMA_MODELS='D:\Ollama\models'; & 'D:\Ollama\ollama.exe' serve
   ```
4. En otra terminal, arranca la aplicación con `npm run dev` y abre <http://localhost:3000>.

## La tarjeta

### Personalidades

Cada participante tiene su propio selector con las ocho personalidades. Al elegir una se muestra su descripción y el robot repite su animación en bucle.

| Identificador | Cómo argumenta | Su robot |
| --- | --- | --- |
| `analitica` | Divide el problema en partes y explica sus supuestos | Entrecierra los ojos y pasa una lupa |
| `esceptica` | Cuestiona, pide evidencias y busca contraejemplos | Mira con recelo, niega y lleva una interrogación |
| `pragmatica` | Propone soluciones aplicables y cómo llevarlas a la práctica | Asiente con un engranaje que gira |
| `creativa` | Explora alternativas poco habituales con ejemplos | Bota, sus ojos cambian de forma y se enciende una bombilla |
| `empatica` | Examina cómo afecta a las personas implicadas | Ojos de corazón y un corazón que late |
| `estratega` | Compara corto y largo plazo y establece prioridades | Medita, se crece y avanza un peón |
| `pedagogica` | Explica con ejemplos sencillos y preguntas | Asiente y guiña un ojo con una pizarra |
| `conciliadora` | Busca puntos en común y propone acuerdos | Se inclina y junta dos círculos |

### Recorrer el debate

- **Envío**: una pregunta vacía o con solo espacios muestra un aviso y no genera ninguna petición. Mientras se debate, el envío está desactivado.
- **Errores**: se puede reintentar sin volver a escribir nada. Si ya había intervenciones, se pueden leer.
- **Navegación**: Anterior, Siguiente, contador («Turno 2 de 5») y filtro por participante. La síntesis es el último turno. Todo usa los datos ya recibidos.
- **Reproducir y Pausar**: un rotulador va marcando el texto al ritmo de la lectura y, al acabar un turno, pasa al siguiente. Al pausar se queda en la palabra por la que iba. Se detiene cuando termina de leer el último turno, al cambiar de filtro o al iniciar otro debate.
- **Con voz**: lee el debate en alto mientras lo marca, con una voz distinta para cada IA.
- **Otro debate**: cada respuesta monta un visor nuevo (`app/visor.tsx`), así que el turno y el filtro empiezan de cero.

### La lectura en voz alta

La voz la pone el navegador (Web Speech API), así que no gasta las claves ni pasa por el servidor. `lib/lectura.ts` reparte las voces en español que encuentre: una para cada IA y, si hay alguna de hombre, para Mistral. Además, cada una habla con su tono y su velocidad, para que se distingan aunque el ordenador tenga una sola voz.

Las voces dependen del navegador y del sistema. Las de Windows avisan de cada palabra y el rotulador las sigue. Las de Google no avisan: se calcula por dónde van y se corrige al acabar cada frase. Esas voces, y las «Online» de Edge, envían el texto al servicio de su fabricante. Si la voz falla o no hay ninguna en español, se avisa y la lectura sigue en silencio.

### Diseño pneumórfico de papelería

El fondo es una hoja de cuaderno y la tarjeta, un bloc con espiral del mismo papel. El relieve sale de dos sombras, una clara y otra oscura. Lo que se puede pulsar sobresale; lo seleccionado se hunde y su contorno se engrosa; lo desactivado pierde el relieve y queda con borde discontinuo.

Cada zona usa un papel distinto: la configuración son dos notas adhesivas, rosa para OpenAI y azul para Mistral; las intervenciones van en un hueco de papel cuadriculado, en una nota del color de quien habla; y la síntesis es la única hoja rayada con marco, pegada con cinta lila.

Se puede usar entera con el teclado. Los botones desactivados usan `aria-disabled` en vez de `disabled` para no perder el foco al llegar al último turno. Con «reducir movimiento» activado en el sistema, las animaciones en bucle se paran.

## Cómo funciona el servidor

`POST /api/debate` recibe:

```json
{
  "pregunta": "¿Debería prohibirse el uso de IA en las pruebas prácticas de programación?",
  "perfiles": { "openai": "analitica", "mistral": "esceptica" }
}
```

1. **Valida** la pregunta (no vacía, 500 caracteres como máximo) y que los dos perfiles existan. Si algo falla, responde 400 sin llamar a ningún modelo.
2. **Debate** en dos rondas: OpenAI, Mistral, OpenAI, Mistral. Cada modelo recibe las instrucciones de su perfil y todas las intervenciones anteriores.
3. **Modera**: envía el diálogo completo a DeepSeek y comprueba que devuelve el formato pedido. Si la síntesis llega cortada o mal formada, lo intenta una vez más.

Son cinco llamadas a tres proveedores: dos a OpenAI, dos a Mistral y una a Ollama (dos si hay reintento). El registro del servidor muestra cada una con su proveedor, modelo, perfil y duración, sin claves.

Respuesta correcta:

```json
{
  "ok": true,
  "id": "…",
  "pregunta": "…",
  "turnos": [{ "orden": 1, "hablante": "openai", "nombre": "OpenAI", "perfil": "analitica", "modelo": "…", "texto": "…", "gesto": "examen" }],
  "sintesis": { "hablante": "deepseek", "rol": "moderadora", "modelo": "…", "acuerdos": [], "desacuerdos": [], "cuestionAbierta": "…" }
}
```

### Cómo llega la personalidad al modelo

El navegador solo envía el identificador del perfil, por ejemplo `"creativa"`. El servidor lo busca en `lib/server/perfiles.ts` y obtiene sus instrucciones. A OpenAI se las envía en el campo `instructions` y a Mistral en un mensaje con rol `system`. El navegador no puede enviar instrucciones propias.

Ejemplo real, en `evidencias/personalidades.json`: la misma pregunta («¿Debería prohibirse el uso de IA en las pruebas prácticas de programación?») cambiando solo la personalidad de OpenAI. Mistral es escéptica en los dos casos.

| OpenAI | Cómo abre el debate |
| --- | --- |
| `analitica` | «La cuestión es qué se quiere medir: si la prueba evalúa razonamiento, diseño y depuración, la IA puede ser una herramienta legítima […]. Esto vale si la prueba está bien diseñada» |
| `creativa` | «No lo prohibiría en bloque; pondría un modo “cocina abierta”. […] Prohibirla toda sería como vetar los destornilladores por miedo a los tornillos.» |

Las dos rechazan la prohibición total, pero argumentan distinto. La analítica separa qué se mide y declara sus supuestos («esto vale si…»). La creativa propone una alternativa con nombre propio y la explica con comparaciones. También cambia la síntesis: con la analítica la moderadora encuentra un acuerdo y con la creativa, ninguno.

Las instrucciones piden no inventar estudios ni cifras, pero son modelos de lenguaje: cualquier dato que aparezca en un debate hay que comprobarlo.

### Los gestos de los robots

Cada modelo termina su intervención con una marca, por ejemplo `[gesto: ironia]`, que elige de una lista según lo que acaba de decir. El servidor la separa del texto (`lib/server/gestos.ts`) y la devuelve en el campo `gesto` del turno. Si falta o no está en la lista, usa el gesto habitual del perfil. Para que varíen, a cada modelo no se le ofrecen los que ya ha usado en ese debate. DeepSeek no elige el suyo: depende de cuántos acuerdos y desacuerdos haya encontrado.

### La moderadora

`deepseek-r1:8b` razona antes de contestar y en las pruebas a menudo no paraba hasta agotar el límite de tokens. Por eso el servidor le envía el bloque de razonamiento ya cerrado (modo `raw` de Ollama) y limita la respuesta con un JSON Schema. Así tarda unos 15-20 segundos. Es un modelo pequeño: a veces da por acordado algo que uno de los dos solo ha matizado.

### Errores

Si algo falla, la respuesta tiene `ok: false`, un `error` con `codigo`, `proveedor` y `mensaje`, y los `turnos` generados antes del fallo.

| HTTP | Código | Causa |
| --- | --- | --- |
| 400 | `entrada_invalida` | Pregunta vacía o demasiado larga, perfil desconocido o JSON incorrecto |
| 500 | `configuracion` | Falta una clave en el servidor o está mal copiada |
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
- `lib/server/gestos.ts`: gesto que acompaña a cada intervención.
- `app/mesa-debate.tsx`: configuración, envío, espera y errores.
- `app/visor.tsx`: navegación, filtro, reproducción y síntesis.
- `app/lectura.tsx`: lectura en voz alta y rotulador que la acompaña.
- `lib/lectura.ts`: separación en frases, tiempos y reparto de voces.
- `app/boton.tsx`: botón en relieve.
- `app/avatar.tsx`: robots de quienes debaten. Son de [BoopFace](https://boopface.com), de CX ArtLab (código con licencia MIT). Aquí está la secuencia de gestos de cada personalidad.
- `app/accesorios.tsx`: dibujo que acompaña a cada personalidad.
- `app/trazo.tsx`: filtros SVG que redibujan los robots a mano, con contorno de tinta y relleno de cera.
- `app/globals.css`: colores, relieve, distribución y animaciones. Cambia los colores de [Plop UI](https://plopui.com) (licencia MIT), de donde salen las notas, las hojas, los campos, los títulos, las etiquetas y los avisos.
- `app/letras/`: la letra [Sketchpop](https://plopui.com), de Lark Sigmuond Babao (licencia OFL 1.1), con las tildes, la ñ, ¿ y ¡ que le faltaban. La genera `scripts/letra-espanol.py`.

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

`evidencias/capturas/` muestra un debate real completado solo con el teclado, y la tarjeta en una pantalla de 375 px.

## Desplegar en Vercel

En Vercel, `127.0.0.1` es el servidor de Vercel y no el ordenador donde está Ollama. Para que llegue hasta él se abre un túnel de Cloudflare:

```
Vercel → túnel de Cloudflare → filtro con contraseña (scripts/tunel.mjs) → Ollama
```

El filtro rechaza cualquier petición sin `OLLAMA_TOKEN` y solo deja pasar `POST /api/generate`, así que desde internet no se pueden listar, descargar ni borrar modelos.

1. Descarga [cloudflared](https://github.com/cloudflare/cloudflared/releases). Si no está en el PATH, indica su ruta en `CLOUDFLARED_PATH`.
2. Pon en `.env.local` un `OLLAMA_TOKEN` aleatorio de 32 caracteres o más.
3. Con Ollama en marcha, ejecuta `npm run tunel`. Muestra la dirección del túnel.
4. En Vercel, añade `OPENAI_API_KEY`, `MISTRAL_API_KEY`, `OLLAMA_URL` (la dirección del túnel) y `OLLAMA_TOKEN`, y vuelve a desplegar.

Limitaciones:

- La moderadora solo funciona mientras el ordenador, Ollama y el túnel estén en marcha. Si no, el servicio responde con un error 503 y conserva las intervenciones.
- La dirección cambia cada vez que se abre el túnel: hay que actualizar `OLLAMA_URL` en Vercel y volver a desplegar.
- Cloudflare corta las respuestas que tardan más de 100 segundos. Por eso `npm run tunel` deja el modelo cargado.
