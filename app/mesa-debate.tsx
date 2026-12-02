"use client"

import {
  Button,
  Callout,
  Doodle,
  Heading,
  Radio,
  RadioGroup,
  Spinner,
  StickyNote,
  Tag,
  TextArea,
} from "@plop-ui/react"
import { useEffect, useRef, useState, type FormEvent } from "react"

import {
  MAX_PREGUNTA,
  NOMBRES,
  PERFILES,
  type Configuracion,
  type Participante,
  type PerfilId,
  type RespuestaDebate,
} from "@/lib/debate"
import { crearEjemplo } from "@/lib/ejemplo"
import { Avatar, COLORES } from "./avatar"
import { Boton } from "./boton"
import { Reparto, TONOS } from "./reparto"
import { FiltrosDeTrazo } from "./trazo"
import { separarPasos, Visor, type Pasos } from "./visor"

const PARTICIPANTES: Participante[] = ["openai", "mistral"]
const IDS = Object.keys(PERFILES) as PerfilId[]

type Estado =
  | { fase: "inicial" | "cargando" | "sin-conexion" }
  | { fase: "terminado"; pregunta: string; respuesta: RespuestaDebate }
  | { fase: "ejemplo"; pasos: Pasos }

export function MesaDebate() {
  const [pregunta, setPregunta] = useState("")
  const [faltaPregunta, setFaltaPregunta] = useState(false)
  const [perfiles, setPerfiles] = useState<Configuracion["perfiles"]>({
    openai: "creativa",
    mistral: "esceptica",
  })
  const [estado, setEstado] = useState<Estado>({ fase: "inicial" })
  // Aquí y no en el visor, para que se conserve de un debate a otro
  const [conVoz, setConVoz] = useState(false)
  const campo = useRef<HTMLTextAreaElement>(null)
  const resultado = useRef<HTMLDivElement>(null)
  const cargando = estado.fase === "cargando"

  // Lleva a la espera y, cuando llega, al principio del debate
  useEffect(() => {
    if (estado.fase === "inicial") return
    const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches
    resultado.current?.scrollIntoView({
      block: "respuesta" in estado || "pasos" in estado ? "start" : "nearest",
      behavior: quieto ? "auto" : "smooth",
    })
  }, [estado])

  /** También sirve para reintentar: la pregunta y los perfiles no se borran. */
  async function debatir() {
    if (cargando) return
    const enviada = pregunta.trim()
    if (!enviada) {
      setFaltaPregunta(true)
      campo.current?.focus()
      return
    }
    setEstado({ fase: "cargando" })
    try {
      const res = await fetch("/api/debate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pregunta: enviada,
          perfiles,
        } satisfies Configuracion),
      })
      const respuesta: RespuestaDebate = await res.json()
      setEstado({ fase: "terminado", pregunta: enviada, respuesta })
    } catch {
      setEstado({ fase: "sin-conexion" })
    }
  }

  return (
    <div className="tarjeta">
      <FiltrosDeTrazo />
      <Doodle kind="heart" tone="bubblegum" size={58} tilt={14} className="garabato pegatina" />
      <form
        className="configuracion"
        noValidate
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          debatir()
        }}
      >
        <TextArea
          ref={campo}
          id="pregunta"
          className="campo"
          label="¿Sobre qué debaten?"
          rows={3}
          required
          maxLength={MAX_PREGUNTA}
          placeholder="¿Debería prohibirse el uso de IA en las pruebas prácticas de programación?"
          error={faltaPregunta ? "Escribe una pregunta para empezar." : undefined}
          value={pregunta}
          onChange={(e) => {
            setPregunta(e.target.value)
            setFaltaPregunta(false)
          }}
        />

        <div className="mesa">
          {PARTICIPANTES.map((p) => (
            <StickyNote
              key={p}
              className={`papel participante ${p}`}
              tilt={p === "openai" ? -0.6 : 0.5}
            >
              <div className="presentacion">
                <Avatar quien={p} perfil={perfiles[p]} />
                <div>
                  <Tag tone={TONOS[p]} seed={p}>
                    {NOMBRES[p]}
                  </Tag>
                  <p aria-live="polite">{PERFILES[perfiles[p]].descripcion}</p>
                </div>
              </div>
              <RadioGroup
                legend={`Personalidad de ${NOMBRES[p]}`}
                name={`perfil-${p}`}
                className="perfiles"
                vertical={false}
                value={perfiles[p]}
                onValueChange={(id) =>
                  setPerfiles({ ...perfiles, [p]: id as PerfilId })
                }
              >
                {IDS.map((id) => (
                  <Radio key={id} value={id} dotColor={COLORES[p]}>
                    {PERFILES[id].nombre}
                  </Radio>
                ))}
              </RadioGroup>
            </StickyNote>
          ))}
        </div>

        <div className="salida">
          <div className="moderadora">
            <Avatar quien="deepseek" accion="observe" />
            <div>
              <Tag tone={TONOS.deepseek} seed="deepseek">
                DeepSeek
              </Tag>{" "}
              <span className="rol">Moderadora</span>
              <p>Escucha a los dos y cierra el debate.</p>
            </div>
          </div>
          <Button
            type="submit"
            size="lg"
            shadow="stripes"
            burst="stars"
            seed="debatir"
            className="principal"
            loading={cargando}
            loadingLabel="Debatiendo"
          >
            Empezar el debate
          </Button>
          <Boton
            inactivo={cargando}
            onClick={() =>
              setEstado({ fase: "ejemplo", pasos: crearEjemplo(perfiles) })
            }
          >
            Probar las 28 expresiones
          </Boton>
        </div>
      </form>

      <div ref={resultado} className="resultado" aria-live="polite">
        {cargando && <Espera perfiles={perfiles} />}
        {estado.fase === "sin-conexion" && (
          <Fallo
            titulo="Sin conexión"
            mensaje="No se ha podido contactar con el servidor."
            reintentar={debatir}
          />
        )}
        {estado.fase === "terminado" && (
          <>
            {!estado.respuesta.ok && (
              <Fallo
                titulo={
                  estado.respuesta.error.proveedor
                    ? `Ha fallado ${NOMBRES[estado.respuesta.error.proveedor]}`
                    : "No se puede debatir"
                }
                mensaje={estado.respuesta.error.mensaje}
                reintentar={debatir}
              />
            )}
            {estado.respuesta.turnos.length > 0 && (
              <Visor
                titulo="Debate"
                pregunta={estado.pregunta}
                pasos={separarPasos(
                  estado.respuesta.turnos,
                  estado.respuesta.ok ? estado.respuesta.sintesis : undefined
                )}
                conVoz={conVoz}
                alCambiarVoz={setConVoz}
              />
            )}
          </>
        )}
        {estado.fase === "ejemplo" && (
          <Visor
            titulo="Debate de ejemplo"
            pregunta="¿Necesitan recreo los robots? Un turno inventado por cada expresión."
            pasos={estado.pasos}
            conVoz={conVoz}
            alCambiarVoz={setConVoz}
          />
        )}
      </div>
    </div>
  )
}

/**
 * La respuesta llega entera al final: mientras tanto, los robots se turnan para
 * hablar como ambientación, sin seguir las llamadas reales.
 */
function Espera({ perfiles }: { perfiles: Configuracion["perfiles"] }) {
  const [turno, setTurno] = useState(0)

  useEffect(() => {
    const reloj = setInterval(() => setTurno((t) => t + 1), 3500)
    return () => clearInterval(reloj)
  }, [])

  return (
    <div className="espera">
      <Reparto
        personalidades={perfiles}
        acciones={{
          openai: turno % 2 ? "waiting-wave" : "speaking",
          mistral: turno % 2 ? "speaking" : "waiting-wave",
          deepseek: "waiting-spin",
        }}
      />
      <Heading level={2} scribble={false} writeOn={false}>
        Debatiendo…
      </Heading>
      <p>
        <Spinner kind="scribble" label="" /> Suele tardar medio minuto.
      </p>
    </div>
  )
}

function Fallo({
  titulo,
  mensaje,
  reintentar,
}: {
  titulo: string
  mensaje: string
  reintentar: () => void
}) {
  return (
    <div className="fallo">
      <Callout tone="error" headingLevel={2} title={titulo}>
        {mensaje}
      </Callout>
      <Boton onClick={reintentar}>Reintentar</Boton>
    </div>
  )
}
