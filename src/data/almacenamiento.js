// Las escrituras notifican a los contextos de la misma pestaña.
export function guardarDato(clave, valor) {
  localStorage.setItem(clave, valor)
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('datos-actualizados'))
}

export function eliminarDato(clave) {
  localStorage.removeItem(clave)
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('datos-actualizados'))
}
