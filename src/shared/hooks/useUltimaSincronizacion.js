// Hora de la última sincronización del panel del encargado (pie de página).
import { useEffect, useState } from 'react'
import { obtenerSincronizacion, EVENTO_SYNC } from '../utils/sincronizacion'

export function useUltimaSincronizacion() {
  const [iso, setIso] = useState(obtenerSincronizacion)

  useEffect(() => {
    const refrescar = () => setIso(obtenerSincronizacion())
    window.addEventListener(EVENTO_SYNC, refrescar)
    return () => window.removeEventListener(EVENTO_SYNC, refrescar)
  }, [])

  return iso
}
