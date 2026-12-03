import type { Metadata } from "next"
import localFont from "next/font/local"
import { PlopProvider } from "@plop-ui/react"
import type { ReactNode } from "react"

import "@plop-ui/react/styles.css"
import "./globals.css"
import { GUION_DEL_TEMA } from "./guion-tema"

// Sketchpop con tildes y eñes (scripts/letra-espanol.py). Plop UI la lee de
// la variable --plop-sketchpop.
const letra = localFont({
  variable: "--plop-sketchpop",
  src: [
    { path: "./letras/mesa-sketch-regular.woff2", weight: "400", style: "normal" },
    { path: "./letras/mesa-sketch-bold-italic.woff2", weight: "700", style: "italic" },
    { path: "./letras/mesa-sketch-black-italic.woff2", weight: "900", style: "italic" },
  ],
})

export const metadata: Metadata = {
  title: "Mesa de debate IA",
  description: "OpenAI y Mistral debaten; DeepSeek modera",
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="es"
      className={letra.variable}
      data-plop-surface="notebook"
      // Papel claro aunque el sistema esté en oscuro: la noche se elige con el botón
      data-plop-theme="light"
      // El guion puede cambiar el tema antes de que React arranque
      suppressHydrationWarning
    >
      <body className="plop-surface">
        <script dangerouslySetInnerHTML={{ __html: GUION_DEL_TEMA }} />
        <PlopProvider paint={false} toaster={false}>
          {children}
        </PlopProvider>
      </body>
    </html>
  )
}
