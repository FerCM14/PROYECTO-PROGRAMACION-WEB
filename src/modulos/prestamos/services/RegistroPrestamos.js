// Préstamos en memoria (HU-3/HU-4). Una solicitud y su préstamo son el mismo registro del API (/prestamos):
//   pendiente → aprobado (unidad asignada, código PRE-) → activo (entregado) → devuelto  |  rechazado
// La caché da lecturas síncronas a las vistas; se llena según el rol de la sesión:
//   encargado            → GET /prestamos/bandeja?page=&limit=50 (todas las páginas; trae estado y deuda del solicitante)
//   estudiante/profesor  → GET /prestamos (solo los suyos)
// Las escrituras (aprobar, rechazar, entregar…) refrescan el registro con GET /prestamos/:id.
import { apiGet, ErrorApi } from '../../../shared/api'
import { estadoPrestamoUI } from '../../../shared/estados'

const POR_PAGINA_BANDEJA = 50

let REGISTROS = []
const CRUDOS = new Map() // id → préstamo tal como llegó del API (para fusionar refrescos parciales)
let rolCargado = null
let cargaEnCurso = null
let ultimoError = ''
let version = 0

const avisar = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event('datos-actualizados')) }

// "2026-12-05T00:00:00.000Z" → "2026-12-05" (el API guarda los días planificados a medianoche UTC).
export const soloFecha = (valor) => (typeof valor === 'string' ? valor.slice(0, 10) : valor instanceof Date ? valor.toISOString().slice(0, 10) : '')

// Día (AAAA-MM-DD) de una fecha-hora en la zona del almacén.
const diaEnLima = (iso) => {
  const fecha = new Date(iso)
  return iso && Number.isFinite(fecha.getTime()) ? fecha.toLocaleDateString('en-CA', { timeZone: 'America/Lima' }) : ''
}

// Días entre la devolución pactada y la real (0 si se devolvió a tiempo o aún no se devuelve).
function diasDeRetraso(pactada, real) {
  const dia = diaEnLima(real)
  if (!pactada || !dia) return 0
  return Math.max(0, Math.round((Date.parse(`${dia}T00:00:00Z`) - Date.parse(`${pactada}T00:00:00Z`)) / 864e5))
}

function solicitanteDesdeApi(u) {
  if (!u) return null
  const deuda = Number(u.deudaPendiente || 0)
  return {
    id: u.id,
    nombres: u.nombre || '',
    apellidos: '',
    correo: u.correo || '',
    estado: u.estado || '',
    deuda: deuda > 0 ? { monto: deuda } : null,
    bloqueada: Boolean(u.estado) && u.estado !== 'activo'
  }
}

// Préstamo del API → registro que usan las vistas (solicitudes del estudiante y bandeja del encargado).
export function prestamoDesdeApi(p) {
  const inicio = soloFecha(p.fechaInicio)
  const devolucion = soloFecha(p.fechaDevolucion)
  const entregado = Boolean(p.fechaEntrega)
  return {
    id: p.id,
    codigo: p.codigo || `SOL-${String(p.id).padStart(4, '0')}`,
    prestamo: p.codigo || '', // PRE-AAAA-NNNN desde la aprobación
    estado: estadoPrestamoUI(p.estado), // 'Enviada' | 'Aprobada' | 'Entregada' | 'Devuelta' | 'Rechazada'
    estadoApi: p.estado,
    productoId: p.productoId ?? p.producto?.id ?? null,
    equipoId: p.equipoId ?? p.equipo?.id ?? null,
    equipo: p.producto?.nombre || p.equipo?.nombre || 'Equipo',
    unidad: p.equipo?.codigo || '', // unidad asignada al aprobar
    ubicacion: p.equipo?.ubicacion || '',
    inicio,
    devolucion,
    desde: inicio,
    hasta: devolucion,
    fecha: soloFecha(p.createdAt),
    creada: p.createdAt || '',
    curso: p.curso || '',
    motivo: p.motivo || '',
    motivoRechazo: p.motivoRechazo || '',
    correo: p.usuario?.correo || '',
    usuarioId: p.usuarioId ?? p.usuario?.id ?? null,
    solicitante: solicitanteDesdeApi(p.usuario),
    aprobadoEn: p.aprobadoEn || '',
    fechaEntrega: p.fechaEntrega || '',
    fechaDevolucionReal: p.fechaDevolucionReal || '',
    diasRetraso: diasDeRetraso(devolucion, p.fechaDevolucionReal),
    entrega: entregado
      ? { fechaEntrega: p.fechaEntrega, accesorios: p.accesoriosEntregados || [], observaciones: p.observacionesEntrega || '' }
      : null,
    tieneConstancia: Boolean(p.constancia) || entregado,
    vencimiento: p.vencimiento || '' // solo en GET /prestamos/vigentes: vencido | vence_hoy | en_curso
  }
}

function guardarCrudos(lista) {
  CRUDOS.clear()
  lista.forEach((p) => CRUDOS.set(p.id, p))
  REGISTROS = lista.map(prestamoDesdeApi)
  version += 1
}

async function leerBandejaCompleta() {
  const todos = []
  for (let page = 1; ; page += 1) {
    const r = await apiGet('/prestamos/bandeja', { page, limit: POR_PAGINA_BANDEJA })
    todos.push(...(r?.data || []))
    if (page >= (r?.meta?.totalPages || 1)) return todos
  }
}

// Carga la caché para el rol de la sesión. Sin rol (visitante) queda vacía.
export async function cargarPrestamos({ rol = null, forzar = false } = {}) {
  if (!rol) {
    if (REGISTROS.length || rolCargado) { guardarCrudos([]); rolCargado = null; avisar() }
    return REGISTROS
  }
  if (!forzar && rolCargado === rol && !ultimoError) return REGISTROS
  if (cargaEnCurso && !forzar) return cargaEnCurso
  const carga = (async () => {
    try {
      const lista = rol === 'encargado' ? await leerBandejaCompleta() : await apiGet('/prestamos')
      guardarCrudos(Array.isArray(lista) ? lista : [])
      rolCargado = rol
      ultimoError = ''
    } catch (error) {
      ultimoError = error.message || 'No se pudieron cargar los préstamos.'
      if (!(error instanceof ErrorApi)) throw error
    } finally {
      if (cargaEnCurso === carga) cargaEnCurso = null
      avisar()
    }
    return REGISTROS
  })()
  cargaEnCurso = carga
  return carga
}

export function asegurarPrestamos(rol) {
  if (rolCargado === rol && !ultimoError) return
  if (!rol && !rolCargado) return
  cargarPrestamos({ rol }).catch(() => {})
}

export function estadoPrestamos() {
  return { cargado: rolCargado !== null, cargando: Boolean(cargaEnCurso), error: ultimoError, version, rol: rolCargado }
}

export function registros() {
  return REGISTROS
}

export function registroPorId(id) {
  const n = Number(id)
  return Number.isInteger(n) && n > 0 ? REGISTROS.find((r) => r.id === n) || null : null
}

// Busca por id numérico o por código (PRE-2026-0001 / SOL-0007).
export function buscarRegistro(clave) {
  if (clave === null || clave === undefined || clave === '') return null
  const texto = String(clave).trim()
  if (/^\d+$/.test(texto)) return registroPorId(texto)
  const codigo = texto.toUpperCase()
  return REGISTROS.find((r) => r.prestamo === codigo || r.codigo === codigo) || null
}

// Inserta o reemplaza un préstamo devuelto por el API, conservando lo que la respuesta no trae
// (las rutas PUT devuelven el préstamo sin usuario/producto/unidad embebidos).
export function guardarRegistro(p) {
  if (!p || !p.id) return null
  const previo = CRUDOS.get(p.id) || {}
  const fusion = { ...previo, ...p, usuario: { ...(previo.usuario || {}), ...(p.usuario || {}) } }
  if (!p.producto && previo.producto) fusion.producto = previo.producto
  if (!p.equipo && previo.equipo && fusion.equipoId === previo.equipoId) fusion.equipo = previo.equipo
  CRUDOS.set(p.id, fusion)
  const registro = prestamoDesdeApi(fusion)
  const indice = REGISTROS.findIndex((r) => r.id === p.id)
  REGISTROS = indice >= 0 ? REGISTROS.map((r, i) => (i === indice ? registro : r)) : [registro, ...REGISTROS]
  version += 1
  avisar()
  return registro
}

export function quitarRegistro(id) {
  const n = Number(id)
  if (!CRUDOS.delete(n)) return
  REGISTROS = REGISTROS.filter((r) => r.id !== n)
  version += 1
  avisar()
}

// Tras una escritura: GET /prestamos/:id (trae usuario, producto y unidad) y se fusiona con lo anterior.
export async function refrescarRegistro(id, respuesta) {
  if (respuesta) guardarRegistro(respuesta)
  try {
    return guardarRegistro(await apiGet(`/prestamos/${Number(id)}`))
  } catch (error) {
    if (error instanceof ErrorApi && error.status === 404) { quitarRegistro(id); return null }
    return registroPorId(id)
  }
}

export function limpiarPrestamos() {
  guardarCrudos([])
  rolCargado = null
  ultimoError = ''
  avisar()
}
