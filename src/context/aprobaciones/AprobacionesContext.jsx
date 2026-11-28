/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState } from 'react'
import { useActualizacion } from '../DatosContext'
import { obtenerTodasLasSolicitudes } from '../../data/Solicitudes'
import { aprobarSolicitud, rechazarSolicitud, reprogramarSolicitud } from '../../data/Aprobaciones'

// Estado compartido de la bandeja de solicitudes del encargado.
const AprobacionesContext = createContext(null)

export function AprobacionesProvider({ children }) {
  useActualizacion()
  const solicitudes = obtenerTodasLasSolicitudes()
  const [error, setError] = useState('')

  function ejecutar(operacion, argumentos) {
    const resultado = operacion(...argumentos)
    setError(resultado.ok ? '' : resultado.motivo)
    return resultado
  }

  return <AprobacionesContext.Provider value={{ error, solicitudes,
    aprobar: (...args) => ejecutar(aprobarSolicitud, args),
    rechazar: (...args) => ejecutar(rechazarSolicitud, args),
    reprogramar: (...args) => ejecutar(reprogramarSolicitud, args)
  }}>
    {children}
  </AprobacionesContext.Provider>
}

export const useAprobaciones = () => useContext(AprobacionesContext)
