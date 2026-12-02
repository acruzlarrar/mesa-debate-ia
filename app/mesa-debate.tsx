"use client"

import { useState, type FormEvent } from "react"

import {
  MAX_PREGUNTA,
  NOMBRES,
  PERFILES,
  type Configuracion,
  type Participante,
  type PerfilId,
  type RespuestaDebate,
  type Sintesis,
} from "@/lib/debate"

const PARTICIPANTES: Participante[] = ["openai", "mistral"]
const IDS = Object.keys(PERFILES) as PerfilId[]

export function MesaDebate() {
  const [pregunta, setPregunta] = useState("")
  const [perfiles, setPerfiles] = useState<Configuracion["perfiles"]>({
    openai: "optimista",
    mistral: "esceptico",
  })
  const [cargando, setCargando] = useState(false)
  const [respuesta, setRespuesta] = useState<RespuestaDebate | null>(null)
  const [sinConexion, setSinConexion] = useState(false)

  async function debatir(e: FormEvent) {
    e.preventDefault()
    setCargando(true)
    setRespuesta(null)
    setSinConexion(false)
    try {
      const res = await fetch("/api/debate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pregunta, perfiles } satisfies Configuracion),
      })
      setRespuesta(await res.json())
    } catch {
      setSinConexion(true)
    } finally {
      setCargando(false)
    }
  }

  return (
    <>
      <form onSubmit={debatir}>
        <label htmlFor="pregunta">Pregunta</label>
        <textarea
          id="pregunta"
          rows={2}
          required
          maxLength={MAX_PREGUNTA}
          placeholder="¿Debería prohibirse el móvil en clase?"
          value={pregunta}
          onChange={(e) => setPregunta(e.target.value)}
        />
        <div className="columnas">
          {PARTICIPANTES.map((p) => (
            <div key={p} className={p}>
              <label htmlFor={`perfil-${p}`}>Personalidad de {NOMBRES[p]}</label>
              <select
                id={`perfil-${p}`}
                value={perfiles[p]}
                onChange={(e) =>
                  setPerfiles({ ...perfiles, [p]: e.target.value as PerfilId })
                }
              >
                {IDS.map((id) => (
                  <option key={id} value={id}>
                    {PERFILES[id].nombre}
                  </option>
                ))}
              </select>
              <small>{PERFILES[perfiles[p]].descripcion}</small>
            </div>
          ))}
        </div>
        <button disabled={cargando}>
          {cargando ? "Debatiendo…" : "Empezar el debate"}
        </button>
      </form>

      <div aria-live="polite">
        {cargando && (
          <p className="aviso">
            Puede tardar un par de minutos: la moderadora se ejecuta en local.
          </p>
        )}
        {sinConexion && (
          <p className="aviso error">No se ha podido contactar con el servidor.</p>
        )}
        {respuesta && (
          <>
            {respuesta.turnos.length > 0 && (
              <ol className="turnos">
                {respuesta.turnos.map((t) => (
                  <li key={t.orden} className={t.hablante}>
                    <h2>
                      {t.nombre} <span>{PERFILES[t.perfil].nombre}</span>
                    </h2>
                    <p>{t.texto}</p>
                  </li>
                ))}
              </ol>
            )}
            {respuesta.ok ? (
              <PanelSintesis sintesis={respuesta.sintesis} />
            ) : (
              <p className="aviso error">
                {respuesta.error.proveedor && (
                  <strong>
                    Ha fallado {NOMBRES[respuesta.error.proveedor]}.{" "}
                  </strong>
                )}
                {respuesta.error.mensaje}
              </p>
            )}
          </>
        )}
      </div>
    </>
  )
}

function PanelSintesis({ sintesis }: { sintesis: Sintesis }) {
  return (
    <section className="sintesis">
      <h2>
        DeepSeek <span>Moderadora</span>
      </h2>
      <div className="columnas">
        <Lista titulo="Acuerdos" elementos={sintesis.acuerdos} />
        <Lista titulo="Desacuerdos" elementos={sintesis.desacuerdos} />
      </div>
      <h3>Cuestión abierta</h3>
      <p>{sintesis.cuestionAbierta}</p>
    </section>
  )
}

function Lista({ titulo, elementos }: { titulo: string; elementos: string[] }) {
  return (
    <div>
      <h3>{titulo}</h3>
      {elementos.length ? (
        <ul>
          {elementos.map((texto, i) => (
            <li key={i}>{texto}</li>
          ))}
        </ul>
      ) : (
        <p>No se ha señalado ninguno.</p>
      )}
    </div>
  )
}
