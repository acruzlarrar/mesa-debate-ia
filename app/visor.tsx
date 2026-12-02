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
  GESTOS,
  NOMBRES,
  PERFILES,
  type Hablante,
  type Sintesis,
  type Turno,
} from "@/lib/debate"
import { ACCIONES, Avatar } from "./avatar"
import { Boton } from "./boton"
import { hayVoz, useLectura, type ControlLectura } from "./lectura"

type Filtro = "todos" | Hablante

const FILTROS: Record<Filtro, string> = {
  todos: "Todos",
  openai: NOMBRES.openai,
  mistral: NOMBRES.mistral,
  deepseek: "DeepSeek",
}

/**
 * Recorre un debate ya recibido, sin más peticiones. Cada debate monta un visor
 * nuevo, así que el turno, el filtro y la reproducción empiezan de cero.
 */
export function Visor({
  pregunta,
  turnos,
  sintesis,
  conVoz,
  alCambiarVoz,
}: {
  pregunta: string
  turnos: Turno[]
  sintesis?: Sintesis
  conVoz: boolean
  alCambiarVoz: (conVoz: boolean) => void
}) {
  const [filtro, setFiltro] = useState<Filtro>("todos")
  const [indice, setIndice] = useState(0)
  const [reproduciendo, setReproduciendo] = useState(false)
  // Último turno leído hasta el final
  const [leido, setLeido] = useState<Turno | Sintesis>()
  const [vuelta, setVuelta] = useState(0)
  const [aviso, setAviso] = useState("")

  const todos = sintesis ? [...turnos, sintesis] : turnos
  const filtrar = (f: Filtro) =>
    todos.filter((p) => f === "todos" || p.hablante === f)
  const visibles = filtrar(filtro)
  const paso = visibles[indice]
  const ultimo = visibles.length - 1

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

  return (
    <section
      className="debate"
      aria-label="Debate"
      // Para que un lector de pantalla no hable a la vez que la voz
      aria-live={reproduciendo && conVoz ? "off" : undefined}
    >
      <Heading level={2}>Debate</Heading>
      <p className="pregunta">{pregunta}</p>

      <div className="filtros" role="group" aria-label="Filtrar por participante">
        {(Object.keys(FILTROS) as Filtro[]).map((f) => (
          <Boton
            key={f}
            aria-pressed={f === filtro}
            inactivo={!filtrar(f).length}
            onClick={() => {
              setFiltro(f)
              // Si el turno que se está leyendo sigue en la lista, no se pierde
              setIndice(Math.max(0, filtrar(f).indexOf(paso)))
              setReproduciendo(false)
            }}
          >
            {FILTROS[f]}
          </Boton>
        ))}
      </div>

      <div className="navegacion" role="group" aria-label="Recorrer el debate">
        <Boton inactivo={indice === 0} onClick={() => ir(indice - 1)}>
          Anterior
        </Boton>
        <p className="contador">
          Turno {indice + 1} de {visibles.length}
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

      {"texto" in paso ? (
        <Intervencion
          key={`${vuelta}-${paso.orden}`}
          turno={paso}
          lectura={lectura}
        />
      ) : (
        <Conclusion
          key={`${vuelta}-sintesis`}
          sintesis={paso}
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
  const texto = useLectura(turno.hablante, [turno.texto], lectura)
  return (
    <article className={`turno ${turno.hablante}`}>
      <Avatar
        quien={turno.hablante}
        perfil={turno.perfil}
        accion={ACCIONES[turno.gesto]}
        leyendo={lectura.leyendo}
      />
      <StickyNote
        className="papel nota"
        tilt={turno.hablante === "openai" ? -0.6 : 0.6}
      >
        <div className="cabecera">
          <Heading level={3}>{turno.nombre}</Heading>
          <span>Personalidad {PERFILES[turno.perfil].nombre.toLowerCase()}</span>
          <Tag tone="periwinkle" pattern="dots" seed={turno.orden}>
            {GESTOS[turno.gesto]}
          </Tag>
        </div>
        <p>{texto(0)}</p>
      </StickyNote>
    </article>
  )
}

/** La moderadora reacciona según lo cerca que hayan quedado. */
function accionModeradora({ acuerdos, desacuerdos }: Sintesis) {
  if (!acuerdos.length) return "refuse"
  return acuerdos.length >= desacuerdos.length ? "success" : "affirm"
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
    <article>
      <Sheet className="papel sintesis" tape="periwinkle" tilt={-0.3}>
        <div className="cabecera">
          <Avatar
            quien="deepseek"
            accion={accionModeradora(sintesis)}
            leyendo={lectura.leyendo}
          />
          <div>
            <Heading level={3} scribble>
              Síntesis
            </Heading>
            <p>DeepSeek, moderadora</p>
          </div>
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
