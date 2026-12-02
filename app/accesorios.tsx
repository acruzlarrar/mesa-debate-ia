import type { ReactNode } from "react"

import type { PerfilId } from "@/lib/debate"

// Sin contorno: lo añade el filtro de trazo.tsx, igual que a los robots
const DIBUJOS: Record<PerfilId | "moderadora", ReactNode> = {
  // Mazo
  moderadora: (
    <>
      <path
        d="M18 18l19 19"
        stroke="var(--plop-mustard)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M21 3l8 8-18 18-8-8z" fill="var(--plop-bubblegum)" />
      <path
        d="M21-1l12 12-4 4L17 3zM3 17l12 12-4 4L-1 21z"
        fill="var(--plop-mint)"
      />
    </>
  ),
  // Lupa
  analitica: (
    <>
      <path
        d="M27 27l9 9"
        stroke="var(--plop-mustard)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <circle cx="17" cy="17" r="12" fill="var(--plop-periwinkle)" />
      <circle cx="17" cy="17" r="8" fill="#e6f4ff" />
      <path d="M12 16c.5-2.5 2-4 4.5-4.5" className="linea" />
    </>
  ),
  // Interrogación
  esceptica: (
    <>
      <path
        d="M12 13c0-11 17-10 16.5 0-.3 6.5-8.5 6.5-8.5 13"
        fill="none"
        stroke="var(--plop-mustard)"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <circle cx="20" cy="35" r="3.6" fill="var(--plop-mustard)" />
    </>
  ),
  // Engranaje
  pragmatica: (
    <>
      <path
        d="M20 4v32M4 20h32M8.7 8.7l22.6 22.6M31.3 8.7L8.7 31.3"
        stroke="var(--plop-mint)"
        strokeWidth="6.5"
      />
      <circle cx="20" cy="20" r="11.5" fill="var(--plop-mint)" />
      <circle cx="20" cy="20" r="4.5" fill="var(--plop-ink)" />
    </>
  ),
  // Bombilla
  creativa: (
    <>
      <path
        d="M20 3c-8 0-13 5.5-13 12.5 0 6 5.5 8 6.5 13h13c1-5 6.5-7 6.5-13C33 8.5 28 3 20 3z"
        fill="#fff0b3"
      />
      <path d="M14 30h12l-1.5 6.5h-9z" fill="var(--plop-periwinkle)" />
      <path d="M15.5 17l3 3.5 3-4 3 3.5M18.5 21v7" className="linea" />
    </>
  ),
  // Corazón
  empatica: (
    <path
      d="M20 35C8 27 3 20 4 13c1-8 12-10 16-2 4-8 15-6 16 2 1 7-4 14-16 22z"
      fill="var(--plop-bubblegum)"
    />
  ),
  // Peón de ajedrez
  estratega: (
    <>
      <circle cx="20" cy="10" r="7" fill="var(--plop-periwinkle)" />
      <path d="M15 16h10l3 13H12z" fill="var(--plop-periwinkle)" />
      <path d="M8 29h24v7H8z" fill="var(--plop-mustard)" />
    </>
  ),
  // Pizarra
  pedagogica: (
    <>
      <path d="M2 5h36v25H2z" fill="var(--plop-mustard)" />
      <path d="M5.5 8.5h29v18h-29z" fill="#5b7a8c" />
      <path
        d="M10 13.5v8M16.5 17.5h7M20 14v7M30 13.5v8"
        stroke="#fffdf9"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  // Dos posturas con algo en común
  conciliadora: (
    <>
      <circle className="izquierda" cx="13" cy="20" r="11" fill="var(--plop-bubblegum)" />
      <circle className="derecha" cx="27" cy="20" r="11" fill="var(--plop-mint)" />
    </>
  ),
}

/** Dibujo que acompaña al robot para reconocer de un vistazo su personalidad o su papel. */
export function Accesorio({ de }: { de: PerfilId | "moderadora" }) {
  return (
    <svg key={de} className="accesorio" viewBox="0 0 40 40" fill="none">
      {DIBUJOS[de]}
    </svg>
  )
}
