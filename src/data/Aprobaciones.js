import { guardarDato } from './almacenamiento'
import { PRODUCTOS, obtenerProducto } from './Producto'
const CLAVE_SOLICITUDES = 'solicitudes'

// Los nombres de campo de la solicitud pueden variar: se toma el primero que exista
export const pick = (obj, claves, defecto = '') => {
  for (const c of claves) if (obj[c] !== undefined && obj[c] !== null && obj[c] !== '') return obj[c]
  return defecto
}
export const claveDe = (obj, claves, defecto) => claves.find((c) => obj[c] !== undefined) || defecto

export const desdeDe = (s) => pick(s, ['fechaInicio', 'desde', 'inicio', 'fechaRecojo'])
export const hastaDe = (s) => pick(s, ['fechaFin', 'hasta', 'fin', 'fechaDevolucion', 'devolucion'])
export const equipoDe = (s) => pick(s, ['equipo', 'nombreEquipo', 'producto', 'nombreProducto'])
export const motivoDe = (s) => pick(s, ['motivo', 'proposito', 'uso', 'descripcion'])

export function buscarProducto(s) {
  const id = pick(s, ['productoId', 'idProducto', 'equipoId', 'idEquipo'], null)
  if (id !== null) return obtenerProducto(id)
  const codigo = pick(s, ['codigoProducto', 'codigoEquipo'], null)
  const nombre = String(equipoDe(s)).toLowerCase()
  const p = PRODUCTOS.find(
    (x) => (codigo && x.codigo === codigo) || (nombre && x.nombre.toLowerCase() === nombre)
  )
  return p ? obtenerProducto(p.id) : null
}

export const fmt = (iso, conAnio = true) => {
  if (!iso) return '—'
  const [a, m, d] = String(iso).slice(0, 10).split('-')
  return conAnio ? `${d}/${m}/${a}` : `${d}/${m}`
}

export const sumarDias = (iso, dias) => {
  const f = new Date(`${iso}T12:00:00`)
  f.setDate(f.getDate() + dias)
  return f.toISOString().slice(0, 10)
}

export const soles = (n) => `S/ ${Number(n || 0).toFixed(2)}`

export function antiguedad(s) {
  const base = s.creada || s.fecha
  if (!base) return '—'
  const ms = Date.now() - new Date(String(base).length > 10 ? base : `${base}T00:00:00`).getTime()
  const horas = Math.floor(ms / 36e5)
  if (horas < 1) return 'hace un momento'
  if (horas < 24) return `hace ${horas} h`
  return `hace ${Math.floor(horas / 24)} d`
}

export function guardarCambios(codigo, cambios) {
  try {
    const lista = JSON.parse(localStorage.getItem(CLAVE_SOLICITUDES)) || []
    guardarDato(
      CLAVE_SOLICITUDES,
      JSON.stringify(lista.map((s) => (s.codigo === codigo ? { ...s, ...cambios } : s)))
    )
  } catch {
    throw new Error('No se pudo guardar la solicitud en este navegador.')
  }
}

// Unidades "Disponible" que no están asignadas a otra solicitud que se cruce con el rango
export function unidadesLibres(producto, desde, hasta, todas, codigoActual) {
  if (!producto) return []
  return producto.unidades.filter((u) => {
    if (u.estado !== 'Disponible') return false
    return !todas.some(
      (o) =>
        o.codigo !== codigoActual &&
        ['Aprobada', 'Entregada'].includes(o.estado) &&
        o.unidad === u.codigo &&
        desdeDe(o) <= hasta &&
        hastaDe(o) >= desde
    )
  })
}

