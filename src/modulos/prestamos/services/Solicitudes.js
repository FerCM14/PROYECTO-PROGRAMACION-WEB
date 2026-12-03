// HU-3 · Solicitudes del estudiante contra el API REST (/prestamos).
// Una solicitud es un préstamo en estado "pendiente" (UI: "Enviada"). Ya no se guarda en localStorage.
//   Solicitar        → POST   /prestamos            { productoId, fechaInicio, fechaDevolucion, curso, motivo }
//   Mis solicitudes  → GET    /prestamos?estado=&page=&limit=   → { data, meta, contadores }
//   Retirar          → DELETE /prestamos/:id/retirar (solo mientras está pendiente)
import { apiGet, apiPost, apiDelete, ErrorApi } from '../../../shared/api'
import { estadoPrestamoApi, ESTADO_PRESTAMO_UI } from '../../../shared/estados'
import { prestamoDesdeApi, registros, guardarRegistro, quitarRegistro } from './RegistroPrestamos'

const avisar = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event('datos-actualizados')) }

// Préstamo del API → forma que usan las vistas de solicitudes (el mapeo vive en RegistroPrestamos).
export const solicitudDesdeApi = prestamoDesdeApi

/* ---------- Solicitar (POST /prestamos) ---------- */

// datos: { productoId, inicio, devolucion, curso, motivo }
// Resultado: { ok: true, solicitud }
//          | { ok: false, motivo: 'sin-cupo' | 'no-habilitado' | 'validacion' | 'no-encontrado', mensaje, errores }
// Los errores de red o del servidor (5xx) se lanzan para que la vista muestre su aviso general.
export async function registrarSolicitud(datos) {
  try {
    const creado = await apiPost('/prestamos', {
      productoId: Number(datos.productoId),
      fechaInicio: datos.inicio,
      fechaDevolucion: datos.devolucion,
      curso: datos.curso,
      motivo: String(datos.motivo || '').trim()
    })
    return { ok: true, solicitud: guardarRegistro(creado) || solicitudDesdeApi(creado) }
  } catch (error) {
    if (!(error instanceof ErrorApi) || error.status === 0 || error.status >= 500) throw error
    const base = { ok: false, mensaje: error.message, errores: error.errores || {} }
    if (error.status === 409) {
      // El API usa 409 para "sin unidades libres en las fechas" y para "cuenta con deuda / no habilitada".
      const sinCupo = /unidades libres|comprometido|no está disponible/i.test(error.message)
      return { ...base, motivo: sinCupo ? 'sin-cupo' : 'no-habilitado' }
    }
    if (error.status === 404) return { ...base, motivo: 'no-encontrado' }
    return { ...base, motivo: 'validacion' }
  }
}

export const crearSolicitud = registrarSolicitud

/* ---------- Mis solicitudes (GET /prestamos?estado&page) ---------- */

export const POR_PAGINA = 10

// estado: etiqueta de la UI ('Enviada', ...) o 'todos'. Devuelve { solicitudes, meta, contadores } con contadores por etiqueta.
export async function obtenerMisSolicitudes({ estado = 'todos', page = 1, limit = POR_PAGINA } = {}) {
  const estadoApi = estado === 'todos' ? undefined : estadoPrestamoApi(estado)
  if (estado !== 'todos' && !estadoApi) throw new Error(`Estado desconocido: ${estado}`)
  const respuesta = await apiGet('/prestamos', { estado: estadoApi, page, limit })
  const contadores = Object.fromEntries(
    Object.entries(ESTADO_PRESTAMO_UI).map(([api, ui]) => [ui, Number(respuesta?.contadores?.[api] || 0)])
  )
  return {
    solicitudes: (respuesta?.data || []).map(solicitudDesdeApi),
    meta: respuesta?.meta || { total: 0, page, limit, totalPages: 1 },
    contadores
  }
}

/* ---------- Retirar (DELETE /prestamos/:id/retirar) ---------- */

// Resultado: { ok: true } | { ok: false, motivo: 'no-retirable' | 'no-encontrada', mensaje }
export async function retirarSolicitud(id) {
  try {
    await apiDelete(`/prestamos/${Number(id)}/retirar`)
    quitarRegistro(id)
    avisar()
    return { ok: true }
  } catch (error) {
    if (!(error instanceof ErrorApi) || error.status === 0 || error.status >= 500) throw error
    return { ok: false, motivo: error.status === 404 ? 'no-encontrada' : 'no-retirable', mensaje: error.message }
  }
}

/* ---------- Vista del encargado (HU-4): lecturas síncronas sobre la bandeja cargada ---------- */
// La caché se llena con GET /prestamos/bandeja (encargado) o GET /prestamos (estudiante): ver RegistroPrestamos.
export const ESTADO_PENDIENTE = 'Enviada'

const masReciente = (a, b) => String(b.creada).localeCompare(String(a.creada)) || b.id - a.id

export function obtenerTodasLasSolicitudes() {
  return [...registros()].sort(masReciente)
}

// Solicitudes de un estudiante (por correo); sin correo, todas.
export function obtenerSolicitudes(correo) {
  const buscado = String(correo || '').trim().toLowerCase()
  const todas = obtenerTodasLasSolicitudes()
  return buscado ? todas.filter((s) => s.correo.toLowerCase() === buscado) : todas
}

// Última solicitud registrada de un producto (o de cualquiera de sus unidades).
export function ultimaSolicitudProducto(producto) {
  if (!producto) return null
  const codigos = new Set((producto.unidades || []).map((u) => u.codigo))
  return obtenerTodasLasSolicitudes().find((s) => s.productoId === producto.id || (s.unidad && codigos.has(s.unidad))) || null
}

export function contarSolicitudesPendientes() {
  return registros().filter((s) => s.estadoApi === 'pendiente').length
}
