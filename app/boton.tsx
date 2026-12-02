import type { ButtonHTMLAttributes } from "react"

/**
 * Botón en relieve. Al desactivarlo se usa aria-disabled en vez de disabled
 * para que quien navega con el teclado no pierda el foco, por ejemplo al llegar
 * al último turno.
 */
export function Boton({
  inactivo = false,
  onClick,
  ...resto
}: ButtonHTMLAttributes<HTMLButtonElement> & { inactivo?: boolean }) {
  return (
    <button
      type="button"
      className="boton"
      {...resto}
      aria-disabled={inactivo || undefined}
      onClick={(e) => (inactivo ? e.preventDefault() : onClick?.(e))}
    />
  )
}
