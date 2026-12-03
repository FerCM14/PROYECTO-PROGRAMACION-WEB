import { useEffect, useState } from 'react'

// Vuelve a pintar el componente que lo llama cuando cambian los datos guardados:
// escrituras de la app ('datos-actualizados', ver shared/utils/almacenamiento.js),
// cambios desde otra pestaña ('storage') y regreso del foco a la ventana.
// Lo usan los contextos de cada entidad (Usuario, Equipo, Préstamo, Reservas, Reportes);
// ya no hay un contexto genérico intermedio.
export function useActualizacion() {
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
  return version
}
