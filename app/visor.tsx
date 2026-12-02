"use client"

import {
  CheckIcon,
  CloseIcon,
  Heading,
  Sheet,
  SoundIcon,
  StickyNote,
  Tag,
} from "@plop-ui/react"
import { useState, type ReactNode } from "react"

import {
  EXPRESIONES,
  NOMBRE_DE,
  PERFILES,
  type ExpresionId,
  type Hablante,
  type PerfilId,
  type Sintesis,
  type Turno,
} from "@/lib/debate"
import { Boton } from "./boton"
import { hayVoz, useLectura, type ControlLectura } from "./lectura"
import { Reparto } from "./reparto"

type Paso = Turno | Sintesis
type Filtro = "todos" | Hablante

/** Lo que se recorre con cada filtro. */
export type Pasos = Record<Filtro, Paso[]>

const FILTROS: Record<Filtro, string> = { todos: "Todos", ...NOMBRE_DE }

export function separarPasos(turnos: Turno[], sintesis?: Sintesis): Pasos {
  const todos = sintesis ? [...turnos, sintesis] : turnos
  const de = (quien: Hablante) => todos.filter((p) => p.modelo === quien)
  return {
    todos,
    openai: de("openai"),
    mistral: de("mistral"),
    deepseek: de("deepseek"),
  }
}

const esSintesis = (paso: Paso): paso is Sintesis => "acuerdos" in paso

// En el debate de ejemplo, el mismo turno lo hace un robot distinto en cada filtro
const esElMismo = (a: Paso) => (b: Paso) =>
  esSintesis(a) || esSintesis(b) ? a === b : a.orden === b.orden

/**
 * Recorre un debate ya recibido, sin más peticiones. Cada debate monta un visor
 * nuevo, así que el turno, el filtro y la reproducción empiezan de cero.
 */
export function Visor({
  titulo,
  pregunta,
  pasos,
  conVoz,
  alCambiarVoz,
}: {
  titulo: string
  pregunta: string
  pasos: Pasos
  conVoz: boolean
  alCambiarVoz: (conVoz: boolean) => void
}) {
  const [filtro, setFiltro] = useState<Filtro>("todos")
  const [indice, setIndice] = useState(0)
  const [reproduciendo, setReproduciendo] = useState(false)
  // Último turno leído hasta el final
  const [leido, setLeido] = useState<Paso>()
  const [vuelta, setVuelta] = useState(0)
  const [aviso, setAviso] = useState("")

  const visibles = pasos[filtro]
  const paso = visibles[indice]
  const ultimo = visibles.length - 1
  const conclusion = pasos.todos.findIndex(esSintesis)

  const personalidades: Partial<Record<Hablante, PerfilId>> = {}
  for (const p of pasos.todos) {
    if (!esSintesis(p)) personalidades[p.modelo] = p.personalidad
  }

  function ir(n: number) {
    setIndice(n)
    setLeido(undefined)
  }

  function reproducir() {
    // Ya no queda nada por leer: se vuelve a empezar
    if (leido === paso && indice === ultimo) {
      ir(0)
      setVuelta(vuelta + 1) // monta los turnos de nuevo, sin subrayar
    }
    setReproduciendo(true)
  }

  const lectura: ControlLectura = {
    leyendo: reproduciendo,
    conVoz,
    alTerminar() {
      if (indice < ultimo) return ir(indice + 1)
      setReproduciendo(false)
      setLeido(paso)
    },
    alFallarVoz(motivo) {
      alCambiarVoz(false)
      setAviso(`${motivo} La lectura sigue en silencio.`)
    },
  }

  function filtrar(f: Filtro, n: number) {
    setFiltro(f)
    setIndice(Math.max(0, n))
    setReproduciendo(false)
  }

  return (
    <section
      className="debate"
      aria-label={titulo}
      // Para que un lector de pantalla no hable a la vez que la voz
      aria-live={reproduciendo && conVoz ? "off" : undefined}
    >
      <Heading level={2}>{titulo}</Heading>
      <p className="pregunta">{pregunta}</p>

      <div className="saltos">
        <div className="filtros" role="group" aria-label="Filtrar por participante">
          {(Object.keys(FILTROS) as Filtro[]).map((f) => (
            <Boton
              key={f}
              aria-pressed={f === filtro}
              inactivo={!pasos[f].length}
              // Si el turno que se está leyendo sigue en la lista, no se pierde
              onClick={() => filtrar(f, pasos[f].findIndex(esElMismo(paso)))}
            >
              {FILTROS[f]}
            </Boton>
          ))}
        </div>
        {conclusion >= 0 && (
          <Boton
            className="boton conclusion"
            inactivo={esSintesis(paso)}
            onClick={() => filtrar("todos", conclusion)}
          >
            Ver la conclusión
          </Boton>
        )}
      </div>

      <div className="navegacion" role="group" aria-label="Recorrer el debate">
        <Boton inactivo={indice === 0} onClick={() => ir(indice - 1)}>
          Anterior
        </Boton>
        <p className="contador">
          Turno {`${indice + 1}\u00a0de\u00a0${visibles.length}`}
          <strong className={paso.modelo}>{NOMBRE_DE[paso.modelo]}</strong>
        </p>
        <Boton inactivo={indice === ultimo} onClick={() => ir(indice + 1)}>
          Siguiente
        </Boton>
        <div className="lector">
          {hayVoz() && (
            <Boton
              aria-pressed={conVoz}
              onClick={() => {
                setAviso("")
                alCambiarVoz(!conVoz)
                if (!conVoz) reproducir()
              }}
            >
              <SoundIcon off={!conVoz} /> Con voz
            </Boton>
          )}
          <Boton
            onClick={() =>
              reproduciendo ? setReproduciendo(false) : reproducir()
            }
          >
            {reproduciendo ? "Pausar" : "Reproducir"}
          </Boton>
        </div>
      </div>

      <p className="aviso" role="status">
        {aviso}
      </p>

      <Reparto
        personalidades={personalidades}
        acciones={{ [paso.modelo]: paso.expresion }}
        activo={paso.modelo}
        turno={`${vuelta}-${filtro}-${indice}`}
        hablando={reproduciendo && conVoz}
      />

      {esSintesis(paso) ? (
        <Conclusion
          key={`${vuelta}-sintesis`}
          sintesis={paso}
          lectura={lectura}
        />
      ) : (
        <Intervencion
          key={`${vuelta}-${paso.orden}-${paso.modelo}`}
          turno={paso}
          lectura={lectura}
        />
      )}
    </section>
  )
}

function Intervencion({
  turno,
  lectura,
}: {
  turno: Turno
  lectura: ControlLectura
}) {
  const texto = useLectura(turno.modelo, [turno.texto], lectura)
  return (
    <article className={`turno ${turno.modelo}`}>
      <span className="pico" aria-hidden="true" />
      <StickyNote
        className="papel nota"
        tilt={turno.modelo === "openai" ? -0.6 : 0.6}
      >
        <div className="cabecera">
          <Heading level={3}>{turno.nombre}</Heading>
          <span>
            {turno.personalidad
              ? `Personalidad ${PERFILES[turno.personalidad].nombre.toLowerCase()}`
              : "Moderadora"}
          </span>
          <Expresion id={turno.expresion} />
        </div>
        <p>{texto(0)}</p>
      </StickyNote>
    </article>
  )
}

/** Nombre del estado y, al lado, el valor que ha devuelto el modelo. */
function Expresion({ id }: { id: ExpresionId }) {
  return (
    <Tag tone="periwinkle" pattern="dots" seed={id} className="expresion">
      {EXPRESIONES[id]} <code>{id}</code>
    </Tag>
  )
}

const oNinguno = (elementos: string[]) =>
  elementos.length ? elementos : ["No se ha señalado ninguno."]

function Conclusion({
  sintesis,
  lectura,
}: {
  sintesis: Sintesis
  lectura: ControlLectura
}) {
  const acuerdos = oNinguno(sintesis.acuerdos)
  const desacuerdos = oNinguno(sintesis.desacuerdos)
  const bloques = [
    "Acuerdos",
    ...acuerdos,
    "Desacuerdos",
    ...desacuerdos,
    "Cuestión abierta",
    sintesis.cuestionAbierta,
  ]
  const texto = useLectura("deepseek", bloques, lectura)
  const segundaLista = 1 + acuerdos.length
  const cuestion = bloques.length - 2

  return (
    <article className="turno deepseek">
      <span className="pico" aria-hidden="true" />
      <Sheet className="papel sintesis" tape="periwinkle" tilt={-0.3}>
        <div className="cabecera">
          <Heading level={3} scribble>
            Síntesis
          </Heading>
          <span>DeepSeek, moderadora</span>
          <Expresion id={sintesis.expresion} />
        </div>
        <div className="columnas">
          <Lista
            titulo={texto(0)}
            icono={sintesis.acuerdos.length > 0 && <CheckIcon />}
            elementos={acuerdos.map((_, i) => texto(1 + i))}
          />
          <Lista
            titulo={texto(segundaLista)}
            icono={sintesis.desacuerdos.length > 0 && <CloseIcon />}
            elementos={desacuerdos.map((_, i) => texto(segundaLista + 1 + i))}
          />
        </div>
        <StickyNote className="papel nota cuestion" tilt={0.5}>
          <Heading level={4}>{texto(cuestion)}</Heading>
          <p>{texto(cuestion + 1)}</p>
        </StickyNote>
      </Sheet>
    </article>
  )
}

function Lista({
  titulo,
  icono,
  elementos,
}: {
  titulo: ReactNode
  /** Sin él no hay lista, solo la frase que dice que está vacía */
  icono: ReactNode
  elementos: ReactNode[]
}) {
  return (
    <div className="lista">
      <Heading level={4}>{titulo}</Heading>
      {icono ? (
        <ul>
          {elementos.map((texto, i) => (
            <li key={i}>
              {icono}
              {texto}
            </li>
          ))}
        </ul>
      ) : (
        <p>{elementos[0]}</p>
      )}
    </div>
  )
}
