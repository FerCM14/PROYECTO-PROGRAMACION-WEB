/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState } from 'react'
import { obtenerTodasLasSolicitudes } from '../../data/Solicitudes'
import { guardarCambios as guardarSolicitud } from '../../data/Aprobaciones'
import { crearPrestamo } from '../../data/Identificacion'

const AprobacionesContext = createContext(null)

export function AprobacionesProvider({ children }) {
  const [solicitudes, setSolicitudes] = useState(obtenerTodasLasSolicitudes)

  const [error, setError] = useState('')

  function guardarCambios(codigo, cambios) {
    try {
      guardarSolicitud(codigo, cambios)
      setSolicitudes(obtenerTodasLasSolicitudes())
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
