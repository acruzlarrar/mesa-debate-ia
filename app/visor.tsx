"use client"

import {
  CheckIcon,
  CloseIcon,
  Heading,
  Sheet,
  StickyNote,
  Tag,
} from "@plop-ui/react"
import { useCallback, useEffect, useState, type ReactNode } from "react"

import {
  GESTOS,
  NOMBRES,
  PERFILES,
  type Sintesis,
  type Turno,
} from "@/lib/debate"
import { ACCIONES, Avatar, type Hablante } from "./avatar"
import { Boton } from "./boton"

type Filtro = "todos" | Hablante

const FILTROS: Record<Filtro, string> = {
  todos: "Todos",
  openai: NOMBRES.openai,
  mistral: NOMBRES.mistral,
  deepseek: "DeepSeek",
}

/** Tiempo para leer un turno: unas 240 palabras por minuto y un margen. */
function duracion(paso: Turno | Sintesis) {
  const texto = "texto" in paso ? paso.texto : ""
  return 3000 + texto.split(/\s+/).length * 250
}

/**
 * Recorre un debate ya recibido, sin más peticiones. Cada debate monta un visor
 * nuevo, así que el turno, el filtro y la reproducción empiezan de cero.
 */
export function Visor({
  pregunta,
  turnos,
  sintesis,
}: {
  pregunta: string
  turnos: Turno[]
  sintesis?: Sintesis
}) {
  const [filtro, setFiltro] = useState<Filtro>("todos")
  const [indice, setIndice] = useState(0)
  const [reproduciendo, setReproduciendo] = useState(false)

  const todos = sintesis ? [...turnos, sintesis] : turnos
  const filtrar = (f: Filtro) =>
    todos.filter((p) => f === "todos" || p.hablante === f)
  const visibles = filtrar(filtro)
  const paso = visibles[indice]
  const ultimo = visibles.length - 1

  const ms = duracion(paso)

  const ir = useCallback(
    (n: number) => {
      setIndice(n)
      if (n >= ultimo) setReproduciendo(false)
    },
    [ultimo]
  )

  useEffect(() => {
    if (!reproduciendo) return
    const reloj = setTimeout(() => ir(indice + 1), ms)
    return () => clearTimeout(reloj)
  }, [reproduciendo, indice, ms, ir])

  return (
    <section className="debate" aria-label="Debate">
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
        <Boton
          inactivo={ultimo === 0}
          onClick={() => {
            // Al final del debate, vuelve a empezar
            if (!reproduciendo && indice === ultimo) setIndice(0)
            setReproduciendo(!reproduciendo)
          }}
        >
          {reproduciendo ? "Pausar" : "Reproducir"}
        </Boton>
      </div>

      <div className="pista" aria-hidden="true">
        {reproduciendo && (
          <span
            key={`${filtro}-${indice}`}
            style={{ animationDuration: `${ms}ms` }}
          />
        )}
      </div>

      {"texto" in paso ? (
        <Intervencion key={paso.orden} turno={paso} />
      ) : (
        <Conclusion key="sintesis" sintesis={paso} />
      )}
    </section>
  )
}

function Intervencion({ turno }: { turno: Turno }) {
  return (
    <article className={`turno ${turno.hablante}`}>
      <Avatar
        quien={turno.hablante}
        perfil={turno.perfil}
        accion={ACCIONES[turno.gesto]}
        habla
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
        <p>{turno.texto}</p>
      </StickyNote>
    </article>
  )
}

/** La moderadora reacciona según lo cerca que hayan quedado. */
function accionModeradora({ acuerdos, desacuerdos }: Sintesis) {
  if (!acuerdos.length) return "refuse"
  return acuerdos.length >= desacuerdos.length ? "success" : "affirm"
}

function Conclusion({ sintesis }: { sintesis: Sintesis }) {
  return (
    <article>
      <Sheet className="papel sintesis" tape="periwinkle" tilt={-0.3}>
        <div className="cabecera">
          <Avatar quien="deepseek" accion={accionModeradora(sintesis)} habla />
          <div>
            <Heading level={3} scribble>
              Síntesis
            </Heading>
            <p>DeepSeek, moderadora</p>
          </div>
        </div>
        <div className="columnas">
          <Lista
            titulo="Acuerdos"
            icono={<CheckIcon />}
            elementos={sintesis.acuerdos}
          />
          <Lista
            titulo="Desacuerdos"
            icono={<CloseIcon />}
            elementos={sintesis.desacuerdos}
          />
        </div>
        <StickyNote className="papel nota cuestion" tilt={0.5}>
          <Heading level={4}>Cuestión abierta</Heading>
          <p>{sintesis.cuestionAbierta}</p>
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
  titulo: string
  icono: ReactNode
  elementos: string[]
}) {
  return (
    <div className="lista">
      <Heading level={4}>{titulo}</Heading>
      {elementos.length ? (
        <ul>
          {elementos.map((texto, i) => (
            <li key={i}>
              {icono}
              {texto}
            </li>
          ))}
        </ul>
      ) : (
        <p>No se ha señalado ninguno.</p>
      )}
    </div>
  )
}
