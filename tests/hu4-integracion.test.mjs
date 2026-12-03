import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test, beforeEach } from 'node:test'

registerHooks({
  resolve(specifier, context, next) {
    const ruta = /^\.\.?\//.test(specifier) && !/\.[a-z]+$/i.test(specifier) ? specifier + '.js' : specifier
    return next(ruta, context)
  }
})

const registros = new Map()
let fallarClave = null
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem: (clave) => registros.get(clave) ?? null,
  setItem: (clave, valor) => {
    if (clave === fallarClave) { fallarClave = null; throw new Error('Escritura de prueba fallida') }
    registros.set(clave, valor)
  },
  removeItem: (clave) => registros.delete(clave)
} })
const productos = await import('../src/modulos/catalogo/services/Producto.js')
const prestamos = await import('../src/modulos/prestamos/services/Identificacion.js')
const aprobaciones = await import('../src/modulos/aprobaciones/services/Aprobaciones.js')
const { constanciaDeSolicitud } = await import('../src/modulos/prestamos/services/Constancias.js')
const { hoyISO, sumarDias } = await import('../src/shared/services/fechas.js')
const hoy = hoyISO()
const leer = (clave) => JSON.parse(localStorage.getItem(clave) || '[]')
const guardar = (clave, valor) => localStorage.setItem(clave, JSON.stringify(valor))
let numero = 0
const correo = 'hu4@aloe.ulima.edu.pe'

beforeEach(() => { registros.clear(); fallarClave = null })
function escenario(cantidad = 2, dias = 5) {
  const alta = productos.agregarProducto({ nombre: 'Equipo HU4', marca: 'QA', modelo: `HU4-${++numero}`, categoria: 'redes', accesorios: ['Cable'] })
  assert.ok(alta.ok)
  const id = alta.producto.id
  const codigos = Array.from({ length: cantidad }, (_, i) => `INV-HUF-${String(numero * 10 + i).padStart(4, '0')}`)
  codigos.forEach((codigo) => assert.ok(productos.registrarUnidadProducto(id, { codigo, ubicacion: 'H-204' }).ok))
  assert.ok(productos.guardarCondicionesProducto(id, { dias, admiteRenovacion: true, requiereAutorizacion: false, penalizacion: 12 }).ok)
  const solicitud = { codigo: `SOL-HU4-${numero}`, correo, productoId: id, equipo: 'Equipo HU4', estado: 'Enviada',
    inicio: hoy, devolucion: sumarDias(hoy, 2), desde: hoy, hasta: sumarDias(hoy, 2), dias: 2, curso: 'Electrónica' }
  guardar('solicitudes', [solicitud])
  guardar('cuentasRegistradas', [{ correo, nombres: 'Ana', apellidos: 'HU4', rol: 'estudiante', deuda: null }])
  return { id, codigos, solicitud, producto: () => productos.obtenerProducto(id) }
}
function aprobar(e) {
  const resultado = aprobaciones.aprobarSolicitud(e.solicitud.codigo, e.codigos[0])
  assert.ok(resultado.ok, resultado.motivo)
  return resultado.prestamo
}
function entrega(codigo) {
  return prestamos.registrarEntrega(codigo, { fechaEntrega: `${hoy}T00:00`, accesorios: [{ nombre: 'Cable', entregado: true }], observaciones: 'Unidad sin daños.' })
}

test('aprueba y asigna una unidad; evita aprobar otra vez', () => {
  const e = escenario()
  const p = aprobar(e)
  assert.equal(leer('solicitudes')[0].prestamo, p.codigo)
  assert.equal(leer('solicitudes')[0].estado, 'Aprobada')
  assert.equal(aprobaciones.aprobarSolicitud(e.solicitud.codigo, e.codigos[1]).ok, false)
  assert.equal(leer('prestamos').length, 1)
})

test('revalida estado, deuda y bloqueo al confirmar la aprobación', () => {
  const e = escenario()
  guardar('solicitudes', [{ ...e.solicitud, estado: 'Rechazada' }])
  assert.equal(aprobaciones.aprobarSolicitud(e.solicitud.codigo, e.codigos[0]).ok, false)
  guardar('solicitudes', [e.solicitud])
  const cuenta = leer('cuentasRegistradas')[0]
  guardar('cuentasRegistradas', [{ ...cuenta, deuda: { monto: 20 } }])
  assert.equal(aprobaciones.aprobarSolicitud(e.solicitud.codigo, e.codigos[0]).ok, false)
  guardar('cuentasRegistradas', [{ ...cuenta, bloqueada: true }])
  assert.equal(aprobaciones.aprobarSolicitud(e.solicitud.codigo, e.codigos[0]).ok, false)
  guardar('cuentasRegistradas', [cuenta])
  guardar('bdDeudas', { [correo]: [{ monto: 10, pagada: false }] })
  assert.equal(aprobaciones.aprobarSolicitud(e.solicitud.codigo, e.codigos[0]).ok, false)
  assert.equal(leer('prestamos').length, 0)
})

test('rechazo Otro exige descripción; guarda el motivo para el estudiante', () => {
  const e = escenario()
  assert.equal(aprobaciones.rechazarSolicitud(e.solicitud.codigo, 'Otro', '  ').ok, false)
  assert.equal(leer('solicitudes')[0].estado, 'Enviada')
  assert.ok(aprobaciones.rechazarSolicitud(e.solicitud.codigo, 'Otro', 'Falta justificación del curso').ok)
  assert.equal(leer('solicitudes')[0].motivoRechazo, 'Otro: Falta justificación del curso')
  assert.equal(aprobaciones.rechazarSolicitud(e.solicitud.codigo, 'Datos incompletos').ok, false)
})

test('disponibilidad usa préstamos reales, renovación y estados de unidad', () => {
  const e = escenario()
  guardar('prestamos', [{ codigo: 'OTRO', productoId: e.id, unidad: e.codigos[0], desde: hoy, hasta: sumarDias(hoy, 1), estado: 'Entregado' }])
  assert.ok(productos.cambiarEstadoUnidad(e.codigos[0], 'Prestada').ok)
  assert.deepEqual(aprobaciones.unidadesLibres(e.producto(), hoy, sumarDias(hoy, 2)).map((u) => u.codigo), [e.codigos[1]])
  assert.ok(prestamos.renovarPrestamo('OTRO', sumarDias(hoy, 4)).ok)
  assert.deepEqual(aprobaciones.unidadesLibres(e.producto(), sumarDias(hoy, 3), sumarDias(hoy, 4)).map((u) => u.codigo), [e.codigos[1]])
  assert.equal(aprobaciones.unidadesLibres(e.producto(), sumarDias(hoy, 5), sumarDias(hoy, 6)).length, 2)
  assert.ok(productos.cambiarEstadoUnidad(e.codigos[1], 'Mantenimiento').ok)
  assert.equal(aprobaciones.unidadesLibres(e.producto(), hoy, sumarDias(hoy, 2)).length, 0)
  assert.ok(productos.cambiarEstadoUnidad(e.codigos[1], 'De baja').ok)
  assert.equal(aprobaciones.unidadesLibres(e.producto(), hoy, sumarDias(hoy, 2)).length, 0)
})

test('renovaciones y asignaciones posteriores al abrir el modal impiden aprobar', () => {
  const e = escenario(1)
  assert.equal(aprobaciones.unidadesLibres(e.producto(), hoy, sumarDias(hoy, 2)).length, 1)
  guardar('prestamos', [{ codigo: 'NUEVO', productoId: e.id, unidad: e.codigos[0], desde: hoy, hasta: sumarDias(hoy, 3), estado: 'Pendiente de entrega' }])
  assert.equal(aprobaciones.aprobarSolicitud(e.solicitud.codigo, e.codigos[0]).ok, false)
  assert.equal(leer('solicitudes')[0].estado, 'Enviada')
})

test('protege reservas confirmadas y compromisos antiguos sin préstamo', () => {
  const e = escenario(2)
  guardar('reservas', [{ id: 'RES-A', productoId: e.id, desde: hoy, hasta: sumarDias(hoy, 2), creadaEn: 1 }])
  assert.equal(aprobaciones.unidadesLibres(e.producto(), hoy, sumarDias(hoy, 2)).length, 2)
  guardar('solicitudes', [e.solicitud, { ...e.solicitud, codigo: 'ANTIGUA', unidad: e.codigos[0], estado: 'Aprobada' }])
  assert.equal(aprobaciones.unidadesLibres(e.producto(), hoy, sumarDias(hoy, 2)).length, 0)
})

test('no cuenta un mismo compromiso dos veces y conserva vencidos ocupados', () => {
  const e = escenario(2)
  guardar('prestamos', [{ codigo: 'P-A', solicitud: 'ANTIGUA', productoId: e.id, unidad: e.codigos[0], desde: sumarDias(hoy, -4), hasta: sumarDias(hoy, -1), estado: 'Entregado' }])
  guardar('solicitudes', [e.solicitud, { ...e.solicitud, codigo: 'ANTIGUA', prestamo: 'P-A', unidad: e.codigos[0], estado: 'Entregada' }])
  assert.deepEqual(aprobaciones.unidadesLibres(e.producto(), hoy, sumarDias(hoy, 2)).map((u) => u.codigo), [e.codigos[1]])
})

test('propone fechas con duración máxima y sincroniza todos los alias', () => {
  const e = escenario(1, 1)
  const original = { ...e.solicitud, fechaInicio: hoy, fechaFin: sumarDias(hoy, 9), hasta: sumarDias(hoy, 9), dias: 9 }
  guardar('solicitudes', [original])
  guardar('prestamos', [{ codigo: 'P', productoId: e.id, unidad: e.codigos[0], desde: hoy, hasta: sumarDias(hoy, 3), estado: 'Pendiente de entrega' }])
  const propuesta = aprobaciones.proponerFechas(original)
  assert.equal(propuesta.dias, 1)
  assert.equal(propuesta.inicio, sumarDias(hoy, 4))
  assert.ok(aprobaciones.reprogramarSolicitud(original.codigo, propuesta).ok)
  const guardada = leer('solicitudes')[0]
  assert.equal(guardada.inicio, propuesta.inicio)
  assert.equal(guardada.desde, propuesta.inicio)
  assert.equal(guardada.fechaInicio, propuesta.inicio)
  for (const campo of ['hasta', 'devolucion', 'fechaFin', 'fechaDevolucion']) assert.equal(guardada[campo], propuesta.fin)
  assert.equal(guardada.dias, 1)
})

test('propuesta sin cupo no cambia fechas; vuelve a comprobar al guardarla', () => {
  const e = escenario(1)
  const propuesta = aprobaciones.proponerFechas(e.solicitud)
  assert.ok(propuesta)
  assert.ok(productos.cambiarEstadoUnidad(e.codigos[0], 'Mantenimiento').ok)
  assert.equal(aprobaciones.proponerFechas(e.solicitud), null)
  assert.equal(aprobaciones.reprogramarSolicitud(e.solicitud.codigo, propuesta).ok, false)
  assert.deepEqual(leer('solicitudes')[0], e.solicitud)
})

test('entrega válida cambia unidad y solicitud; impide entrega duplicada y de préstamo devuelto', () => {
  const e = escenario()
  const p = aprobar(e)
  assert.ok(entrega(p.codigo).ok)
  assert.equal(e.producto().unidades[0].estado, 'Prestada')
  assert.equal(leer('solicitudes')[0].estado, 'Entregada')
  const snapshot = localStorage.getItem('prestamos')
  assert.equal(entrega(p.codigo).ok, false)
  assert.equal(localStorage.getItem('prestamos'), snapshot)
  assert.ok(prestamos.registrarDevolucion(p.codigo, { fechaRetorno: hoy, penalidad: 0 }).ok)
  assert.equal(entrega(p.codigo).ok, false)
})

test('entrega revalida solicitud, unidad y compromisos posteriores', () => {
  const e = escenario()
  const p = aprobar(e)
  guardar('solicitudes', [{ ...leer('solicitudes')[0], estado: 'Rechazada' }])
  assert.equal(entrega(p.codigo).ok, false)
  guardar('solicitudes', [{ ...e.solicitud, estado: 'Aprobada', unidad: p.unidad, prestamo: p.codigo }])
  assert.ok(productos.cambiarEstadoUnidad(p.unidad, 'Mantenimiento').ok)
  assert.equal(entrega(p.codigo).ok, false)
  assert.ok(productos.cambiarEstadoUnidad(p.unidad, 'Disponible').ok)
  guardar('prestamos', [p, { ...p, codigo: 'CONFLICTO', solicitud: 'OTRA' }])
  assert.equal(entrega(p.codigo).ok, false)
  assert.equal(leer('prestamos')[0].estado, 'Pendiente de entrega')
})

test('valida fechas y accesorios antes de escribir la entrega', () => {
  const e = escenario()
  const p = aprobar(e)
  for (const fecha of ['', 'no-fecha', `${hoy}T99:88`, `${sumarDias(hoy, 1)}T00:00`, `${sumarDias(hoy, -1)}T00:00`]) {
    assert.equal(prestamos.registrarEntrega(p.codigo, { fechaEntrega: fecha, accesorios: [] }).ok, false)
  }
  assert.equal(prestamos.registrarEntrega(p.codigo, { fechaEntrega: `${hoy}T00:00`, accesorios: null }).ok, false)
  assert.equal(e.producto().unidades[0].estado, 'Disponible')
})

test('fallo del cambio de unidad no guarda entrega parcial', () => {
  const e = escenario()
  const p = aprobar(e)
  guardar('inventario-estados', []) // El cambiador de HU2 devuelve ok:false.
  const antes = localStorage.getItem('prestamos')
  assert.equal(entrega(p.codigo).ok, false)
  assert.equal(localStorage.getItem('prestamos'), antes)
  assert.equal(leer('solicitudes')[0].estado, 'Aprobada')
})

test('fallos al guardar revierten aprobación y entrega completas', () => {
  const e = escenario()
  fallarClave = 'solicitudes'
  assert.equal(aprobaciones.aprobarSolicitud(e.solicitud.codigo, e.codigos[0]).ok, false)
  assert.equal(leer('prestamos').length, 0)
  assert.equal(leer('solicitudes')[0].estado, 'Enviada')
  const p = aprobar(e)
  for (const clave of ['prestamos', 'solicitudes']) {
    const antes = ['prestamos', 'solicitudes', 'inventario-estados'].map((c) => localStorage.getItem(c))
    fallarClave = clave
    assert.equal(entrega(p.codigo).ok, false)
    assert.deepEqual(['prestamos', 'solicitudes', 'inventario-estados'].map((c) => localStorage.getItem(c)), antes)
  }
})

test('constancia real persiste tras recarga, cambios de catálogo y devolución; valida pertenencia', async () => {
  const e = escenario()
  const p = aprobar(e)
  assert.equal(constanciaDeSolicitud(leer('solicitudes')[0], correo), null)
  assert.ok(entrega(p.codigo).ok)
  const emitida = constanciaDeSolicitud(leer('solicitudes')[0], correo)
  assert.equal(emitida.codigo, p.codigo)
  assert.equal(emitida.unidad, p.unidad)
  assert.equal(emitida.observaciones, 'Unidad sin daños.')
  assert.deepEqual(emitida.accesorios, [{ nombre: 'Cable', entregado: true }])
  assert.equal(emitida.almacen, 'H-204')
  assert.equal(constanciaDeSolicitud(leer('solicitudes')[0], 'otra@aloe.ulima.edu.pe'), null)
  assert.ok(productos.guardarCondicionesProducto(e.id, { dias: 5, admiteRenovacion: true, requiereAutorizacion: false, penalizacion: 99 }).ok)
  assert.ok(prestamos.renovarPrestamo(p.codigo, sumarDias(hoy, 3)).ok)
  assert.ok(prestamos.registrarDevolucion(p.codigo, { fechaRetorno: hoy, penalidad: 0 }).ok)
  const recarga = await import('../src/modulos/prestamos/services/Constancias.js?recarga-hu4')
  assert.deepEqual(recarga.constanciaDeSolicitud(leer('solicitudes')[0], correo), emitida)
})

test('compatibilidad: constancias históricas sin snapshot usan su préstamo, no el detalle genérico', () => {
  const e = escenario()
  guardar('prestamos', [{ codigo: 'PRE-ANTIGUO', solicitud: e.solicitud.codigo, correo, productoId: e.id,
    equipo: 'Equipo entregado', unidad: e.codigos[0], desde: hoy, hasta: sumarDias(hoy, 2), estado: 'Devuelto',
    entrega: { fechaEntrega: `${hoy}T00:00`, accesorios: [], observaciones: 'Registro anterior' } }])
  const datos = constanciaDeSolicitud({ ...e.solicitud, estado: 'Devuelta' }, correo)
  assert.equal(datos.codigo, 'PRE-ANTIGUO')
  assert.equal(datos.equipo, 'Equipo entregado')
  assert.equal(datos.observaciones, 'Registro anterior')
})


test('una unidad debe cubrir todo el rango; rechaza cruces inclusive el día de devolución', () => {
  const e = escenario(2)
  guardar('prestamos', [
    { codigo: 'A', unidad: e.codigos[0], productoId: e.id, estado: 'Pendiente de entrega', desde: hoy, hasta: sumarDias(hoy, 1) },
    { codigo: 'B', unidad: e.codigos[1], productoId: e.id, estado: 'Pendiente de entrega', desde: sumarDias(hoy, 2), hasta: sumarDias(hoy, 3) }
  ])
  assert.equal(aprobaciones.unidadesLibres(e.producto(), hoy, sumarDias(hoy, 3)).length, 0)
  assert.equal(aprobaciones.unidadesLibres(e.producto(), sumarDias(hoy, 1), sumarDias(hoy, 2)).length, 0)
})

test('un fallo persistente de almacenamiento devuelve advertencia de recuperación', () => {
  const e = escenario()
  const p = aprobar(e)
  const original = localStorage.setItem
  localStorage.setItem = () => { throw new Error('Almacenamiento bloqueado') }
  try {
    const resultado = entrega(p.codigo)
    assert.equal(resultado.ok, false)
    assert.match(resultado.motivo, /no se pudo restaurar/)
  } finally {
    localStorage.setItem = original
  }
  assert.equal(leer('prestamos')[0].estado, 'Pendiente de entrega')
})

test('PDF generado contiene el código y las observaciones de la constancia real', async () => {
  const e = escenario()
  const p = aprobar(e)
  assert.ok(entrega(p.codigo).ok)
  const { construirPdf } = await import('../src/shared/services/generarPdf.js')
  const datos = constanciaDeSolicitud(leer('solicitudes')[0], correo)
  const contenido = new TextDecoder('latin1').decode(construirPdf(datos))
  assert.match(contenido, /%PDF-1.4/)
  assert.ok(contenido.includes(p.codigo))
  assert.ok(contenido.includes('Unidad sin da'))
})
