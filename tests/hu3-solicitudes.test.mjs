// HU-3 · Solicitudes del estudiante contra el API REST (fetch simulado, sin servidor).
// POST /prestamos, GET /prestamos?estado&page&limit y DELETE /prestamos/:id/retirar.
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
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (clave) => registros.get(clave) ?? null,
    setItem: (clave, valor) => registros.set(clave, String(valor)),
    removeItem: (clave) => registros.delete(clave)
  }
})

let llamadas = []
let siguiente = null // { status, cuerpo } para la próxima llamada

const respuesta = (status, cuerpo) => ({ ok: status >= 200 && status < 300, status, text: async () => (cuerpo === undefined ? '' : JSON.stringify(cuerpo)) })

globalThis.fetch = async (url, opciones = {}) => {
  const { pathname, searchParams } = new URL(url, 'http://api.local')
  llamadas.push({ metodo: opciones.method || 'GET', ruta: pathname, consulta: Object.fromEntries(searchParams), cuerpo: opciones.body ? JSON.parse(opciones.body) : undefined, auth: opciones.headers?.Authorization })
  const r = siguiente || { status: 200, cuerpo: {} }
  siguiente = null
  return respuesta(r.status, r.cuerpo)
}

const solicitudes = await import('../src/modulos/prestamos/services/Solicitudes.js')

const prestamoApi = (extra = {}) => ({
  id: 7,
  codigo: null,
  usuarioId: 3,
  productoId: 9,
  equipoId: null,
  estado: 'pendiente',
  fechaInicio: '2026-12-10T00:00:00.000Z',
  fechaDevolucion: '2026-12-14T00:00:00.000Z',
  curso: 'IN324 Laboratorio de Circuitos Electrónicos · Ing. Elena Rivas',
  motivo: 'Práctica de medición de señales en laboratorio',
  motivoRechazo: null,
  createdAt: '2026-12-03T15:00:00.000Z',
  usuario: { id: 3, nombre: 'Ana', correo: 'ana@aloe.ulima.edu.pe' },
  producto: { id: 9, nombre: 'Multímetro digital Fluke 115', codigo: 'INV-0009' },
  equipo: null,
  ...extra
})

beforeEach(() => {
  llamadas = []
  siguiente = null
  registros.clear()
  registros.set('token', 'token-estudiante')
})

test('préstamo del API → solicitud de la vista: ids numéricos, estado de la UI y fechas AAAA-MM-DD', () => {
  const s = solicitudes.solicitudDesdeApi(prestamoApi())
  assert.equal(s.id, 7)
  assert.equal(s.codigo, 'SOL-0007')
  assert.equal(s.estado, 'Enviada')
  assert.equal(s.estadoApi, 'pendiente')
  assert.equal(s.productoId, 9)
  assert.equal(s.equipo, 'Multímetro digital Fluke 115')
  assert.equal(s.unidad, '')
  assert.deepEqual([s.inicio, s.devolucion, s.fecha], ['2026-12-10', '2026-12-14', '2026-12-03'])
  assert.equal(s.correo, 'ana@aloe.ulima.edu.pe')

  const aprobada = solicitudes.solicitudDesdeApi(prestamoApi({ codigo: 'PRE-2026-0001', estado: 'aprobado', equipoId: 90, equipo: { id: 90, nombre: 'Multímetro', codigo: 'INV-MUL-0090' } }))
  assert.deepEqual([aprobada.codigo, aprobada.estado, aprobada.unidad, aprobada.equipoId], ['PRE-2026-0001', 'Aprobada', 'INV-MUL-0090', 90])
  const mapa = { activo: 'Entregada', devuelto: 'Devuelta', rechazado: 'Rechazada' }
  for (const [api, ui] of Object.entries(mapa)) assert.equal(solicitudes.solicitudDesdeApi(prestamoApi({ estado: api })).estado, ui)
})

test('solicitar: POST /prestamos con productoId numérico, fechas, curso y motivo; sin datos de la vista', async () => {
  siguiente = { status: 201, cuerpo: prestamoApi() }
  const r = await solicitudes.registrarSolicitud({ productoId: '9', inicio: '2026-12-10', devolucion: '2026-12-14', curso: 'IN324', motivo: '  Práctica de medición de señales  ' })
  assert.equal(r.ok, true)
  assert.equal(r.solicitud.estado, 'Enviada')
  const [llamada] = llamadas
  assert.equal(`${llamada.metodo} ${llamada.ruta}`, 'POST /prestamos')
  assert.equal(llamada.auth, 'Bearer token-estudiante')
  assert.deepEqual(llamada.cuerpo, { productoId: 9, fechaInicio: '2026-12-10', fechaDevolucion: '2026-12-14', curso: 'IN324', motivo: 'Práctica de medición de señales' })
  assert.equal(registros.has('solicitudes'), false, 'no escribe en localStorage')
})

test('solicitar: el 409 de cupo, el 409 de deuda y los 400 llegan clasificados a la vista', async () => {
  const datos = { productoId: 9, inicio: '2026-12-10', devolucion: '2026-12-14', curso: 'IN324', motivo: 'x'.repeat(25) }
  siguiente = { status: 409, cuerpo: { success: false, message: 'No hay unidades libres de este producto en las fechas solicitadas.' } }
  assert.equal((await solicitudes.registrarSolicitud(datos)).motivo, 'sin-cupo')

  siguiente = { status: 409, cuerpo: { success: false, message: 'Tienes una deuda pendiente de S/ 15.00. Regulariza el pago antes de solicitar un préstamo.' } }
  const deuda = await solicitudes.registrarSolicitud(datos)
  assert.equal(deuda.motivo, 'no-habilitado')
  assert.match(deuda.mensaje, /deuda/)

  siguiente = { status: 400, cuerpo: { success: false, message: 'Revisa los campos del formulario.', errores: { motivo: 'Escribe un motivo de al menos 20 caracteres (máximo 2000).' } } }
  const campos = await solicitudes.registrarSolicitud(datos)
  assert.equal(campos.motivo, 'validacion')
  assert.match(campos.errores.motivo, /20 caracteres/)

  siguiente = { status: 400, cuerpo: { success: false, message: 'La duración máxima de este equipo es de 15 días.' } }
  const fechas = await solicitudes.registrarSolicitud(datos)
  assert.deepEqual([fechas.motivo, fechas.mensaje, fechas.errores], ['validacion', 'La duración máxima de este equipo es de 15 días.', {}])

  siguiente = { status: 404, cuerpo: { success: false, message: 'El producto no existe.' } }
  assert.equal((await solicitudes.registrarSolicitud(datos)).motivo, 'no-encontrado')

  siguiente = { status: 500, cuerpo: { success: false, message: 'No se pudo completar la operación del préstamo.' } }
  await assert.rejects(solicitudes.registrarSolicitud(datos), (e) => e.status === 500)
})

test('mis solicitudes: GET /prestamos con estado del API, page y limit; contadores con etiquetas de la UI', async () => {
  siguiente = {
    status: 200,
    cuerpo: {
      data: [prestamoApi({ id: 8, estado: 'aprobado' }), prestamoApi()],
      meta: { total: 12, page: 2, limit: 10, totalPages: 2 },
      contadores: { pendiente: 4, aprobado: 3, activo: 2, devuelto: 2, rechazado: 1 }
    }
  }
  const r = await solicitudes.obtenerMisSolicitudes({ estado: 'Aprobada', page: 2 })
  assert.deepEqual(llamadas[0].consulta, { estado: 'aprobado', page: '2', limit: '10' })
  assert.deepEqual(r.solicitudes.map((s) => [s.id, s.estado]), [[8, 'Aprobada'], [7, 'Enviada']])
  assert.deepEqual(r.meta, { total: 12, page: 2, limit: 10, totalPages: 2 })
  assert.deepEqual(r.contadores, { Enviada: 4, Aprobada: 3, Entregada: 2, Devuelta: 2, Rechazada: 1 })

  siguiente = { status: 200, cuerpo: { data: [], meta: { total: 0, page: 1, limit: 10, totalPages: 1 }, contadores: {} } }
  await solicitudes.obtenerMisSolicitudes()
  assert.deepEqual(llamadas[1].consulta, { page: '1', limit: '10' }, 'sin ?estado= cuando es "todos"')
  await assert.rejects(solicitudes.obtenerMisSolicitudes({ estado: 'Inventado' }), /Estado desconocido/)
})

test('retirar: DELETE /prestamos/:id/retirar; 409 conserva el motivo del API', async () => {
  siguiente = { status: 200, cuerpo: { eliminado: true } }
  assert.deepEqual(await solicitudes.retirarSolicitud(7), { ok: true })
  assert.equal(`${llamadas[0].metodo} ${llamadas[0].ruta}`, 'DELETE /prestamos/7/retirar')

  siguiente = { status: 409, cuerpo: { success: false, message: 'La solicitud ya fue aprobada; solo se puede retirar mientras está pendiente.' } }
  const r = await solicitudes.retirarSolicitud(8)
  assert.equal(r.motivo, 'no-retirable')
  assert.match(r.mensaje, /aprobada/)

  siguiente = { status: 404, cuerpo: { success: false, message: 'No se encontró.' } }
  assert.equal((await solicitudes.retirarSolicitud(99)).motivo, 'no-encontrada')
})

test('la bandeja del encargado ya no lee solicitudes simuladas de localStorage (pasa al API en HU-4)', () => {
  registros.set('solicitudes', JSON.stringify([{ codigo: 'SOL-0001', estado: 'Enviada' }]))
  assert.deepEqual(solicitudes.obtenerTodasLasSolicitudes(), [])
  assert.equal(solicitudes.contarSolicitudesPendientes(), 0)
})
