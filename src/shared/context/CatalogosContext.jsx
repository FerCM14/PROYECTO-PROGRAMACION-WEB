/* eslint-disable react-refresh/only-export-components */
// Listas fijas del sistema (categorías, carreras, ciclos, almacenes, ubicaciones, cursos, motivos de rechazo y recojo).
// Ya no se escriben en el front: se cargan una vez del API con GET /catalogos (público).
import { createContext, useEffect, useState } from 'react'
import { apiGet } from '../api'

export const CatalogosContext = createContext(null)

const VACIO = {
  categorias: [],
  carreras: [],
  ciclos: [],
  almacenes: [],
  ubicaciones: [],
  cursos: [],
  motivosRechazo: [],
  recojo: { lugar: '', horario: '' }
}

export function CatalogosProvider({ children }) {
  const [catalogos, setCatalogos] = useState(VACIO)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controlador = new AbortController()

    const cargar = async () => {
      try {
        const datos = await apiGet('/catalogos', undefined, { signal: controlador.signal })
        setCatalogos({ ...VACIO, ...datos })
        setError('')
      } catch (err) {
        if (err?.name !== 'AbortError') setError('No se pudieron cargar las listas del sistema.')
      } finally {
        if (!controlador.signal.aborted) setCargando(false)
      }
    }

    cargar()
    return () => controlador.abort()
  }, [])

  const obtenerCategoria = (id) => catalogos.categorias.find((c) => c.id === id) || null

  return (
    <CatalogosContext.Provider value={{ ...catalogos, obtenerCategoria, cargando, error }}>
      {children}
    </CatalogosContext.Provider>
  )
}
