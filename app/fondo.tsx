"use client"

import { useEffect, useRef, useState, type CSSProperties } from "react"

import { separarPalabras } from "@/lib/lectura"

/** Lo que alguien apuntaría en su cuaderno mientras escucha un debate. */
const FRASES = [
  "¿y si…?",
  "¡buen punto!",
  "a favor / en contra",
  "¿pruebas?",
  "ojo con esto",
  "sí, pero…",
  "¿quién decide?",
  "tesis + antítesis = síntesis",
  "¿según quién?",
  "pedir un ejemplo",
  "depende…",
  "1. escuchar 2. pensar 3. hablar",
  "pros y contras",
  "me has convencido",
  "¿qué falta aquí?",
  "turno de palabra",
  "cambiar de idea también vale",
  "¿a quién afecta?",
  "repasar esto",
  "¡gran pregunta!",
]

/** Bocetos en una cuadrícula de 60 × 60: la mancha de cera y los trazos a lápiz. */
const BOCETOS: { mancha: string; trazos: string[] }[] = [
  {
    // Bombilla
    mancha: "M22 39c-1-7-7-9-8-16C13 14 19 6 30 6s17 8 16 17c-1 7-7 9-8 16z",
    trazos: [
      "M22 39c-1-7-7-9-8-16C13 14 19 6 30 6s17 8 16 17c-1 7-7 9-8 16z",
      "M23 44c5 1 9-1 14 0M26 49c3 1 5 0 8 0",
      "M27 38c0-6-4-8-4-13 3 3 5 3 7 0 2 3 4 3 7 0 0 5-4 7-4 13",
      "M7 22l-5-1M11 8L7 4M53 22l5-1M49 8l4-4",
    ],
  },
  {
    // Bocadillos
    mancha: "M6 11c0-3 2-5 5-5h28c3 0 5 2 5 5v13c0 3-2 5-5 5H22l-9 8 1-8h-3c-3 0-5-2-5-5z",
    trazos: [
      "M6 11c0-3 2-5 5-5h28c3 0 5 2 5 5v13c0 3-2 5-5 5H22l-9 8 1-8h-3c-3 0-5-2-5-5z",
      "M14 14c7 1 13-1 21 0M14 21c5 1 8-1 13 0",
      "M27 36v5c0 3 2 5 5 5h11l7 8-1-8c3 0 5-2 5-5V27c0-3-2-5-5-5",
    ],
  },
  {
    // Interrogación
    mancha: "M30 4c18 0 26 12 25 26S44 56 30 56 4 44 5 29 14 4 30 4z",
    trazos: [
      "M19 21c0-15 23-15 22 0-.5 8-11 8-11 18",
      "M30 46c-3 0-3 4 0 4s3-4 0-4",
      "M30 4c18 0 26 12 25 26S44 56 30 56 4 44 5 29 14 5 33 5",
    ],
  },
  {
    // Avión de papel
    mancha: "M6 28L56 6 41 50 27 35z",
    trazos: [
      "M6 28L56 6 41 50 27 35z",
      "M56 6L27 35l-1 14 7-8",
      "M3 50c4-5 7 3 11-1s5 2 8 0",
    ],
  },
  {
    // Taza
    mancha: "M10 23h32l-3 25c0 3-2 5-5 5H18c-3 0-5-2-5-5z",
    trazos: [
      "M10 23c10 1 21-1 32 0l-3 25c0 3-2 5-5 5H18c-3 0-5-2-5-5z",
      "M41 29c13-4 13 14-2 14",
      "M19 17c-4-5 4-7 0-13M31 17c-4-5 4-7 0-13",
    ],
  },
  {
    // Balanza
    mancha: "M2 35h15c-1 7-14 7-15 0zM43 30h15c-1 7-14 7-15 0z",
    trazos: [
      "M30 8c1 14-1 28 0 43M18 53c8-2 16-2 24 0",
      "M9 17c8 1 14-3 21-3s14 0 21-3",
      "M9 17L2 35h15zM51 11l-8 19h15z",
      "M2 35c1 7 14 7 15 0M43 30c1 7 14 7 15 0",
    ],
  },
  {
    // Cohete
    mancha: "M30 4c10 8 12 20 9 34H21C18 24 20 12 30 4z",
    trazos: [
      "M30 4c10 8 12 20 9 34H21C18 24 20 12 30 4z",
      "M30 17c-6 0-6 9 0 9s6-9 0-9",
      "M20 28l-9 9 1 8 9-7M40 28l9 9-1 8-9-7",
      "M25 43c0 5 3 7 5 13 2-6 5-8 5-13",
    ],
  },
  {
    // Lápiz
    mancha: "M11 38L42 7c3-3 12 6 9 9L20 47z",
    trazos: ["M7 53l4-15L42 7c3-3 12 6 9 9L20 47z", "M11 38l9 9M37 12l10 10", "M24 54c8-4 10 3 17-1s9 0 14-1"],
  },
  {
    // Estrella
    mancha: "M30 5l7 17 18 1-14 12 5 18-16-10-16 10 5-18L5 23l18-1z",
    trazos: ["M30 5l7 17 18 1-14 12 5 18-16-10-16 10 5-18L5 23l18-1 8-18"],
  },
  {
    // Planeta
    mancha: "M30 14c21 0 21 32 0 32s-21-32 0-32z",
    trazos: [
      "M30 14c21 0 21 32 0 32s-21-32 0-32",
      "M14 35C3 43 0 50 8 49c12-1 37-16 45-27 6-9-2-9-9-5",
      "M50 44l1 3 3 1-3 1-1 3-1-3-3-1 3-1z",
    ],
  },
  {
    // Robot
    mancha: "M13 23c0-4 2-6 6-6h22c4 0 6 2 6 6v19c0 4-2 6-6 6H19c-4 0-6-2-6-6z",
    trazos: [
      "M13 23c0-4 2-6 6-6h22c4 0 6 2 6 6v19c0 4-2 6-6 6H19c-4 0-6-2-6-6z",
      "M30 17v-6c-4 0-4-6 0-6s4 6 0 6",
      "M23 27c1 3-1 4 0 7M37 27c1 3-1 4 0 7",
      "M24 41c4 2 8 2 12 0",
    ],
  },
  {
    // Corazón
    mancha: "M30 52C12 40 4 30 6 19 8 6 25 5 30 17 35 5 52 6 54 19c2 11-6 21-24 33z",
    trazos: ["M30 52C12 40 4 30 6 19 8 6 25 5 30 17 35 5 52 6 54 19c2 11-6 21-25 34"],
  },
  {
    // Flecha con un rizo
    mancha: "",
    trazos: ["M5 46c4-21 22-31 30-21 6 9-8 16-11 7-3-12 14-22 29-19", "M43 4l11 9-9 10"],
  },
  {
    // Lista
    mancha: "M11 7h38v47H11z",
    trazos: [
      "M11 7c13-1 25 1 38 0-1 16 1 31 0 47-13 1-25-1-38 0 1-16-1-31 0-47z",
      "M17 18l4 4 6-8M17 31l4 4 6-8M17 44l4 4 6-8",
      "M32 19h11M32 32h11M32 45h8",
    ],
  },
]

// Los renglones del cuaderno van cada 32 px
const RENGLON = 32
const SEPARACION = 7 * RENGLON
const ANCHO_MINIMO = 84
const ANCHO_MAXIMO = 190

const RITMO = 900
// Cada cuántos pasos se borra algo para dibujar otra cosa
const PASOS_HASTA_BORRAR = 6

type Hueco = { id: string; x: number; y: number; ancho: number; boceto: boolean }
type Dibujo = {
  /** Orden en que se ha dibujado */
  numero: number
  /** Posición en FRASES o en BOCETOS */
  cual: number
  borrando?: boolean
}

/** Añade un dibujo en un hueco, distinto de los que ya se ven. */
function anadir(dibujos: Record<string, Dibujo>, hueco: Hueco, huecos: Hueco[]) {
  const numero = 1 + Math.max(0, ...Object.values(dibujos).map((d) => d.numero))
  const total = hueco.boceto ? BOCETOS.length : FRASES.length
  const usados = huecos
    .filter((h) => h.boceto === hueco.boceto && dibujos[h.id])
    .map((h) => dibujos[h.id].cual)
  let cual = numero % total
  for (let i = 0; i < total && usados.includes(cual); i++) cual = (cual + 1) % total
  return { ...dibujos, [hueco.id]: { numero, cual } }
}

/** Sitios libres a los lados de la página o, si es estrecha, encima y debajo. */
function buscarHuecos(principal: HTMLElement): Hueco[] {
  const { left, right, height } = principal.getBoundingClientRect()
  const pagina = document.documentElement.clientWidth
  const huecos: Hueco[] = []
  const margen = Math.min(left, pagina - right) - 16

  if (margen >= ANCHO_MINIMO) {
    const porLado = margen > 2 * ANCHO_MAXIMO ? 2 : 1
    const sitio = margen / porLado
    const ancho = Math.min(sitio, ANCHO_MAXIMO)
    for (let columna = 0; columna < 2 * porLado; columna++) {
      const derecha = columna >= porLado
      const inicio = (derecha ? right + 4 : 12) + (columna % porLado) * sitio
      for (let n = 0; ; n++) {
        const y = (1 + ((columna * 3) % 7)) * RENGLON + n * SEPARACION
        if (y + SEPARACION > height) break
        huecos.push({
          id: `${columna}-${n}`,
          // Sin orden aparente, pero siempre en el mismo sitio
          x: inicio + (sitio - ancho) * ((n * 0.618 + columna * 0.4) % 1),
          y,
          ancho,
          boceto: (n + columna) % 2 === 0,
        })
      }
    }
    return huecos
  }

  const columnas = Math.floor((pagina - 24) / 112)
  const ancho = (pagina - 24) / columnas
  for (const [fila, y] of [0, Math.floor(height / RENGLON) * RENGLON - 4 * RENGLON].entries()) {
    // Arriba, la última columna es para el botón del modo nocturno
    for (let n = 0; n < (fila ? columnas : columnas - 1); n++) {
      huecos.push({
        id: `fila${fila}-${n}`,
        x: 12 + n * ancho,
        y,
        ancho: ancho - 10,
        boceto: (n + fila) % 2 === 1,
      })
    }
  }
  return huecos
}

/**
 * Fondo de la página: notas y bocetos que se van dibujando en los márgenes del
 * cuaderno. Es decorativo y queda siempre por detrás de la tarjeta.
 */
export function Fondo() {
  const ref = useRef<HTMLDivElement>(null)
  const [huecos, setHuecos] = useState<Hueco[]>([])
  const [dibujos, setDibujos] = useState<Record<string, Dibujo>>({})

  // La página crece y mengua con cada debate
  useEffect(() => {
    const principal = ref.current?.nextElementSibling as HTMLElement
    const medir = () => setHuecos(buscarHuecos(principal))
    const observador = new ResizeObserver(medir)
    observador.observe(principal)
    addEventListener("resize", medir)
    return () => {
      observador.disconnect()
      removeEventListener("resize", medir)
    }
  }, [])

  useEffect(() => {
    if (!huecos.length) return
    let paso = 0
    function dibujar() {
      paso++
      const aLaVista = huecos.filter(
        ({ y }) => y > scrollY - SEPARACION / 2 && y < scrollY + innerHeight
      )
      setDibujos((antes) => {
        const ahora = { ...antes }
        for (const id in ahora) if (ahora[id].borrando) delete ahora[id]
        const libres = aLaVista.filter(({ id }) => !ahora[id])
        if (libres.length) {
          const hueco = libres[Math.floor(Math.random() * libres.length)]
          return anadir(ahora, hueco, huecos)
        }
        if (paso % PASOS_HASTA_BORRAR === 0 && aLaVista.length) {
          const { id } = aLaVista.reduce((a, b) =>
            ahora[a.id].numero < ahora[b.id].numero ? a : b
          )
          ahora[id] = { ...ahora[id], borrando: true }
        }
        return ahora
      })
    }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Todo dibujado desde el principio y sin cambios
      const reloj = setTimeout(() =>
        setDibujos(
          huecos.reduce<Record<string, Dibujo>>(
            (dibujos, hueco) => anadir(dibujos, hueco, huecos),
            {}
          )
        )
      )
      return () => clearTimeout(reloj)
    }
    const reloj = setInterval(dibujar, RITMO)
    return () => clearInterval(reloj)
  }, [huecos])

  return (
    <div ref={ref} className="fondo" aria-hidden="true">
      <svg width="0" height="0" className="filtros-svg">
        {["#ffafcc", "#a2d2ff", "#cdb4db"].map((color, i) => (
          <pattern
            key={color}
            id={`cera-${i}`}
            width="4.5"
            height="4.5"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-38)"
          >
            <path d="M0 1.500h4.500" stroke={color} strokeWidth="2.6" />
          </pattern>
        ))}
      </svg>
      {huecos.map(({ id, x, y, ancho, boceto }) => {
        const dibujo = dibujos[id]
        if (!dibujo) return null
        const { numero, cual, borrando } = dibujo
        return (
          <div
            key={`${id}-${numero}`}
            className={borrando ? "apunte borrando" : "apunte"}
            style={{ left: x, top: y, width: ancho }}
          >
            {boceto ? (
              <Boceto {...BOCETOS[cual]} numero={numero} />
            ) : (
              <Frase texto={FRASES[cual]} numero={numero} />
            )}
          </div>
        )
      })}
    </div>
  )
}

function Boceto({
  mancha,
  trazos,
  numero,
}: (typeof BOCETOS)[number] & { numero: number }) {
  return (
    <svg
      viewBox="-3 -3 66 66"
      style={{ rotate: `${((numero * 7) % 23) - 11}deg` }}
    >
      <path
        className="mancha"
        d={mancha}
        fill={`url(#cera-${numero % 3})`}
        style={{ animationDelay: `${trazos.length * 0.55}s` }}
      />
      {trazos.map((d, i) => (
        <path
          key={i}
          className="lapiz"
          d={d}
          pathLength={1}
          style={{ animationDelay: `${i * 0.55}s` }}
        />
      ))}
    </svg>
  )
}

function Frase({ texto, numero }: { texto: string; numero: number }) {
  let letra = 0
  return (
    <p
      style={
        {
          "--rotulador": ["#ffc8dd", "#bde0fe", "#e4d3ee"][numero % 3],
          "--escrita": `${texto.length * 0.06}s`,
        } as CSSProperties
      }
    >
      {separarPalabras(texto).map((palabra, i) => (
        <span key={i}>
          {[...palabra].map((l, j) => (
            <span key={j} style={{ animationDelay: `${letra++ * 0.06}s` }}>
              {l}
            </span>
          ))}
        </span>
      ))}
    </p>
  )
}
