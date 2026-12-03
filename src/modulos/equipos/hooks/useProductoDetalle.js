// HU-2 · Ficha de un producto: GET /productos/:id (incluye sus unidades) al abrir la vista.
// Devuelve el producto en memoria (se actualiza solo con 'datos-actualizados') y el estado de la carga.
import { useEffect, useState } from 'react'
import { useEquipo } from './useEquipo'

export function useProductoDetalle(id) {
  const { obtenerProducto, cargarProducto } = useEquipo()
  const valido = /^[1-9]\d*$/.test(String(id ?? '')) && Number(id) <= 2147483647
  const [estado, setEstado] = useState({ id, cargando: valido, error: '' })

  useEffect(() => {
    if (!valido) return undefined
    let vigente = true
    cargarProducto(id)
      .then(() => { if (vigente) setEstado({ id, cargando: false, error: '' }) })
      .catch((error) => { if (vigente) setEstado({ id, cargando: false, error: error?.message || 'No se pudo cargar el equipo.' }) })
    return () => { vigente = false }
  }, [id, valido, cargarProducto])

  // Mientras llega la respuesta de otro id, se considera cargando.
  const cargando = valido && (estado.id !== id || estado.cargando)
  return {
    producto: valido ? obtenerProducto(id) : null,
    cargando,
    error: estado.id === id ? estado.error : ''
  }
}
