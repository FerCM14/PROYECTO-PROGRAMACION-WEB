// Cupo de un producto a partir de los préstamos cargados del API (aprobados y entregados, con unidad asignada).
// Solicitar, aprobar y entregar los valida el API (POST /prestamos, GET /prestamos/:id/unidades-disponibles);
// aquí se usa para reservas (fuera de HU-1 a HU-4) y para mostrar la próxima devolución.
import { obtenerPrestamos, proximaDevolucionDe } from '../../prestamos/services/Identificacion.js'
import { formatearFecha, hoyISO, sumarDias } from '../../../shared/utils/fechas.js'

export function unidadesActivas(producto) {
  return (producto?.unidades || []).filter((unidad) => unidad.estado !== 'De baja')
}

export function prestamosComprometidos(producto) {
  const codigos = new Set((producto?.unidades || []).map((unidad) => unidad.codigo))
  return obtenerPrestamos().filter((p) => p &&
    ['aprobado', 'activo'].includes(p.estadoApi) &&
    (Number(p.productoId) === producto?.id || codigos.has(p.unidad))
  )
}

function fechaValida(fecha) {
  return formatearFecha(fecha) !== '—'
}

function ocupaFecha(prestamo, fecha, hoy) {
  if (prestamo.estadoApi === 'activo') {
    return !fechaValida(prestamo.hasta) || prestamo.hasta < hoy || fecha <= prestamo.hasta
  }
  if (!fechaValida(prestamo.desde) || !fechaValida(prestamo.hasta) || prestamo.hasta < prestamo.desde) return true
  return prestamo.desde <= fecha && (prestamo.hasta < hoy || fecha <= prestamo.hasta)
}

export function capacidadEquipoEnFecha(producto, prestamos, fecha, hoy, unidadExcluida) {
  const ocupados = prestamos.filter((prestamo) => ocupaFecha(prestamo, fecha, hoy))
  const elegibles = unidadesActivas(producto).filter((unidad) => {
    if (unidad.codigo === unidadExcluida || ocupados.some((p) => p.unidad === unidad.codigo)) return false
    if (unidad.estado === 'Disponible') return true
    return unidad.estado === 'Prestada' && prestamos.some((p) => p.unidad === unidad.codigo && p.estadoApi === 'activo')
  })
  return Math.max(0, elegibles.length - ocupados.filter((p) => !p.unidad).length)
}

// HU-2: disponibilidad según el API. activas = unidades que no están de baja; libres = unidades
// en estado "disponible" (el mismo conteo que usa GET /productos para el filtro "solo libres").
// Si aún no se cargaron las unidades (visitante en el catálogo), se usan los conteos del API.
export function disponibilidadEquipo(producto) {
  if (!producto) return { activas: [], libres: 0 }
  if (producto.unidadesCargadas === false) {
    return { activas: Array.from({ length: producto.activas || 0 }, () => ({ estado: 'Disponible' })), libres: producto.libres || 0 }
  }
  const activas = unidadesActivas(producto)
  return { activas, libres: activas.filter((u) => u.estado === 'Disponible').length }
}

// Próxima devolución pactada: la más cercana entre los préstamos entregados (estado "activo") del producto.
// El encargado tiene cargados todos los préstamos; un estudiante solo los suyos, así que para él
// se usa además la fecha que traiga el producto, si la hay.
export function proximaDevolucionEquipo(producto, hoy = hoyISO()) {
  const desdePrestamos = proximaDevolucionDe(producto, hoy)
  if (desdePrestamos) return desdePrestamos
  const fecha = producto?.proximaLiberacion
  return fecha && fechaValida(fecha) && fecha >= hoy ? fecha : undefined
}

export function hayCupoEquipo(producto, prestamos, confirmadas, desde, hasta, hoy, unidadExcluida) {
  if (!fechaValida(desde) || !fechaValida(hasta) || desde > hasta || hasta < hoy) return false
  const inicio = desde < hoy ? hoy : desde
  const cambios = [...prestamos.flatMap((p) => [
    p.desde,
    fechaValida(p.hasta) ? sumarDias(p.hasta, 1) : ''
  ]), ...confirmadas.map((r) => r.desde)]
  const fechas = new Set([inicio, ...cambios.filter((f) => fechaValida(f) && f >= inicio && f <= hasta)])
  const conCapacidad = [...fechas].every((fecha) => {
    const ocupadas = confirmadas.filter((r) => r.desde <= fecha && r.hasta >= fecha).length
    return capacidadEquipoEnFecha(producto, prestamos, fecha, hoy, unidadExcluida) > ocupadas
  })
  if (!conCapacidad) return false

  // Tener una unidad libre cada día no basta si ninguna cubre todo el intervalo.
  const asignados = prestamos.filter((p) => p.unidad)
  return unidadesActivas(producto).some((unidad) =>
    [...fechas].every((fecha) =>
      capacidadEquipoEnFecha({ unidades: [unidad] }, asignados, fecha, hoy, unidadExcluida) > 0
    )
  )
}

// Usa la misma capacidad y los mismos puntos de cambio que reservas y catálogo.
// Además, asignar esta unidad no debe desplazar reservas ya confirmadas.
export function unidadesDisponiblesEnRango(producto, prestamos, confirmadas, desde, hasta, hoy = hoyISO()) {
  if (!producto || !hayCupoEquipo(producto, prestamos, confirmadas, desde, hasta, hoy)) return []
  return unidadesActivas(producto).filter((unidad) => {
    if (!hayCupoEquipo({ unidades: [unidad] }, prestamos, [], desde, hasta, hoy)) return false
    const asignado = { unidad: unidad.codigo, estadoApi: 'aprobado', desde, hasta }
    const anteriores = []
    return confirmadas.every((reserva) => {
      const disponible = hayCupoEquipo(producto, [...prestamos, asignado], anteriores, reserva.desde, reserva.hasta, hoy)
      anteriores.push(reserva)
      return disponible
    })
  })
}
