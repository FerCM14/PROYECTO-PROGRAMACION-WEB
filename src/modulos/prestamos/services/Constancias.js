// HU-4 · Constancia de entrega: GET /prestamos/:id/constancia.
// El API la genera al registrar la entrega y la guarda como copia fija (cambios posteriores del perfil,
// del equipo o de la unidad no la alteran). La puede consultar el encargado o el propio estudiante.
import { apiGet, ErrorApi } from '../../../shared/api'
import { formatearFecha } from '../../../shared/utils/fechas'

const ZONA = 'America/Lima'

function diaYHora(iso) {
  const fecha = new Date(iso)
  if (!iso || !Number.isFinite(fecha.getTime())) return '—'
  const dia = fecha.toLocaleDateString('en-CA', { timeZone: ZONA })
  const hora = fecha.toLocaleTimeString('en-GB', { timeZone: ZONA, hour: '2-digit', minute: '2-digit' })
  return `${formatearFecha(dia)} ${hora}`
}

// Constancia del API → datos que muestran ConstanciaEntrega y el PDF.
// extra: datos de la solicitud que la constancia no guarda (curso).
export function constanciaDesdeApi(c, extra = {}) {
  if (!c) return null
  const producto = c.producto || {}
  const marcaModelo = [producto.marca, producto.modelo].filter(Boolean).join(' ')
  return {
    id: c.prestamoId,
    codigo: c.codigo,
    estudiante: c.estudiante?.nombre || c.estudiante?.correo || '',
    estudianteSub: c.estudiante?.correo || '',
    curso: extra.curso || '',
    docente: extra.docente || '',
    encargado: c.encargado?.nombre || '',
    equipo: [producto.nombre, marcaModelo && `(${marcaModelo})`].filter(Boolean).join(' ') || 'Equipo',
    unidad: c.unidad?.codigo || '',
    almacen: c.unidad?.ubicacion || 'Almacén de equipos',
    entrega: diaYHora(c.fechaEntrega),
    devolucion: `${formatearFecha(String(c.fechaDevolucionPactada || '').slice(0, 10))} · 19:00`,
    accesorios: (c.accesoriosEntregados || []).map((a) => ({ nombre: a.nombre, entregado: Boolean(a.entregado) })),
    observaciones: c.observacionesEntrega || '',
    penalidad: Number(c.penalizacionDiaria ?? 0)
  }
}

// Compatibilidad con las vistas: misma forma que constanciaDesdeApi.
export const datosConstancia = constanciaDesdeApi

// Resultado: { ok: true, constancia } | { ok: false, motivo, mensaje }
//   motivo: 'sin-constancia' (404: aún no se entrega) | 'sin-permiso' (403)
export async function obtenerConstancia(id, extra = {}) {
  try {
    const c = await apiGet(`/prestamos/${Number(id)}/constancia`)
    return { ok: true, constancia: constanciaDesdeApi(c, extra) }
  } catch (error) {
    if (!(error instanceof ErrorApi) || error.status === 0 || error.status >= 500) throw error
    return { ok: false, motivo: error.status === 403 ? 'sin-permiso' : 'sin-constancia', mensaje: error.message }
  }
}

// Constancia de una solicitud de "Mis solicitudes" o de la bandeja (usa su id y su curso).
export function constanciaDeSolicitud(solicitud) {
  if (!solicitud?.id) return Promise.resolve({ ok: false, motivo: 'sin-constancia', mensaje: 'La solicitud no tiene préstamo.' })
  return obtenerConstancia(solicitud.id, { curso: solicitud.curso })
}
