/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from 'react'

const DatosContext = createContext(0)

// Señal compartida para actualizar los contextos después de una escritura.
export function DatosProvider({ children }) {
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const revisar = () => setVersion((actual) => actual + 1)
    window.addEventListener('datos-actualizados', revisar)
    window.addEventListener('storage', revisar)
    window.addEventListener('focus', revisar)
    return () => {
      window.removeEventListener('datos-actualizados', revisar)
      window.removeEventListener('storage', revisar)
      window.removeEventListener('focus', revisar)
    }
  }, [])
  return <DatosContext.Provider value={version}>{children}</DatosContext.Provider>
}

export const useActualizacion = () => useContext(DatosContext)
