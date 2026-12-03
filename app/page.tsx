import { Doodle, WordSticker } from "@plop-ui/react"

import { Fondo } from "./fondo"
import { MesaDebate } from "./mesa-debate"
import { BotonNocturno } from "./tema"

export default function Pagina() {
  return (
    <>
      <Fondo />
      <main>
        <BotonNocturno />
        <header>
          <Doodle kind="star" tone="mustard" size={54} tilt={-14} className="garabato" />
          <h1>
            <WordSticker tone="bubblegum" tilt={-3}>
              Mesa de
            </WordSticker>{" "}
            <WordSticker tone="mint" tilt={2}>
              debate
            </WordSticker>{" "}
            <WordSticker tone="periwinkle" tilt={-4}>
              IA
            </WordSticker>
          </h1>
          <Doodle kind="sparkle" tone="periwinkle" size={50} tilt={12} className="garabato" />
          <p>OpenAI y Mistral discuten tu pregunta. DeepSeek modera.</p>
        </header>
        <MesaDebate />
      </main>
    </>
  )
}
