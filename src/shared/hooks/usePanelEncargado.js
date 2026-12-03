// Hooks del panel del encargado (Header-Encargado y Footer-Encargado).
// La lectura de datos está en shared/services/Panelencargado.js.
import { useEffect, useState } from 'react'
import { contarSolicitudesPendientes, obtenerSincronizacion, EVENTO_SYNC } from '../services/Panelencargado'

// Se actualiza sola: sube cuando se registra una solicitud y baja cuando se aprueba, rechaza o retira.
export function useSolicitudesPendientes() {
  const [total, setTotal] = useState(contarSolicitudesPendientes)

  useEffect(() => {
    const refrescar = () => setTotal(contarSolicitudesPendientes())
    // localStorage no avisa los cambios hechos en la misma pestaña, por eso se revisa cada 1.5 s
    window.addEventListener('datos-actualizados', refrescar)
    window.addEventListener('storage', refrescar)
    window.addEventListener('focus', refrescar)
    refrescar()
    return () => {
      window.removeEventListener('datos-actualizados', refrescar)
      window.removeEventListener('storage', refrescar)
      window.removeEventListener('focus', refrescar)
    }
  }, [])

  return total
}

export function useUltimaSincronizacion() {
  const [iso, setIso] = useState(obtenerSincronizacion)

  useEffect(() => {
    const refrescar = () => setIso(obtenerSincronizacion())
    window.addEventListener(EVENTO_SYNC, refrescar)
    return () => window.removeEventListener(EVENTO_SYNC, refrescar)
  }, [])

  return iso
}
