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

### Los tres robots

Los tres son de [BoopFace](https://boopface.com), dibujados con el mismo contorno de tinta y relleno de cera. Se distinguen por el color, la forma y el acabado:

| Robot | Color | Cabeza | Cera | Lleva |
| --- | --- | --- | --- | --- |
| OpenAI | Rosa | Redonda | A rayas horizontales | El accesorio de su personalidad |
| Mistral | Azul | Cuadrada | A rayas verticales | El accesorio de su personalidad |
| DeepSeek | Lila | Intermedia | Frotada, con grano de tiza | Un mazo y la etiqueta «Moderadora» |

Durante el debate están los tres a la vista con su nombre. Quien tiene el turno se ve más grande, con un garabato detrás y el texto «Tiene la palabra», y el bocadillo sale hacia él. Su nombre aparece también en la barra de controles, que no se pierde al bajar. Así se sabe quién habla sin depender del color ni del movimiento.

### Probar las 28 expresiones

El botón **Probar las 28 expresiones** abre un debate de ejemplo con un turno por cada estado de BoopFace, sin llamar a ningún modelo. Usa el mismo visor que un debate real (`app/visor.tsx`). Con «Todos», los turnos se reparten entre los tres robots. Con «OpenAI», «Mistral» o «DeepSeek», ese robot hace las 28, y al cambiar de uno a otro se conserva la expresión para compararla.

![Las 28 expresiones](evidencias/capturas/8-expresiones.png)

### Recorrer el debate

- **Envío**: una pregunta vacía o con solo espacios muestra un aviso y no genera ninguna petición. Mientras se debate, el envío está desactivado.
- **Errores**: se puede reintentar sin volver a escribir nada. Si ya había intervenciones, se pueden leer.
- **Navegación**: Anterior, Siguiente, contador («Turno 2 de 5»), filtro por participante y «Ver la conclusión», que lleva a la síntesis de DeepSeek, el último turno. Todo usa los datos ya recibidos.
- **Reproducir y Pausar**: un rotulador va marcando el texto al ritmo de la lectura y, al acabar un turno, pasa al siguiente. Al pausar se queda en la palabra por la que iba. Se detiene cuando termina de leer el último turno, al cambiar de filtro o al iniciar otro debate.
- **Con voz**: lee el debate en alto mientras lo marca, con una voz distinta para cada IA.
- **Otro debate**: cada respuesta monta un visor nuevo (`app/visor.tsx`), así que el turno y el filtro empiezan de cero.

### La lectura en voz alta

La voz la pone el navegador (Web Speech API), así que no gasta las claves ni pasa por el servidor. `lib/lectura.ts` reparte las voces en español que encuentre: una para cada IA y, si hay alguna de hombre, para Mistral. Además, cada una habla con su tono y su velocidad, para que se distingan aunque el ordenador tenga una sola voz.

Las voces dependen del navegador y del sistema. Las de Windows avisan de cada palabra y el rotulador las sigue. Las de Google no avisan: se calcula por dónde van y se corrige al acabar cada frase. Esas voces, y las «Online» de Edge, envían el texto al servicio de su fabricante. Si la voz falla o no hay ninguna en español, se avisa y la lectura sigue en silencio.

### Diseño pneumórfico de papelería

El fondo es una hoja de cuaderno en la que se van escribiendo frases entre los renglones y dibujando bocetos (`app/fondo.tsx`). Van en los márgenes, a lápiz y más claros que la tarjeta, para no quitarle protagonismo; en pantallas estrechas, encima y debajo de ella. La tarjeta es un bloc con espiral del mismo papel. El relieve sale de dos sombras, una clara y otra oscura. Lo que se puede pulsar sobresale; lo seleccionado se hunde y su contorno se engrosa; lo desactivado pierde el relieve y queda con borde discontinuo.

El papel claro es siempre el color de partida. El botón de la luna, arriba a la derecha, activa el modo nocturno, y el navegador recuerda la elección. No depende del modo oscuro del sistema.

El cursor es un lápiz: lila en general, rosa y con chispas sobre lo que se puede pulsar, y gris con un aspa sobre lo desactivado. En el campo de la pregunta se queda el de texto.

Cada zona usa un papel distinto: la configuración son dos notas adhesivas, rosa para OpenAI y azul para Mistral; las intervenciones van en un hueco de papel cuadriculado, en una nota del color de quien habla; y la síntesis es la única hoja rayada con marco, pegada con cinta lila.

Se puede usar entera con el teclado. Los botones desactivados usan `aria-disabled` en vez de `disabled` para no perder el foco al llegar al último turno. Con «reducir movimiento» activado en el sistema, las animaciones en bucle se paran y el fondo aparece ya dibujado.

## Cómo funciona el servidor

`POST /api/debate` recibe:

```json
{
  "pregunta": "¿Debería prohibirse el uso de IA en las pruebas prácticas de programación?",
  "perfiles": { "openai": "analitica", "mistral": "esceptica" }
}
```

1. **Valida** la pregunta (no vacía, 500 caracteres como máximo) y que los dos perfiles existan. Si algo falla, responde 400 sin llamar a ningún modelo.
2. **Debate** en dos rondas: OpenAI, Mistral, OpenAI, Mistral. Cada modelo recibe las instrucciones de su perfil y todas las intervenciones anteriores. En la segunda ronda se le pide que diga en qué está de acuerdo con el otro, si comparte algo, y qué sigue sin aceptar.
3. **Modera**: envía el diálogo completo a DeepSeek y comprueba que devuelve el formato pedido. Si la síntesis llega cortada o mal formada, lo intenta una vez más.

Son cinco llamadas a tres proveedores: dos a OpenAI, dos a Mistral y una a Ollama (dos si hay reintento). El registro del servidor muestra cada una con su proveedor, modelo, perfil, duración y expresión elegida, sin claves.

Respuesta correcta:

```json
{
  "ok": true,
  "id": "…",
  "pregunta": "…",
  "turnos": [{ "orden": 1, "modelo": "openai", "nombre": "OpenAI", "personalidad": "analitica", "version": "gpt-5.4-mini", "texto": "…", "expresion": "think" }],
  "sintesis": { "modelo": "deepseek", "rol": "moderadora", "version": "deepseek-r1:8b", "acuerdos": [], "desacuerdos": [], "cuestionAbierta": "…", "expresion": "success" }
}
```

### Cómo llega la personalidad al modelo

El navegador solo envía el identificador del perfil, por ejemplo `"creativa"`. El servidor lo busca en `lib/server/perfiles.ts` y obtiene sus instrucciones. A OpenAI se las envía en el campo `instructions` y a Mistral en un mensaje con rol `system`. El navegador no puede enviar instrucciones propias.

Ejemplo real, en `evidencias/personalidades.json`: la misma pregunta («¿Debería prohibirse el uso de IA en las pruebas prácticas de programación?») cambiando solo la personalidad de OpenAI. Mistral es escéptica en los dos casos.

| OpenAI | Cómo abre el debate |
| --- | --- |
| `analitica` | «La pregunta clave es qué se quiere evaluar: si la prueba mide escritura autónoma de código, entonces la IA debe limitarse o declararse […]. Esto vale si el examen define bien el objetivo y controla el contexto» |
| `creativa` | «No lo prohibiría a ciegas; haría dos carriles. En una prueba práctica, la IA puede estar permitida si el objetivo es programar con herramientas reales, como quien cocina con una batidora en vez de fingir que no existe» |

Las dos rechazan la prohibición total, pero argumentan distinto. La analítica separa qué se mide y declara sus supuestos («esto vale si…»). La creativa propone «dos carriles» y lo explica con comparaciones. También cambia la expresión de su segundo turno: `think` la analítica y `wink` la creativa.

Las instrucciones piden no inventar estudios ni cifras, pero son modelos de lenguaje: cualquier dato que aparezca en un debate hay que comprobarlo.

### Las expresiones

La personalidad la elige el usuario y marca cómo argumenta cada participante. La expresión la decide el modelo en cada intervención, según lo que dice.

1. **Petición**: cada modelo contesta con un JSON que tiene `texto` y `expresion`. Las instrucciones de cada personalidad orientan sus expresiones, y todos reciben el catálogo de 28 valores con cuándo usar cada uno (`lib/server/expresiones.ts`). DeepSeek elige la suya según cómo ha acabado el debate.
2. **Validación**: el servidor comprueba que `expresion` está en el catálogo. Si falta o no existe, conserva el texto y usa `idle`. El modelo solo aporta esos dos campos: `modelo` y `personalidad` los pone el servidor.
3. **Reproducción**: al mostrar un turno, el robot de ese modelo ejecuta `avatar.play(turno.expresion)` y la repite mientras el turno está a la vista, tanto al avanzar como al retroceder. Los otros dos se quedan en reposo. La etiqueta de la nota muestra el nombre del estado y su valor.

`wake` solo se aprecia en un robot dormido, así que antes se le duerme un momento. Con la voz activada, el robot alterna su expresión con la de hablar.

### La moderadora

`deepseek-r1:8b` razona antes de contestar y en las pruebas a menudo no paraba hasta agotar el límite de tokens. Por eso el servidor le envía el bloque de razonamiento ya cerrado (modo `raw` de Ollama) y limita la respuesta con un JSON Schema. Así tarda unos 15-20 segundos. Los acuerdos los saca de lo que cada participante ha dicho compartir en su última intervención; si alguno lo ha hecho, el esquema exige al menos uno.

Es un modelo pequeño: a veces da por acordado algo que uno de los dos solo ha matizado, o su cuestión abierta se parece a la pregunta inicial.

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
- `lib/server/expresiones.ts`: catálogo para los modelos, validación de la expresión y lectura de cada intervención.
- `lib/ejemplo.ts`: debate de ejemplo con las 28 expresiones.
- `app/mesa-debate.tsx`: configuración, envío, espera y errores.
- `app/visor.tsx`: navegación, filtro, reproducción y síntesis.
- `app/lectura.tsx`: lectura en voz alta y rotulador que la acompaña.
- `lib/lectura.ts`: separación en frases, tiempos y reparto de voces.
- `app/boton.tsx`: botón en relieve.
- `app/reparto.tsx`: los tres robots con su nombre, y quién tiene la palabra.
- `app/avatar.tsx`: robot de [BoopFace](https://boopface.com), de CX ArtLab (código con licencia MIT). Reproduce la expresión del turno o, en la configuración, la secuencia de la personalidad.
- `app/fondo.tsx`: apuntes y bocetos del cuaderno.
- `app/tema.tsx` y `app/guion-tema.ts`: botón del modo nocturno y guion que lo aplica antes de mostrar la página.
- `app/accesorios.tsx`: dibujo que acompaña a cada personalidad y a la moderadora.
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
| Personalidades afines (conciliadora y pragmática) | `npm run pruebas afines` |
| Entrada inválida | `npm run pruebas invalida` |
| Ollama no disponible | Detén Ollama (Ctrl+C en su terminal) y ejecuta `npm run pruebas ollama-parado` |
| Ollama recuperado | Arranca Ollama y ejecuta `npm run pruebas ollama-recuperado` |

`evidencias/registro-servidor.log` es el registro del servidor durante esas pruebas. Cada debate se localiza por su `id`.

`evidencias/capturas/` muestra un debate real completado solo con el teclado, la tarjeta en una pantalla de 375 px, el fondo en una de 1920 px y las 28 expresiones.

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
- Al abrir el túnel, la dirección puede tardar unos minutos en funcionar. Con el ordenador recién encendido, cargar el modelo también puede tardar más de 5 minutos.
- Cloudflare corta las respuestas que tardan más de 100 segundos. Por eso `npm run tunel` deja el modelo cargado.
