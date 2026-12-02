import type { Hablante } from "@/lib/debate"

/**
 * Cómo pinta la cera cada robot: a rayas horizontales, a rayas verticales o
 * frotada, con grano de tiza.
 */
const ACABADOS: Record<Hablante, string> = {
  openai: "0.035 0.5",
  mistral: "0.4 0.03",
  deepseek: "0.16 0.2",
}

/**
 * Filtros SVG que redibujan los robots a mano: contorno de tinta tembloroso,
 * relleno de cera y borde blanco de pegatina. Se aplican desde globals.css.
 */
export function FiltrosDeTrazo() {
  return (
    <svg width="0" height="0" className="filtros-svg" aria-hidden="true">
      {(Object.keys(ACABADOS) as Hablante[]).flatMap((quien) =>
        // Dos versiones del mismo dibujo, para que el contorno tiemble
        [7, 23].map((semilla, i) => (
          <Trazo
            key={`${quien}-${i}`}
            id={`trazo-${quien}-${i + 1}`}
            cera={ACABADOS[quien]}
            tinta={2.6}
            borde={6}
            temblor={7}
            semilla={semilla}
          />
        ))
      )}
      <Trazo id="trazo" cera={ACABADOS.openai} tinta={1.8} borde={4.5} temblor={5} semilla={7} />
    </svg>
  )
}

function Trazo({
  id,
  cera,
  tinta,
  borde,
  temblor,
  semilla,
}: {
  id: string
  cera: string
  tinta: number
  borde: number
  temblor: number
  semilla: number
}) {
  return (
    <filter
      id={id}
      x="-15%"
      y="-15%"
      width="130%"
      height="130%"
      colorInterpolationFilters="sRGB"
    >
      <feMorphology in="SourceAlpha" operator="dilate" radius={borde} result="ancho" />
      <feFlood className="trazo-papel" />
      <feComposite in2="ancho" operator="in" result="papel" />

      <feMorphology in="SourceAlpha" operator="dilate" radius={tinta} result="contorno" />
      <feFlood className="trazo-tinta" />
      <feComposite in2="contorno" operator="in" result="linea" />

      {/* Huecos blancos de la cera, solo sobre los colores claros (no en los ojos) */}
      <feTurbulence
        type="fractalNoise"
        baseFrequency={cera}
        numOctaves={2}
        seed={4}
        result="grano"
      />
      <feColorMatrix
        in="grano"
        values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 5 -2.35"
        result="rayas"
      />
      <feColorMatrix
        in="SourceGraphic"
        values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1.5 1.5 1.5 0 -2"
        result="claros"
      />
      <feComposite in="rayas" in2="claros" operator="in" result="cera" />

      <feMerge result="dibujo">
        <feMergeNode in="papel" />
        <feMergeNode in="linea" />
        <feMergeNode in="SourceGraphic" />
        <feMergeNode in="cera" />
      </feMerge>
      <feTurbulence
        type="fractalNoise"
        baseFrequency="0.022"
        numOctaves={2}
        seed={semilla}
        result="pulso"
      />
      <feDisplacementMap
        in="dibujo"
        in2="pulso"
        scale={temblor}
        xChannelSelector="R"
        yChannelSelector="G"
      />
    </filter>
  )
}
