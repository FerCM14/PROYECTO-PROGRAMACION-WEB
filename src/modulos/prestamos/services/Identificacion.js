// src/modulos/prestamos/services/Identificacion.js
// HU-4 · Préstamos contra el API REST (/prestamos). Ya no se guardan en localStorage.
// Un préstamo es la misma solicitud desde que se aprueba (código PRE-AAAA-NNNN y unidad asignada):
//   Aprobada (aprobado) → Entregada (activo) → Devuelta (devuelto)
//   Registrar entrega  → PUT /prestamos/:id/entrega    { fechaEntrega ISO, accesoriosEntregados, observacionesEntrega }
//   Préstamos vigentes → GET /prestamos/vigentes?q&vencimiento&page&limit  → { data, resumen, meta }
//   Devolución básica  → PUT /prestamos/:id/devolucion { fechaDevolucionReal? }
// El cambio de la unidad a "Prestada" (al entregar) y a "Disponible" (al devolver) lo hace el API en la misma transacción.
import { apiGet, apiPut, ErrorApi } from '../../../shared/api'
import { prestamoDesdeApi, registros, buscarRegistro, refrescarRegistro } from './RegistroPrestamos'
// Cruce con Equipo: al entregar o devolver cambia el estado de la unidad; se recarga el producto para verlo.
import { cargarProducto } from '../../equipos/services/Producto'
import { hoyISO } from '../../../shared/utils/fechas.js'

export { cargarPrestamos, asegurarPrestamos, estadoPrestamos, limpiarPrestamos } from './RegistroPrestamos'

const ES_PRESTAMO = ['aprobado', 'activo', 'devuelto']

/* ---------- Consultas (síncronas, sobre la caché) ---------- */

// Préstamos con unidad asignada: aprobados (pendientes de entrega), entregados y devueltos.
export function obtenerPrestamos() {
  return registros().filter((p) => ES_PRESTAMO.includes(p.estadoApi))
}

// Por id numérico o por código (PRE-2026-0001).
export function obtenerPrestamo(clave) {
  const p = buscarRegistro(clave)
  return p && ES_PRESTAMO.includes(p.estadoApi) ? p : null
}

// La solicitud y el préstamo son el mismo registro: se busca por id o código de la solicitud.
export function obtenerPrestamoDeSolicitud(clave) {
  return obtenerPrestamo(clave)
}

// Préstamos que el estudiante ya recibió (entregados o devueltos).
export function contarPrestamosDe(correo) {
  const buscado = String(correo || '').trim().toLowerCase()
  return registros().filter((p) => p.correo.toLowerCase() === buscado && ['activo', 'devuelto'].includes(p.estadoApi)).length
}

// Próxima devolución pactada entre los préstamos entregados de un producto (o de sus unidades).
export function proximaDevolucionDe(producto, hoy = hoyISO()) {
  if (!producto) return undefined
  const codigos = new Set((producto.unidades || []).map((u) => u.codigo))
  const fechas = registros()
    .filter((p) => p.estadoApi === 'activo' && (p.productoId === producto.id || codigos.has(p.unidad)) && p.hasta >= hoy)
    .map((p) => p.hasta)
    .sort()
  return fechas[0]
}

/* ---------- Errores del API → resultado para la vista ---------- */

function resultadoDeError(error) {
  if (!(error instanceof ErrorApi) || error.status === 0 || error.status >= 500) throw error
  return { ok: false, motivo: error.message, status: error.status, errores: error.errores || {} }
}

async function recargarProducto(prestamo) {
  if (prestamo?.productoId) await cargarProducto(prestamo.productoId).catch(() => null)
}

/* ---------- Registrar entrega (PUT /prestamos/:id/entrega) ---------- */

// "AAAA-MM-DDTHH:mm" (input datetime-local, hora del navegador) → ISO con zona, como exige el API.
export function fechaHoraIso(valor) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(valor)) return null
  const fecha = new Date(valor)
  return Number.isFinite(fecha.getTime()) ? fecha.toISOString() : null
}

// datos: { fechaEntrega: 'AAAA-MM-DDTHH:mm', accesorios: [{ nombre, entregado }], observaciones }
// Resultado: { ok: true, prestamo } | { ok: false, motivo, errores }
export async function registrarEntrega(id, { fechaEntrega, accesorios = [], observaciones = '' }) {
  const fecha = fechaHoraIso(fechaEntrega)
  if (!fecha) return { ok: false, motivo: 'Indica una fecha y hora de entrega válidas.', errores: { fechaEntrega: 'Fecha inválida.' } }
  if (!Array.isArray(accesorios) || accesorios.some((a) => !a || typeof a.nombre !== 'string' || typeof a.entregado !== 'boolean')) {
    return { ok: false, motivo: 'Revisa los accesorios entregados.' }
  }
  const cuerpo = { fechaEntrega: fecha, accesoriosEntregados: accesorios.map((a) => ({ nombre: a.nombre, entregado: a.entregado })) }
  const nota = String(observaciones || '').trim()
  if (nota) cuerpo.observacionesEntrega = nota
  try {
    const respuesta = await apiPut(`/prestamos/${Number(id)}/entrega`, cuerpo)
    const prestamo = (await refrescarRegistro(id, respuesta)) || prestamoDesdeApi(respuesta)
    await recargarProducto(prestamo) // la unidad pasó a "Prestada" en el API
    return { ok: true, prestamo }
  } catch (error) {
    const resultado = resultadoDeError(error)
    if ([404, 409].includes(resultado.status)) await refrescarRegistro(id)
    return resultado
  }
}

/* ---------- Préstamos vigentes (GET /prestamos/vigentes) ---------- */

// vencimiento: 'todos' | 'vencidos' | 'hoy' | 'proximos'. Trae todas las páginas (limit 50).
// Resultado: { prestamos, resumen: { total, vencidos, hoy, proximos, sinFecha } }
export async function obtenerVigentes({ q = '', vencimiento = 'todos' } = {}) {
  const prestamos = []
  let resumen = { total: 0, vencidos: 0, hoy: 0, proximos: 0, sinFecha: 0 }
  for (let page = 1; ; page += 1) {
    const r = await apiGet('/prestamos/vigentes', { q: q.trim() || undefined, vencimiento: vencimiento === 'todos' ? undefined : vencimiento, page, limit: 50 })
    prestamos.push(...(r?.data || []).map(prestamoDesdeApi))
    resumen = r?.resumen || resumen
    if (page >= (r?.meta?.totalPages || 1)) break
  }
  return { prestamos, resumen }
}

/* ---------- Devolución básica (PUT /prestamos/:id/devolucion) ---------- */

// datos.fechaRetorno: 'AAAA-MM-DD' (opcional). Hoy o vacío → el API usa la hora actual.
// Un día anterior se envía a las 23:59 de Lima (no puede ser futura ni anterior a la entrega).
// Daños, penalidades y derivación a mantenimiento quedan fuera de HU-4.
export async function registrarDevolucion(id, datos = {}) {
  const dia = String(datos.fechaRetorno || '').slice(0, 10)
  const cuerpo = dia && dia < hoyISO() ? { fechaDevolucionReal: `${dia}T23:59:00-05:00` } : {}
  try {
    const respuesta = await apiPut(`/prestamos/${Number(id)}/devolucion`, cuerpo)
    const prestamo = (await refrescarRegistro(id, respuesta)) || prestamoDesdeApi(respuesta)
    await recargarProducto(prestamo) // la unidad volvió a "Disponible" en el API
    return { ok: true, prestamo }
  } catch (error) {
    const resultado = resultadoDeError(error)
    if ([404, 409].includes(resultado.status)) await refrescarRegistro(id)
    return resultado
  }
}

/* ---------- Renovación: fuera de HU-1 a HU-4 ---------- */
// El API no expone renovación en este alcance; la vista muestra el motivo y no escribe nada.
const SIN_RENOVACION = 'La renovación de préstamos no está disponible en esta versión.'

export function limiteRenovacion() {
  return null
}

export function errorRenovacionPrestamo() {
  return SIN_RENOVACION
}

export async function renovarPrestamo() {
  return { ok: false, motivo: 'renovacion-no-disponible', mensaje: SIN_RENOVACION }
}
