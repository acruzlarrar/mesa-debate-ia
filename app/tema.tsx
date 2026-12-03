"use client"

import { useSyncExternalStore } from "react"

import { Boton } from "./boton"
import { CLAVE } from "./guion-tema"

const CAMBIO = "mesa-tema"

const esDeNoche = () => document.documentElement.dataset.plopTheme === "dark"

function alCambiar(avisar: () => void) {
  addEventListener(CAMBIO, avisar)
  return () => removeEventListener(CAMBIO, avisar)
}

function ponerDeNoche(noche: boolean) {
  const tema = noche ? "dark" : "light"
  document.documentElement.dataset.plopTheme = tema
  try {
    localStorage.setItem(CLAVE, tema)
  } catch {
    // Sin almacenamiento, el cambio dura hasta que se recargue la página
  }
  dispatchEvent(new Event(CAMBIO))
}

/** Cambia entre el papel de cuaderno y el modo nocturno, y lo recuerda. */
export function BotonNocturno() {
  const noche = useSyncExternalStore(alCambiar, esDeNoche, () => false)
  return (
    <Boton
      className="boton nocturno"
      aria-label="Modo nocturno"
      title="Modo nocturno"
      aria-pressed={noche}
      onClick={() => ponerDeNoche(!noche)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M19.5 15C12 17 7 11 10 3.5 4 5 2 11 4.5 16c3 5.5 12 6 15-1z" />
      </svg>
    </Boton>
  )
}
