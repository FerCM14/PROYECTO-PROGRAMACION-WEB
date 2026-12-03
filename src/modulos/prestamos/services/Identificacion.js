import { operarHu4, leerListaHu4 } from '../../../shared/utils/OperacionHu4'
// TODO(API): cruce con otra entidad: registrar la entrega comprueba el cupo del equipo; lo validará el servidor en POST /prestamos/:id/entrega.
import { unidadesDisponiblesEnRango } from '../../equipos/services/CupoEquipo'
import { datosConstancia } from './Constancias'
// TODO(API): cruce con otra entidad: la entrega guarda los datos del estudiante en la constancia; lo hará el servidor en POST /prestamos/:id/entrega.
import { obtenerCuenta } from '../../usuarios/services/cuentas'
import { guardarDato } from '../../../shared/utils/almacenamiento'
// TODO(API): cruce con otra entidad: entregar/devolver cambia el estado de la unidad; lo hará el servidor en la misma transacción del préstamo.
import { cambiarEstadoUnidad, obtenerProducto } from '../../equipos/services/Producto'
import { diferenciaDias, formatearFecha, hoyISO } from '../../../shared/utils/fechas.js'
// src/modulos/prestamos/services/Identificacion.js
// Préstamos guardados en localStorage. Se crean al aprobar una solicitud
// (modal "Aprobar solicitud") y se completan al registrar la entrega.
//
// Forma de un préstamo:
// {
//   codigo: 'PRE-2026-0001',
//   solicitud: 'SOL-0003',        // código de la solicitud aprobada
//   correo, productoId, equipo,   // estudiante y equipo
//   unidad: 'INV-OSC-0042',
//   desde: 'AAAA-MM-DD',          // fecha de entrega designada en la solicitud
//   hasta: 'AAAA-MM-DD',          // devolución pactada
//   estado: 'Pendiente de entrega' | 'Entregado' | 'Devuelto',
//   aprobadoEn: ISO,
//   entrega: null | { fechaEntrega, accesorios: [{ nombre, entregado }], observaciones },
//   devolucion: null | { fechaRetorno, estadoRetorno, accesoriosFaltantes, descripcion, fotos, diasRetraso, penalidad, registradoEn }
// }

const CLAVE = 'prestamos'
const CLAVE_SOLICITUDES = 'solicitudes'

function leer() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE))
    return Array.isArray(datos) ? datos : []
  } catch {
    return []
  }
}

function guardar(lista) {
  guardarDato(CLAVE, JSON.stringify(lista))
}

// PRE-AAAA-NNNN, correlativo sobre todos los préstamos
function generarCodigo(todos) {
  const anio = new Date().getFullYear()
  const numeros = todos.map((p) => parseInt(String(p.codigo).split('-').pop(), 10) || 0)
  const siguiente = Math.max(0, ...numeros) + 1
  return `PRE-${anio}-${String(siguiente).padStart(4, '0')}`
}

export function obtenerPrestamos() {
  return leer()
}

// Préstamos que el estudiante ya recibió (entregados o devueltos).
// Los "Pendiente de entrega" aún no cuentan: el equipo no salió del almacén.
export function contarPrestamosDe(correo) {
  const buscado = String(correo || '').trim().toLowerCase()
  return leer().filter((p) =>
    String(p.correo || '').trim().toLowerCase() === buscado &&
    (p.estado === 'Entregado' || p.estado === 'Devuelto')
  ).length
}

export function obtenerPrestamo(codigo) {
  return leer().find((p) => p.codigo === codigo) || null
}

export function obtenerPrestamoDeSolicitud(codigoSolicitud) {
  return leer().find((p) => p.solicitud === codigoSolicitud) || null
}

// Crea el préstamo de una solicitud aprobada. Si ya tenía uno, lo devuelve.
export function crearPrestamo({ solicitud, correo, productoId = null, equipo = '', unidad, desde, hasta }) {
  const todos = leer()
  const existente = todos.find((p) => p.solicitud === solicitud)

  if (existente) {
    return { ok: true, prestamo: existente, existente: true }
  }

  const prestamo = {
    codigo: generarCodigo(todos),
    solicitud,
    correo,
    productoId,
    equipo,
    unidad,
    desde,
    hasta,
    estado: 'Pendiente de entrega',
    aprobadoEn: new Date().toISOString(),
    entrega: null
  }

  guardar([...todos, prestamo])
  return { ok: true, prestamo }
}

// Registra la entrega: guarda accesorios, fecha y observaciones, y marca la solicitud como "Entregada"
export function registrarEntrega(codigo, { fechaEntrega, accesorios, observaciones = '' }) {
  return operarHu4(['prestamos', 'solicitudes', 'inventario-estados'], () => {
    const todos = leerListaHu4(CLAVE)
    const indice = todos.findIndex((p) => p.codigo === codigo)
    const actual = todos[indice]
    if (!actual || actual.estado !== 'Pendiente de entrega' || actual.entrega) {
      throw new Error('El préstamo ya fue entregado, devuelto o no existe.')
    }
    const solicitudes = leerListaHu4(CLAVE_SOLICITUDES)
    const solicitud = solicitudes.find((s) => s.codigo === actual.solicitud)
    if (!solicitud || solicitud.estado !== 'Aprobada' || solicitud.unidad !== actual.unidad ||
      solicitud.correo !== actual.correo || (solicitud.prestamo && solicitud.prestamo !== codigo)) {
      throw new Error('La solicitud ya no está aprobada para esta unidad y préstamo.')
    }
    const producto = obtenerProducto(actual.productoId)
    const unidad = producto?.unidades.find((u) => u.codigo === actual.unidad)
    if (!unidad || unidad.estado !== 'Disponible') throw new Error('La unidad ya no está disponible para entregar.')
    const dia = String(fechaEntrega || '').slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(fechaEntrega || '') ||
      formatearFecha(dia) === '—' || dia < actual.desde || dia > actual.hasta || dia > hoyISO() || new Date(fechaEntrega) > new Date()) {
      throw new Error('La fecha de entrega debe ser válida, estar en el rango aprobado y no ser futura.')
    }
    const compromisos = todos.filter((p) => p.codigo !== codigo && ['Entregado', 'Pendiente de entrega'].includes(p.estado) &&
      (Number(p.productoId) === producto.id || producto.unidades.some((u) => u.codigo === p.unidad)))
    if (!unidadesDisponiblesEnRango(producto, compromisos, [], actual.desde, actual.hasta).some((u) => u.codigo === unidad.codigo)) {
      throw new Error('La unidad tiene otro préstamo que impide esta entrega.')
    }
    if (!Array.isArray(accesorios) || accesorios.some((a) => !a || typeof a.nombre !== 'string' || typeof a.entregado !== 'boolean')) {
      throw new Error('Revisa los accesorios entregados.')
    }
    const prestamo = { ...actual, estado: 'Entregado', entrega: {
      fechaEntrega, accesorios: accesorios.map((a) => ({ nombre: a.nombre, entregado: a.entregado })),
      observaciones: String(observaciones).trim()
    } }
    prestamo.entrega.constancia = datosConstancia(prestamo, solicitud, obtenerCuenta(actual.correo), producto)
    const cambio = cambiarEstadoUnidad(actual.unidad, 'Prestada')
    if (!cambio.ok) throw new Error('No se pudo actualizar el estado de la unidad. La entrega no fue registrada.')
    todos[indice] = prestamo
    localStorage.setItem(CLAVE, JSON.stringify(todos))
    localStorage.setItem(CLAVE_SOLICITUDES, JSON.stringify(solicitudes.map((s) =>
      s.codigo === solicitud.codigo ? { ...s, estado: 'Entregada' } : s)))
    return { ok: true, prestamo }
  })
}

export function limiteRenovacion(prestamo) {
  const producto = obtenerProducto(prestamo?.productoId)
  if (producto?.renovable !== true) return null
  return Math.min(10, producto.duracionMax ?? 10)
}

export function errorRenovacionPrestamo(prestamo, nuevaFecha, hoy = hoyISO()) {
  if (prestamo?.estado !== 'Entregado') return 'Solo se puede renovar un préstamo que está en curso.'
  const limite = limiteRenovacion(prestamo)
  if (limite === null) return 'Las condiciones de este equipo no permiten renovar el préstamo.'
  if (prestamo.hasta < hoy) return 'El préstamo ya venció. Registra la devolución.'
  if (formatearFecha(nuevaFecha) === '—' || nuevaFecha <= prestamo.hasta) {
    return 'La nueva fecha debe ser válida y posterior al vencimiento actual.'
  }
  const total = diferenciaDias(prestamo.desde, nuevaFecha)
  if (!Number.isFinite(total) || total > limite) return `La duración total no puede superar ${limite} días.`
  return ''
}

// Renovar: extiende la devolución pactada
export function renovarPrestamo(codigo, nuevaFecha) {
  const todos = leer()
  const indice = todos.findIndex((p) => p.codigo === codigo)

  if (indice === -1) {
    return { ok: false, motivo: 'no-encontrado' }
  }

  const mensaje = errorRenovacionPrestamo(todos[indice], nuevaFecha)
  if (mensaje) return { ok: false, motivo: 'renovacion-no-permitida', mensaje }

  const prestamo = {
    ...todos[indice],
    hasta: nuevaFecha,
    renovaciones: (todos[indice].renovaciones || 0) + 1
  }

  todos[indice] = prestamo
  guardar(todos)
  return { ok: true, prestamo }
}

// Devolución: cierra el préstamo y marca la solicitud como "Devuelta"
export function registrarDevolucion(codigo, datos) {
  const todos = leer()
  const indice = todos.findIndex((p) => p.codigo === codigo)

  if (indice === -1) {
    return { ok: false, motivo: 'no-encontrado' }
  }

  const prestamo = {
    ...todos[indice],
    estado: 'Devuelto',
    devolucion: { ...datos, registradoEn: new Date().toISOString() }
  }

  todos[indice] = prestamo
  guardar(todos)
  cambiarEstadoUnidad(prestamo.unidad, prestamo.estado === 'Entregado' ? 'Prestada' : 'Disponible')

  try {
    const solicitudes = JSON.parse(localStorage.getItem(CLAVE_SOLICITUDES)) || []
    guardarDato(
      CLAVE_SOLICITUDES,
      JSON.stringify(
        solicitudes.map((s) => (s.codigo === prestamo.solicitud ? { ...s, estado: 'Devuelta' } : s))
      )
    )
  } catch {
    /* sin acceso a localStorage */
  }

  return { ok: true, prestamo }
}
