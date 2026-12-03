// HU-2 · Cambio manual del estado de una unidad (encargado): PUT /equipos/:id/estado.
// El API valida la transición y que el cambio no deje sin unidad a un préstamo o solicitud vigente (409).
import { buscarUnidad, cambiarEstadoUnidadApi } from './Producto.js'
import { estadoUnidadApi } from '../../../shared/estados'

// Antes los compromisos se leían de localStorage. Ahora los comprueba el API al guardar;
// la vista ya no los conoce por adelantado (préstamos: HU-4; reservas: fuera de HU-1 a HU-4).
export function consultarPrestamosUnidad() {
  return []
}

export function consultarReservasUnidad() {
  return { directas: [], porModelo: [] }
}

export function errorTransicionManual(actual, nuevo) {
  if (!['Disponible', 'Mantenimiento', 'De baja'].includes(nuevo)) return 'Selecciona un estado manual válido.'
  if (actual === 'Prestada') return 'Registra la devolución antes de cambiar el estado de una unidad prestada.'
  if (actual === 'De baja') return 'La baja de esta unidad es definitiva.'
  if (!['Disponible', 'Mantenimiento'].includes(actual)) return 'No se puede cambiar el estado actual de esta unidad.'
  if (actual === nuevo) return 'Selecciona un estado diferente al actual.'
  return ''
}

// Resultado: { ok: true } | { ok: false, mensaje, campo? }
export async function cambiarEstadoUnidadManual(codigo, estado, motivo) {
  const encontrada = buscarUnidad(codigo)
  if (!encontrada) return { ok: false, mensaje: 'No se encontró la unidad en el inventario.' }
  const { producto, unidad } = encontrada

  const mensaje = errorTransicionManual(unidad.estado, estado)
  if (mensaje) return { ok: false, mensaje }

  const nota = (motivo ?? '').trim()
  if (!nota && (estado === 'Mantenimiento' || estado === 'De baja')) {
    return { ok: false, campo: 'motivo', mensaje: 'Ingresa un motivo para el cambio de estado.' }
  }

  // El API exige un motivo en todo cambio; al volver a "Disponible" se usa uno por defecto si no se escribió.
  return cambiarEstadoUnidadApi(unidad.id, producto.id, estadoUnidadApi(estado), nota || 'Unidad disponible nuevamente')
}
