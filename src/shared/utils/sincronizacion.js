// Marca de "última sincronización" que muestra el pie del panel del encargado.
// No pertenece a ninguna entidad: solo registra cuándo se usó el panel.
import { guardarDato } from './almacenamiento'

const CLAVE_SYNC = 'almacen_ultima_sincronizacion'
export const EVENTO_SYNC = 'sincronizacion-actualizada'

export function obtenerSincronizacion() {
  try {
    return localStorage.getItem(CLAVE_SYNC)
  } catch {
    return null
  }
}

// Se llama cada vez que se usa la página (al abrir el panel y al guardar cambios).
export function registrarSincronizacion() {
  const ahora = new Date().toISOString()
  try {
    guardarDato(CLAVE_SYNC, ahora)
  } catch {
    /* sin almacenamiento disponible */
  }
  window.dispatchEvent(new Event(EVENTO_SYNC))
  return ahora
}

// Fecha y hora: dd/mm/aaaa hh:mm
export function formatearFechaHora(iso) {
  if (!iso) return '—'
  const f = new Date(iso)
  const dos = (n) => String(n).padStart(2, '0')
  return `${dos(f.getDate())}/${dos(f.getMonth() + 1)}/${f.getFullYear()} ${dos(f.getHours())}:${dos(f.getMinutes())}`
}
