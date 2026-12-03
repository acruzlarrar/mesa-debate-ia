# Memoria del proyecto

Registro de lo que se ha ido haciendo en la Mesa de debate IA, con las decisiones y los problemas encontrados. Lo más reciente va al final. Cómo se instala y cómo funciona está en el [README](README.md).

**Cómo mantenerla:** al terminar cada cambio, añade un apartado con qué se ha pedido, qué se ha hecho, por qué y cómo se ha comprobado. Actualiza también «Estado actual». El repositorio es público: aquí no van claves, contraseñas ni la dirección del túnel.

## Estado actual

- Actividad 0613, su ampliación y la extensión de los avatares: terminadas y probadas con los modelos reales, en local y en Vercel.
- Pruebas automáticas: 96, todas correctas (`npm test`).
- Publicada en https://mesa-debate-ia-five.vercel.app. Vercel despliega solo cada cambio que se sube a `main`. La moderadora necesita que el ordenador, Ollama y el túnel estén en marcha, y si se reabre el túnel (por ejemplo, tras apagar el ordenador) hay que cambiar `OLLAMA_URL` en Vercel y volver a desplegar.
- Recomendado: renovar las claves de OpenAI y Mistral, porque se pegaron en un chat durante el desarrollo.

## 1. Servidor y primera interfaz

**Pedido:** un endpoint en el que OpenAI y Mistral debaten con sus APIs reales y DeepSeek modera en local con Ollama, con validación, errores controlados y las claves solo en el servidor.

**Hecho:**
- `POST /api/debate` en Next.js: valida, lanza dos rondas (OpenAI, Mistral, OpenAI, Mistral) y pide la síntesis a DeepSeek.
- El navegador envía solo el identificador de cada perfil; las instrucciones viven en el servidor.
- Cada error indica qué proveedor ha fallado y conserva las intervenciones ya generadas.
- Cuatro pruebas de entrega con sus evidencias: debate completo, personalidades, entrada inválida y Ollama parado y recuperado.

**Problema:** `deepseek-r1:8b` razonaba sin fin hasta agotar los tokens, y `think: false` no bastaba. Se resolvió enviándole el bloque de razonamiento ya cerrado (modo `raw`) y limitando la respuesta con un JSON Schema. Ahora tarda unos 15-20 segundos. Si la síntesis llega mal formada, se reintenta una vez.

**Subido a GitHub** en el primer commit, `caf4e82`.

## 2. Paleta de colores

**Pedido:** usar la paleta [cdb4db-ffc8dd-ffafcc-bde0fe-a2d2ff](https://coolors.co/palette/cdb4db-ffc8dd-ffafcc-bde0fe-a2d2ff) y un aspecto más cuidado.

**Hecho:** rosa para OpenAI, azul para Mistral y lila, que es la mezcla de los dos, para la moderadora. Se mantiene en todos los diseños posteriores.

## 3. Túnel para Vercel

**Pedido:** que la versión de Vercel pueda usar el Ollama del ordenador.

**Hecho:** `npm run tunel` abre un túnel de Cloudflare con un filtro delante que exige contraseña y solo deja pasar la generación de texto. Se comprobó con un debate completo a través del túnel y con peticiones sin contraseña, que rechaza.

**Limitación:** la dirección cambia cada vez que se abre, y entonces hay que actualizar `OLLAMA_URL` en Vercel.

## 4. Robots de BoopFace

**Pedido:** poner los avatares de [BoopFace](https://boopface.com) con la estética de la página y que sus gestos vayan acordes con lo que responde cada IA.

**Hecho:** cada modelo termina su intervención con una marca, por ejemplo `[gesto: ironia]`. El servidor la separa del texto y el robot hace ese gesto.

**Problemas:**
- La página fallaba al poner el atributo `view` desde React, porque en BoopFace es de solo lectura. Se quitó del JSX.
- Los modelos repetían siempre los mismos gestos. Ahora cada opción explica cuándo usarla y no se ofrecen las ya usadas.

## 5. Estética dibujada a mano

**Pedido:** un cambio drástico hacia una estética de papelería con los componentes de [Plop UI](https://plopui.com), y robots que parezcan dibujados.

**Hecho:**
- Campos, títulos, etiquetas y avisos de Plop UI con los colores de la paleta.
- Los robots van lisos y con filtros SVG que imitan tinta y cera (`app/trazo.tsx`). Se probaron las skins de BoopFace, pero sus brillos y degradados se ven digitales.
- La letra de Plop UI no tenía tildes, ñ, ¿ ni ¡. Su licencia permite modificarla, así que `scripts/letra-espanol.py` genera una versión en español.

## 6. Ampliación de la actividad

**Pedido:** selector de personalidad por participante, recorrido turno a turno, síntesis destacada y diseño pneumórfico. Además, que los robots repitan en bucle la animación de la personalidad elegida.

**Hecho:**
- **Personalidades:** las ocho del enunciado sustituyen a las cuatro anteriores. Cada una tiene su secuencia de gestos, su movimiento de cabeza y un accesorio dibujado.
- **Recorrido:** Anterior, Siguiente, contador, filtro por participante y la ampliación opcional de Reproducir y Pausar. Un debate nuevo lo reinicia todo.
- **Errores:** botón Reintentar que conserva la pregunta y las personalidades.
- **Diseño:** relieve pneumórfico en la tarjeta y los controles. Se conservan de la etapa anterior la letra, los robots, el título y las etiquetas; el papel de cuaderno y las notas adhesivas desaparecen, porque no encajan con superficies del mismo tono.

**Decisiones:**
- La síntesis cuenta como último turno, de ahí «Turno 5 de 5».
- La respuesta sigue llegando entera al final. El enunciado solo propone mostrar las intervenciones antes si la API ya las entregaba así.
- Los controles van encima del texto para que no cambien de sitio según lo largo que sea cada turno.

**Problemas detectados al leer los debates:**
- Mistral citaba estudios con cifras que no se podían comprobar. Ahora las instrucciones piden no inventar datos.
- La moderadora copiaba «(40 palabras)» de sus instrucciones. Se reescribieron. La cuestión abierta a veces sigue pareciéndose a la pregunta inicial: es un modelo pequeño.
- Mistral usaba asteriscos de Markdown. El servidor los quita.
- Mistral cerró una vez con `[examen]` en vez de `[gesto: examen]` y la marca se coló en el texto. El servidor ya entiende las dos formas.

**Comprobado:**
- 42 pruebas automáticas y las evidencias de entrega repetidas con los modelos reales.
- 32 comprobaciones en Chrome manejando la tarjeta con el teclado y respuestas simuladas: pregunta vacía y con espacios, envío repetido, reintento, navegación, filtros, reproducción y reinicio.
- Un debate real completo con el teclado (`evidencias/capturas/`).
- Pantallas de 1280, 375 y 320 px sin desplazamiento lateral, y modo oscuro.

## 7. Vuelve la papelería

**Pedido:** recuperar el fondo de hoja de papel y la estética de papelería, que se habían perdido con el pneumorfismo. Los robots y las personalidades se quedan como están.

**Hecho:**
- Vuelve el fondo de cuaderno, con renglones azules y margen rosa. La tarjeta es un bloc con espiral.
- Los selectores de personalidad y cada turno van en notas adhesivas de Plop UI sujetas con cinta. El debate está sobre papel cuadriculado y la síntesis, en una hoja rayada pegada con cinta lila.
- Los botones llevan contorno de tinta y vuelve el botón principal de Plop UI.

**Decisión:** no se quita el pneumorfismo, porque lo pide la actividad. El relieve suave se aplica a cosas de papel: opciones que sobresalen de la nota, huecos hundidos en la hoja. En modo oscuro las notas siguen siendo claras, como papeles sobre una mesa oscura.

**Comprobado:** 42 pruebas automáticas, las 32 comprobaciones con teclado, un debate real y las pantallas de 1280, 375 y 320 px, en claro y en oscuro.

## 8. Puesta en marcha en Vercel

**Pedido:** la web publicada mostraba «No se puede conectar con OpenAI» y había que comprobar y corregir las claves de Vercel.

**Causa:** el valor de `OPENAI_API_KEY` en Vercel no servía para formar la petición, así que fallaba antes de salir. Pasa al pegar una clave con un salto de línea o con «••••» en vez del valor. Se reprodujo con claves falsas; el valor original no se puede leer, porque Vercel lo guarda como secreto.

**Hecho:**
- Se volvió a poner `OPENAI_API_KEY` en Vercel. Las otras tres variables estaban bien.
- El servidor detecta las claves mal copiadas y dice cuál es, sin mostrarla. También ignora los espacios y la barra final que se cuelan al pegar.

**Comprobado:** 46 pruebas automáticas y dos debates reales completos en la web publicada, uno de ellos desde el navegador.

## 9. Lectura con rotulador y con voz

**Pedido:** que al reproducir se vaya subrayando el texto, con la estética de la página, y que se pueda leer en voz alta con una voz distinta para cada IA.

**Hecho:**
- Un rotulador de la paleta marca las palabras leídas, azul sobre las notas rosas y rosa sobre las demás. La palabra actual lleva además un subrayado ondulado a pluma. Sustituye a la barra de progreso.
- El botón «Con voz» lee el debate con las voces del navegador. El reparto está en `lib/lectura.ts`.
- La barra de controles se queda a la vista al bajar, para poder pausar.

**Decisiones:**
- Voz del navegador y no de una API: es gratis, no gasta las claves y no añade llamadas al servidor.
- El texto se lee frase a frase, porque Chrome corta las locuciones largas.
- Al pausar se cancela la voz y al seguir se retoma en la misma palabra: la pausa propia del navegador falla con algunas voces.
- El último turno también se lee antes de parar. Antes la reproducción se detenía nada más llegar.

**Comprobado:** 58 pruebas automáticas y 14 comprobaciones en Chrome con el volumen a cero: ritmo, pausa, fin, voces (Helena, Pablo y Laura en el ordenador de desarrollo), silencio al pausar, filtrar o empezar otro debate, y aviso si la voz falla.

## 10. Extensión final: avatares, expresiones y fondo

**Pedido:** tres avatares reconocibles con su nombre y la moderadora etiquetada; que cada modelo devuelva su `expresion` de un catálogo de 28 y el avatar la reproduzca; un modo para probar las 28; y un fondo que dé protagonismo al chat. Todo sin cambiar la estética, la paleta ni la identidad de los robots, y con un fondo de cuaderno en el que aparezcan textos entre los renglones y bocetos.

**Hecho:**
- **Robots:** mantienen el dibujo a tinta y cera. Ahora cada uno tiene además su forma de cabeza y su manera de pintar, y DeepSeek lleva un mazo. Están los tres a la vista durante el debate y se marca quién tiene la palabra.
- **Expresiones:** los modelos contestan con JSON (`texto` y `expresion`) en lugar de la marca `[gesto: …]`. Los 28 estados sustituyen a los 12 gestos anteriores. Si la expresión falta o no existe, se conserva el texto y se usa `idle`.
- **Formato:** los turnos usan los nombres del enunciado: `modelo`, `personalidad`, `texto` y `expresion`. La versión concreta del modelo va en `version`.
- **Debate de ejemplo:** 28 turnos con el mismo visor que los debates reales, repartidos entre los tres o hechos todos por uno.
- **Fondo:** frases que se escriben solas y bocetos que se dibujan, se quedan un rato y se borran.
- **Letra:** la «j» dejaba un hueco delante («e jemplo»). Corregido en `scripts/letra-espanol.py`.

**Decisiones:**
- En un turno solo se mueve la cabeza del robot con su expresión. La personalidad se ve en el accesorio y, en la configuración, en su animación en bucle. Antes se mezclaban y no se distinguía cuál era cuál.
- No se usa un vídeo de fondo: el cuaderno animado cumple esa función sin descargar nada y respeta «reducir movimiento».

**Problemas:**
- `wake` no hace nada si el robot está despierto: se le duerme antes un momento.
- DeepSeek elegía siempre `ponder`. Se le recuerda al final de la petición cómo decidir, y ahora cambia según el debate.

**Comprobado:**
- 92 pruebas automáticas y las evidencias de entrega repetidas con los modelos reales.
- 223 comprobaciones en Chrome de las 28 expresiones con los tres robots, al avanzar y al retroceder.
- Las pruebas de teclado y de voz, con movimiento reducido, en claro y en oscuro, y a 1920, 1280, 375 y 320 px.

## 11. Modo nocturno con botón

**Pedido:** recuperar el fondo con color de folio y dejar el morado oscuro como modo nocturno.

**Causa:** el papel claro seguía ahí, pero la página pasaba sola al morado cuando el navegador o el sistema estaban en modo oscuro, y no se podía elegir.

**Hecho:**
- El papel claro es siempre el color de partida, aunque el sistema esté en oscuro.
- Un botón con una luna, arriba a la derecha, activa el modo nocturno. La elección se guarda en el navegador y se aplica antes de mostrar la página.
- En pantallas estrechas, el fondo no dibuja nada debajo del botón.
- En anchos intermedios, como 1024 px, los bocetos quedaban detrás del título y de la tarjeta. Ahora tienen hueco encima y debajo, como en el móvil.

**Comprobado:** 92 pruebas automáticas y, en Chrome con el sistema en oscuro, la primera visita, el cambio y la recarga, además de 1440, 1024, 375 y 320 px sin desplazamiento lateral.

## 12. Repaso general

**Pedido:** repasar todo el programa, lo que piden las entregas y los avisos de Vercel.

**Hecho:**
- **Datos inventados:** Mistral citaba estudios «hipotéticos» con porcentajes, porque las instrucciones permitían ejemplos hipotéticos. Ahora se piden situaciones cotidianas sin resultados numéricos.
- **Síntesis:** DeepSeek llegó a poner como desacuerdo una pregunta copiada del debate. Ahora cada desacuerdo tiene que decir qué defiende cada uno.
- **Túnel:** `npm run tunel` se cerraba si la primera carga del modelo tardaba demasiado. Ahora lo intenta hasta tres veces.

**Avisos de Vercel, que no afectan a la web:**
- `Unknown env config "cache-dir"`: no sale de este proyecto, que no tiene esa opción en ningún archivo.
- `eslint@9.39.5` sin soporte: solo se usa en desarrollo. No se pasa a la 10 porque los complementos de React, importaciones y accesibilidad que trae `eslint-config-next` aún no la admiten.

**Comprobado:** 92 pruebas automáticas, un debate real en Vercel antes de estos cambios y cinco en local después, sin datos inventados. Ninguna clave está en el historial de Git ni en el código del navegador. Después se han repetido las evidencias de entrega con los modelos reales; las capturas son anteriores al botón del modo nocturno.

## 13. Acuerdos, expresiones y evidencias

**Pedido:** tras comparar el proyecto con los tres enunciados, que la síntesis recoja acuerdos, que haya más variedad de expresiones y repetir las capturas. La estética no se toca.

**Hecho:**
- **Acuerdos:** en todas las evidencias salían vacíos. Ahora, en su última intervención, cada participante dice en qué está de acuerdo con el otro, si comparte algo. DeepSeek lo recoge y, si alguien lo ha dicho, el esquema exige al menos un acuerdo.
- **Cuestión abierta:** se le pide un detalle concreto sin resolver, en lugar de repetir la pregunta.
- **Expresiones:** DeepSeek la elige por lo que más destaca del debate y, como es neutral, sin `smug` ni `smug-bounce`.
- **Evidencias:** repetidas, con una prueba nueva (`npm run pruebas afines`) de dos personalidades que tienden a entenderse. Capturas de la 1 a la 7 repetidas con un debate real.

**Descartado:**
- Pedir a DeepSeek que buscara él los puntos en común: se los inventaba o confundía quién daba la razón a quién.
- Llamar a Ollama desde el navegador, como propone una guía para Vercel: el enunciado pide que modere y valide el servidor.

**Limitaciones:** algún acuerdo sigue siendo impreciso y DeepSeek repite bastante `ponder`.

**Comprobado:** 96 pruebas automáticas, las evidencias con los modelos reales y un debate completo con el teclado en Chrome.

## 14. Cursor de lápiz

**Pedido:** un cursor que pegue con la página.

**Hecho:** un lápiz dibujado en SVG con los colores de la paleta, en `app/globals.css`. Es lila en general, rosa con chispas sobre lo que se puede pulsar y gris con un aspa sobre lo desactivado. El borde claro hace que se vea en todos los papeles y de noche.

**Decisiones:**
- Solo CSS, sin JavaScript: no va con retraso y, si el navegador no admite el dibujo, sale el cursor normal.
- El campo de la pregunta conserva el cursor de texto, que ayuda a colocarse entre las letras.
- Con los colores de contraste del sistema se usa el cursor del sistema.

**Comprobado:** en Chrome, qué cursor tiene cada zona de la página, y los tres dibujos sobre cada color de papel.
