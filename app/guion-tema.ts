export const CLAVE = "mesa-tema"

/**
 * Va al principio de la página para que, con el modo nocturno guardado, no se
 * vea un destello de papel claro al cargar. Sin almacenamiento, se queda en claro.
 */
export const GUION_DEL_TEMA = `try{if(localStorage.getItem("${CLAVE}")==="dark")document.documentElement.dataset.plopTheme="dark"}catch{}`
