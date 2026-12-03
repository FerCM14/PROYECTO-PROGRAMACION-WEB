// HU-4 · Bandeja del encargado contra el API REST (/prestamos). Ya no usa localStorage.
//   Bandeja                → GET /prestamos/bandeja?estado&q&productoId&categoria&desde&hasta&page&limit
//   Unidades para asignar  → GET /prestamos/:id/unidades-disponibles
//   Aprobar                → PUT /prestamos/:id/aprobar      { equipoId, motivoAprobacion?, autorizacionVerificada? }
//   Rechazar               → PUT /prestamos/:id/rechazar     { motivoRechazo, detalle? }
//   Reprogramar            → PUT /prestamos/:id/reprogramar  { fechaInicio, fechaDevolucion }
// El API valida estado de la solicitud, cuenta y deuda del solicitante, duración y cupo en la misma transacción.
import { apiGet, apiPut, ErrorApi } from '../../../shared/api'
import { estadoPrestamoApi, ESTADO_PRESTAMO_UI } from '../../../shared/estados'
import { prestamoDesdeApi, registros, refrescarRegistro } from './RegistroPrestamos'
// Cruce con Equipo: datos del producto (nombre, unidades, duración) para mostrar y proponer fechas.
import { PRODUCTOS, obtenerProducto } from '../../equipos/services/Producto'
import { hoyISO, diferenciaDias, sumarDias as sumarFecha } from '../../../shared/utils/fechas'

/* ---------- Lectura de campos y formato (las vistas los usan tal cual) ---------- */

export const pick = (obj, claves, defecto = '') => {
  for (const c of claves) if (obj[c] !== undefined && obj[c] !== null && obj[c] !== '') return obj[c]
  return defecto
}
export const claveDe = (obj, claves, defecto) => claves.find((c) => obj[c] !== undefined) || defecto

export const desdeDe = (s) => pick(s, ['desde', 'inicio', 'fechaInicio'])
export const hastaDe = (s) => pick(s, ['hasta', 'devolucion', 'fechaDevolucion'])
export const equipoDe = (s) => pick(s, ['equipo', 'nombreEquipo', 'producto'])
export const motivoDe = (s) => pick(s, ['motivo', 'proposito', 'descripcion'])

export function buscarProducto(s) {
  if (!s) return null
  if (s.productoId !== null && s.productoId !== undefined) return obtenerProducto(s.productoId)
  const unidad = s.unidad
  return unidad ? PRODUCTOS.find((p) => p.unidades?.some((u) => u.codigo === unidad)) || null : null
}

export const fmt = (iso, conAnio = true) => {
  if (!iso) return '—'
  const [a, m, d] = String(iso).slice(0, 10).split('-')
  return conAnio ? `${d}/${m}/${a}` : `${d}/${m}`
}

export const sumarDias = (iso, dias) => sumarFecha(iso, dias)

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

// Deuda del solicitante: la trae la bandeja (usuario.deudaPendiente). El API la vuelve a validar al aprobar.
export function deudaEstudiante(cuenta) {
  const monto = Number(cuenta?.deuda?.monto) || 0
  return monto > 0 ? { ...cuenta.deuda, monto } : null
}

/* ---------- Errores del API → resultado para la vista ---------- */

// { ok: false, motivo: mensaje legible, status, errores }. Red y 5xx se lanzan.
function resultadoDeError(error) {
  if (!(error instanceof ErrorApi) || error.status === 0 || error.status >= 500) throw error
  return { ok: false, motivo: error.message, status: error.status, errores: error.errores || {} }
}

async function escribir(id, ruta, cuerpo) {
  try {
    const respuesta = await apiPut(`/prestamos/${Number(id)}/${ruta}`, cuerpo)
    const prestamo = await refrescarRegistro(id, respuesta)
    return { ok: true, prestamo: prestamo || prestamoDesdeApi(respuesta) }
  } catch (error) {
    const resultado = resultadoDeError(error)
    // 404/409: la solicitud cambió o fue retirada; se refresca para que la bandeja muestre su estado real.
    if ([404, 409].includes(resultado.status)) await refrescarRegistro(id)
    return resultado
  }
}

/* ---------- Bandeja paginada (GET /prestamos/bandeja) ---------- */

// filtros de la vista: { estado: 'Enviada' | ... | 'todas', q, productoId, categoria, desde, hasta, page, limit }
export async function obtenerBandeja({ estado = 'todas', q, productoId, categoria, desde, hasta, page = 1, limit = 10 } = {}) {
  const estadoApi = ['todas', 'todos'].includes(estado) ? undefined : estadoPrestamoApi(estado)
  if (!['todas', 'todos'].includes(estado) && !estadoApi) throw new Error(`Estado desconocido: ${estado}`)
  const r = await apiGet('/prestamos/bandeja', {
    estado: estadoApi,
    q: q?.trim() || undefined,
    productoId: productoId || undefined,
    categoria: categoria && categoria !== 'todas' ? categoria : undefined,
    desde: desde || undefined,
    hasta: hasta || undefined,
    page,
    limit
  })
  return {
    solicitudes: (r?.data || []).map(prestamoDesdeApi),
    meta: r?.meta || { total: 0, page, limit, totalPages: 1 },
    contadores: Object.fromEntries(Object.entries(ESTADO_PRESTAMO_UI).map(([api, ui]) => [ui, Number(r?.contadores?.[api] || 0)]))
  }
}

/* ---------- Asignación de unidad (GET /prestamos/:id/unidades-disponibles) ---------- */

// Unidades libres en todo el rango de la solicitud: [{ id, codigo, estado, ubicacion }].
// Resultado: { ok: true, unidades } | { ok: false, motivo, status }
export async function unidadesLibres(id) {
  try {
    const unidades = await apiGet(`/prestamos/${Number(id)}/unidades-disponibles`)
    return { ok: true, unidades: Array.isArray(unidades) ? unidades : [] }
  } catch (error) {
    const resultado = resultadoDeError(error)
    if ([404, 409].includes(resultado.status)) await refrescarRegistro(id)
    return resultado
  }
}
export const consultarUnidadesDisponibles = unidadesLibres

/* ---------- Aprobar / rechazar / reprogramar ---------- */

// equipoId: id numérico de la unidad elegida entre las que devolvió unidadesLibres.
export async function aprobarSolicitud(id, equipoId, { autorizacionVerificada, motivoAprobacion } = {}) {
  const unidad = Number(equipoId)
  if (!Number.isInteger(unidad) || unidad <= 0) return { ok: false, motivo: 'Selecciona una unidad para aprobar.' }
  const cuerpo = { equipoId: unidad }
  if (autorizacionVerificada !== undefined) cuerpo.autorizacionVerificada = Boolean(autorizacionVerificada)
  if (motivoAprobacion?.trim()) cuerpo.motivoAprobacion = motivoAprobacion.trim()
  return escribir(id, 'aprobar', cuerpo)
}

export const MOTIVOS_RECHAZO = ['Penalidad pendiente', 'Sin unidades disponibles', 'Equipo en mantenimiento', 'Datos incompletos', 'Otro']

export async function rechazarSolicitud(id, motivo, detalle = '') {
  if (!MOTIVOS_RECHAZO.includes(motivo)) return { ok: false, motivo: 'Selecciona un motivo de rechazo válido.' }
  const texto = String(detalle || '').trim()
  if (motivo === 'Otro' && !texto) return { ok: false, motivo: 'Describe el motivo del rechazo.' }
  return escribir(id, 'rechazar', texto ? { motivoRechazo: motivo, detalle: texto } : { motivoRechazo: motivo })
}

// propuesta: { inicio, fin } (AAAA-MM-DD). La solicitud sigue pendiente con las nuevas fechas.
export async function reprogramarSolicitud(id, propuesta) {
  if (!propuesta?.inicio || !propuesta?.fin) return { ok: false, motivo: 'No se encontró un rango disponible.' }
  const resultado = await escribir(id, 'reprogramar', { fechaInicio: propuesta.inicio, fechaDevolucion: propuesta.fin })
  return resultado.ok ? { ...resultado, propuesta: { ...propuesta, dias: diferenciaDias(propuesta.inicio, propuesta.fin) } } : resultado
}

/* ---------- Propuesta de nuevas fechas ---------- */
// Sugerencia local con el mismo criterio de cupo del API (préstamos aprobados/activos con unidad asignada).
// Es solo una propuesta: PUT /prestamos/:id/reprogramar la vuelve a validar y responde 409 si ya no hay cupo.

function ocupaRango(otro, inicio, fin, hoy) {
  if (!otro.desde || !otro.hasta || otro.desde > otro.hasta) return true
  // Un préstamo entregado y vencido sigue ocupando la unidad hasta su devolución.
  if (otro.estadoApi === 'activo') return otro.hasta < hoy || inicio <= otro.hasta
  return otro.desde <= fin && otro.hasta >= inicio
}

export function unidadesLibresEnRango(producto, compromisos, inicio, fin, hoy = hoyISO(), idExcluido = null) {
  if (!producto || !inicio || !fin || inicio > fin || fin < hoy) return []
  const otros = compromisos.filter((p) => p.id !== idExcluido && ['aprobado', 'activo'].includes(p.estadoApi))
  if (otros.some((p) => !p.unidad && ocupaRango(p, inicio, fin, hoy))) return []
  return (producto.unidades || []).filter((u) => {
    if (!['Disponible', 'Prestada'].includes(u.estado)) return false
    if (u.estado === 'Prestada' && !otros.some((p) => p.unidad === u.codigo && p.estadoApi === 'activo')) return false
    return !otros.some((p) => p.unidad === u.codigo && ocupaRango(p, inicio, fin, hoy))
  })
}

export function proponerFechas(solicitud, hoy = hoyISO(), compromisos = registros()) {
  const producto = buscarProducto(solicitud)
  if (!producto) return null
  const original = diferenciaDias(desdeDe(solicitud), hastaDe(solicitud))
  const dias = Math.min(original !== null && original >= 0 ? original : 5, producto.duracionMax ?? Infinity)
  const propios = compromisos.filter((p) => p.productoId === producto.id || producto.unidades?.some((u) => u.codigo === p.unidad))
  let inicio = sumarFecha(desdeDe(solicitud), 1)
  if (!inicio || inicio < hoy) inicio = hoy
  for (let i = 0; i < 60; i += 1) {
    const fin = sumarFecha(inicio, dias)
    if (unidadesLibresEnRango(producto, propios, inicio, fin, hoy, solicitud.id).length) return { inicio, fin, dias }
    inicio = sumarFecha(inicio, 1)
  }
  return null
}
