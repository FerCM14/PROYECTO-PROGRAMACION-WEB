import { useActualizacion } from '../DatosContext'
/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState } from 'react'
import { obtenerTodasLasSolicitudes } from '../../data/Solicitudes'
import { guardarCambios as guardarSolicitud } from '../../data/Aprobaciones'
import { crearPrestamo as crearRegistroPrestamo } from '../../data/Identificacion'

// Estado compartido de la bandeja de solicitudes del encargado.
const AprobacionesContext = createContext(null)

export function AprobacionesProvider({ children }) {
  useActualizacion()
  const solicitudes = obtenerTodasLasSolicitudes()

  const [error, setError] = useState('')

  function crearPrestamo(datos) {
    try {
      return crearRegistroPrestamo(datos)
    } catch {
      setError('No se pudo guardar el préstamo. Revisa el almacenamiento del navegador.')
      return { ok: false }
    }
  }

  function guardarCambios(codigo, cambios) {
    try {
      guardarSolicitud(codigo, cambios)
      setError('')
      return true
    } catch (fallo) {
      setError(fallo.message)
      return false
    }
  }

  return <AprobacionesContext.Provider value={{ error, solicitudes, guardarCambios, crearPrestamo, obtenerTodasLasSolicitudes }}>
    {children}
  </AprobacionesContext.Provider>
}

export const useAprobaciones = () => useContext(AprobacionesContext)
