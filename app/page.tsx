import { MesaDebate } from "./mesa-debate"

export default function Pagina() {
  return (
    <main>
      <header>
        <h1>Mesa de debate IA</h1>
        <p>OpenAI y Mistral discuten tu pregunta. DeepSeek modera.</p>
      </header>
      <MesaDebate />
    </main>
  )
}
