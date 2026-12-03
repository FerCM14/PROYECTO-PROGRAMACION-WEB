import { crearPrestamo, obtenerPrestamos } from './Identificacion'
// TODO(API): cruce con otra entidad: aprobar valida la cuenta del estudiante (bloqueo/deuda); lo validará el servidor en PATCH /prestamos/:id/aprobar.
import { obtenerCuenta } from '../../usuarios/services/cuentas'
import { totalDeuda } from './deudas'
// TODO(API): cruce con otra entidad: aprobar comprueba unidades libres del equipo; lo validará el servidor en PATCH /prestamos/:id/aprobar.
import { unidadesDisponiblesEnRango } from '../../equipos/services/CupoEquipo'
// TODO(API): cruce con otra entidad: aprobar descuenta reservas vigentes; lo validará el servidor en PATCH /prestamos/:id/aprobar.
import { calcularEstados, obtenerTodasLasReservas } from '../../reservas/services/Reservas'
import { hoyISO, diferenciaDias, sumarDias as sumarFecha } from '../../../shared/utils/fechas'
import { operarHu4, leerListaHu4 } from '../../../shared/utils/OperacionHu4'
import { guardarDato } from '../../../shared/utils/almacenamiento'
// TODO(API): cruce con otra entidad: la bandeja muestra datos del equipo; llegarán embebidos en GET /prestamos.
import { PRODUCTOS, obtenerProducto } from '../../equipos/services/Producto'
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

// Se conservan los parámetros usados por las vistas existentes.
export function unidadesLibres(producto, desde, hasta, todas = leerListaHu4('solicitudes'), codigoActual, hoy = hoyISO()) {
  if (!producto) return []
  // Leer estrictamente evita aprobar sobre registros dañados.
  leerListaHu4('prestamos')
  leerListaHu4('reservas')
  leerListaHu4('calendario-reservas')
  const reales = obtenerPrestamos()
  const codigos = new Set(producto.unidades.map((u) => u.codigo))
  const prestamos = reales.filter((p) => ['Pendiente de entrega', 'Entregado'].includes(p.estado) &&
    (Number(p.productoId) === producto.id || codigos.has(p.unidad)))
  // Compatibilidad con aprobaciones antiguas sin registro de préstamo.
  todas.filter((s) => s.codigo !== codigoActual && ['Aprobada', 'Entregada'].includes(s.estado) &&
    codigos.has(s.unidad) && !reales.some((p) => p.solicitud === s.codigo || p.codigo === s.prestamo))
    .forEach((s) => prestamos.push({ unidad: s.unidad, desde: desdeDe(s), hasta: hastaDe(s),
      estado: s.estado === 'Entregada' ? 'Entregado' : 'Pendiente de entrega' }))
  const reservas = obtenerTodasLasReservas({ migrar: false }).filter((r) => Number(r.productoId) === producto.id)
  const estados = calcularEstados(reservas, hoy)
  const confirmadas = reservas.filter((r) => estados[r.id]?.estado === 'Confirmada').sort((a, b) => a.creadaEn - b.creadaEn)
  return unidadesDisponiblesEnRango(producto, prestamos, confirmadas, desde, hasta, hoy)
}

export function deudaEstudiante(cuenta) {
  const monto = Math.max(Number(cuenta?.deuda?.monto) || 0, cuenta ? totalDeuda(cuenta.correo) : 0)
  return monto > 0 ? { ...cuenta?.deuda, monto } : null
}

function solicitudPendiente(codigo) {
  const solicitud = leerListaHu4('solicitudes').find((s) => s.codigo === codigo)
  if (!solicitud || solicitud.estado !== 'Enviada') throw new Error('La solicitud ya no está pendiente. Actualiza la bandeja.')
  return solicitud
}

function validarRango(producto, desde, hasta, hoy) {
  const dias = diferenciaDias(desde, hasta)
  if (dias === null || dias < 0 || desde < hoy) throw new Error('Revisa las fechas: el inicio no puede ser pasado y la devolución debe ser posterior o igual.')
  if (producto.duracionMax !== null && dias > producto.duracionMax) throw new Error(`El préstamo no puede superar ${producto.duracionMax} días.`)
  return dias
}

export function aprobarSolicitud(codigo, unidad, hoy = hoyISO()) {
  return operarHu4(['prestamos', 'solicitudes'], () => {
    const solicitud = solicitudPendiente(codigo)
    const cuenta = obtenerCuenta(solicitud.correo)
    if (!cuenta || cuenta.bloqueada || deudaEstudiante(cuenta)) throw new Error('El estudiante no existe, está bloqueado o tiene deuda pendiente.')
    const producto = buscarProducto(solicitud)
    if (!producto) throw new Error('El equipo ya no existe.')
    const desde = desdeDe(solicitud)
    const hasta = hastaDe(solicitud)
    validarRango(producto, desde, hasta, hoy)
    if (!unidadesLibres(producto, desde, hasta, undefined, codigo, hoy).some((u) => u.codigo === unidad)) {
      throw new Error('La unidad ya no está disponible en todo el rango. Vuelve a consultar las unidades.')
    }
    if (obtenerPrestamos().some((p) => p.solicitud === codigo)) throw new Error('La solicitud ya tiene un préstamo registrado.')
    const resultado = crearPrestamo({ solicitud: codigo, correo: cuenta.correo, productoId: producto.id,
      equipo: producto.nombre, unidad, desde, hasta })
    if (!resultado.ok) return resultado
    guardarCambios(codigo, { estado: 'Aprobada', unidad, prestamo: resultado.prestamo.codigo })
    return resultado
  })
}

export const MOTIVOS_RECHAZO = ['Penalidad pendiente', 'Sin unidades disponibles', 'Equipo en mantenimiento', 'Datos incompletos', 'Otro']

export function rechazarSolicitud(codigo, motivo, detalle = '') {
  return operarHu4(['solicitudes'], () => {
    solicitudPendiente(codigo)
    if (!MOTIVOS_RECHAZO.includes(motivo)) throw new Error('Selecciona un motivo de rechazo válido.')
    if (motivo === 'Otro' && !detalle.trim()) throw new Error('Describe el motivo del rechazo.')
    guardarCambios(codigo, { estado: 'Rechazada', motivoRechazo: detalle.trim() ? `${motivo}: ${detalle.trim()}` : motivo })
    return { ok: true }
  })
}

export function proponerFechas(solicitud, hoy = hoyISO()) {
  const producto = buscarProducto(solicitud)
  if (!producto) return null
  const original = diferenciaDias(desdeDe(solicitud), hastaDe(solicitud))
  const dias = Math.min(original !== null && original >= 0 ? original : 5, producto.duracionMax ?? Infinity)
  let inicio = sumarFecha(desdeDe(solicitud), 1)
  if (!inicio || inicio < hoy) inicio = hoy
  for (let i = 0; i < 60; i += 1) {
    const fin = sumarFecha(inicio, dias)
    if (unidadesLibres(producto, inicio, fin, undefined, solicitud.codigo, hoy).length) return { inicio, fin, dias }
    inicio = sumarFecha(inicio, 1)
  }
  return null
}

export function reprogramarSolicitud(codigo, propuesta, hoy = hoyISO()) {
  return operarHu4(['solicitudes'], () => {
    const solicitud = solicitudPendiente(codigo)
    const producto = buscarProducto(solicitud)
    if (!producto || !propuesta) throw new Error('No se encontró un rango disponible.')
    const { inicio, fin } = propuesta
    const dias = validarRango(producto, inicio, fin, hoy)
    if (!unidadesLibres(producto, inicio, fin, undefined, codigo, hoy).length) throw new Error('La disponibilidad cambió. Consulta una nueva propuesta.')
    guardarCambios(codigo, { inicio, devolucion: fin, desde: inicio, hasta: fin, dias,
      fechaInicio: inicio, fechaFin: fin, fechaDevolucion: fin, reprogramada: true,
      ...(solicitud.fin !== undefined ? { fin } : {}), ...(solicitud.fechaRecojo !== undefined ? { fechaRecojo: inicio } : {}) })
    return { ok: true, propuesta: { inicio, fin, dias } }
  })
}
