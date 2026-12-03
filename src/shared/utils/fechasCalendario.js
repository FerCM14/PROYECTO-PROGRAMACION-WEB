// Fechas ISO (AAAA-MM-DD) usadas por el formulario de solicitud y la disponibilidad.
// Copia exacta de las ayudas que vivían en equipos/services/Disponibilidad.js.

const DIA_MS = 24 * 60 * 60 * 1000

export function aFecha(iso) {
  const [anio, mes, dia] = iso.split('-').map(Number)
  return new Date(anio, mes - 1, dia)
}

export function aISO(fecha) {
  const anio = fecha.getFullYear()
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${anio}-${mes}-${dia}`
}

export function hoyISO() {
  return aISO(new Date())
}

export function sumarDias(iso, dias) {
  const fecha = aFecha(iso)
  fecha.setDate(fecha.getDate() + dias)
  return aISO(fecha)
}

// devolución - inicio
export function diferenciaDias(desde, hasta) {
  return Math.round((aFecha(hasta) - aFecha(desde)) / DIA_MS)
}

export function formatearFecha(iso) {
  const [anio, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${anio}`
}

export function formatearCorto(iso) {
  const [, mes, dia] = iso.split('-')
  return `${dia}/${mes}`
}

