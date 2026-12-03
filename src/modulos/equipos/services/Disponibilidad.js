import { obtenerProducto } from './Producto.js'
// TODO(API): cruce con otra entidad: la disponibilidad por fechas cruza reservas; lo resolverá el servidor (GET /equipos/:id/disponibilidad).
import { calcularEstados, obtenerTodasLasReservas } from '../../reservas/services/Reservas.js'
import { hayCupoEquipo, prestamosComprometidos } from './CupoEquipo.js'

import { hoyISO, sumarDias } from '../../../shared/utils/fechasCalendario'

export function consultarCupoSolicitud(idProducto, hoy = hoyISO()) {
  try {
    for (const clave of ['prestamos', 'reservas', 'calendario-reservas']) {
      if (!Array.isArray(JSON.parse(localStorage.getItem(clave)) ?? [])) return () => false
    }
    const producto = obtenerProducto(idProducto)
    if (!producto) return () => false
    const prestamos = prestamosComprometidos(producto)
    const reservas = obtenerTodasLasReservas({ migrar: false }).filter((r) => Number(r.productoId) === producto.id)
    const estados = calcularEstados(reservas, hoy)
    const confirmadas = reservas.filter((r) => estados[r.id]?.estado === 'Confirmada')
    return (desde, hasta) => hayCupoEquipo(producto, prestamos, confirmadas, desde, hasta, hoy)
  } catch {
    return () => false
  }
}

export function proximoRangoConCupo(hayCupo, desde, dias = 5) {
  let candidato = desde

  for (let i = 0; i < 60; i += 1) {
    const fin = sumarDias(candidato, dias)
    if (hayCupo(candidato, fin)) return { inicio: candidato, fin }
    candidato = sumarDias(candidato, 1)
  }

  return null
}
