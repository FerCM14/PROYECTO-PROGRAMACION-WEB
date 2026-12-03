// HU-4 · Bandeja, aprobación, entrega, constancia, vigentes y devolución contra el API REST
// (fetch simulado, sin servidor). No usa localStorage de negocio ni funciones de HU-5+.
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

/* ---------- API simulado ---------- */
let llamadas = []
let rutas = {} // 'GET /prestamos/bandeja' → (consulta, cuerpo) => { status, cuerpo }

globalThis.fetch = async (url, opciones = {}) => {
  const { pathname, searchParams } = new URL(url, 'http://api.local')
  const metodo = opciones.method || 'GET'
  const consulta = Object.fromEntries(searchParams)
  const cuerpo = opciones.body ? JSON.parse(opciones.body) : undefined
  llamadas.push({ metodo, ruta: pathname, consulta, cuerpo })
  const manejador = rutas[`${metodo} ${pathname}`]
  const r = manejador ? manejador(consulta, cuerpo) : { status: 404, cuerpo: { success: false, message: 'No se encontró.' } }
  const status = r.status ?? 200
  return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(r.cuerpo ?? r) }
}
const ok = (cuerpo) => ({ status: 200, cuerpo })
const error = (status, message, errores) => ({ status, cuerpo: { success: false, message, ...(errores ? { errores } : {}) } })
const rutasDe = (metodoRuta) => llamadas.filter((l) => `${l.metodo} ${l.ruta}` === metodoRuta)

const registro = await import('../src/modulos/prestamos/services/RegistroPrestamos.js')
const solicitudes = await import('../src/modulos/prestamos/services/Solicitudes.js')
const aprobaciones = await import('../src/modulos/prestamos/services/Aprobaciones.js')
const prestamos = await import('../src/modulos/prestamos/services/Identificacion.js')
const constancias = await import('../src/modulos/prestamos/services/Constancias.js')
const cupo = await import('../src/modulos/equipos/services/CupoEquipo.js')
const { PRODUCTOS } = await import('../src/modulos/equipos/services/Producto.js')
const { hoyISO, sumarDias } = await import('../src/shared/utils/fechas.js')
const hoy = hoyISO()
const iso = (dia) => `${dia}T00:00:00.000Z`

const usuario = (extra = {}) => ({ id: 3, nombre: 'Ana Pérez', correo: 'ana@aloe.ulima.edu.pe', estado: 'activo', deudaPendiente: '0.00', ...extra })
const producto = { id: 9, nombre: 'Osciloscopio Rigol', codigo: 'INV-0009', categoria: 'electronica' }
const prestamoApi = (extra = {}) => ({
  id: 7, codigo: null, usuarioId: 3, productoId: 9, equipoId: null, estado: 'pendiente',
  fechaInicio: iso(hoy), fechaDevolucion: iso(sumarDias(hoy, 2)), curso: 'IN324 Circuitos', motivo: 'Práctica de laboratorio de mediciones',
  motivoRechazo: null, createdAt: `${hoy}T10:00:00.000Z`, fechaEntrega: null, fechaDevolucionReal: null, accesoriosEntregados: [],
  observacionesEntrega: null, constancia: null, usuario: usuario(), producto, equipo: null, ...extra
})
const unidad90 = { id: 90, nombre: 'Osciloscopio Rigol', codigo: 'INV-OSC-0090', ubicacion: 'H-204' }

beforeEach(() => {
  llamadas = []
  rutas = {}
  registros.clear()
  registros.set('token', 'token-encargado')
  registro.limpiarPrestamos()
  PRODUCTOS.splice(0, PRODUCTOS.length)
})

async function cargarBandeja(lista = [prestamoApi()]) {
  rutas['GET /prestamos/bandeja'] = (q) => ok({ data: lista, meta: { total: lista.length, page: Number(q.page), limit: 50, totalPages: 1 }, contadores: {} })
  await prestamos.cargarPrestamos({ rol: 'encargado' })
  llamadas = []
}

/* ---------- Bandeja ---------- */

test('encargado: carga la bandeja completa (todas las páginas de 50) y alimenta las vistas síncronas', async () => {
  const pagina1 = Array.from({ length: 50 }, (_, i) => prestamoApi({ id: 100 + i, createdAt: `${hoy}T09:${String(i % 60).padStart(2, '0')}:00.000Z` }))
  const pagina2 = [
    prestamoApi({ id: 7, createdAt: `${hoy}T23:00:00.000Z`, usuario: usuario({ id: 4, correo: 'luis@aloe.ulima.edu.pe', deudaPendiente: '15.00' }) }),
    prestamoApi({ id: 8, estado: 'aprobado', codigo: 'PRE-2026-0008', equipoId: 90, equipo: unidad90 })
  ]
  rutas['GET /prestamos/bandeja'] = (q) => ok({ data: q.page === '1' ? pagina1 : pagina2, meta: { total: 52, page: Number(q.page), limit: 50, totalPages: 2 }, contadores: {} })
  await prestamos.cargarPrestamos({ rol: 'encargado' })

  assert.deepEqual(llamadas.map((l) => l.consulta), [{ page: '1', limit: '50' }, { page: '2', limit: '50' }])
  const todas = solicitudes.obtenerTodasLasSolicitudes()
  assert.equal(todas.length, 52)
  assert.equal(todas[0].id, 7, 'la más reciente primero')
  assert.deepEqual(todas[0].solicitante, { id: 4, nombres: 'Ana Pérez', apellidos: '', correo: 'luis@aloe.ulima.edu.pe', estado: 'activo', deuda: { monto: 15 }, bloqueada: false })
  assert.deepEqual(aprobaciones.deudaEstudiante(todas[0].solicitante), { monto: 15 })
  assert.equal(solicitudes.contarSolicitudesPendientes(), 51)
  assert.equal(solicitudes.ultimaSolicitudProducto({ id: 9, unidades: [] }).id, 7)
  const aprobado = prestamos.obtenerPrestamo('PRE-2026-0008')
  assert.deepEqual([aprobado.id, aprobado.estado, aprobado.unidad], [8, 'Aprobada', 'INV-OSC-0090'])
  assert.equal(prestamos.obtenerPrestamo(8), aprobado, 'también por id numérico')
  assert.equal(prestamos.obtenerPrestamo(7), null, 'una solicitud pendiente aún no es préstamo')
  assert.deepEqual([...registros.keys()], ['token'], 'no escribe datos de negocio en localStorage')
})

test('estudiante: la caché se llena con sus préstamos (GET /prestamos); visitante: vacía', async () => {
  rutas['GET /prestamos'] = () => ok([prestamoApi({ estado: 'activo', codigo: 'PRE-2026-0007', equipoId: 90, equipo: unidad90, fechaEntrega: `${hoy}T14:00:00.000Z` })])
  await prestamos.cargarPrestamos({ rol: 'estudiante' })
  assert.equal(rutasDe('GET /prestamos').length, 1)
  assert.equal(prestamos.contarPrestamosDe('ANA@aloe.ulima.edu.pe'), 1)
  await prestamos.cargarPrestamos({ rol: null })
  assert.equal(solicitudes.obtenerTodasLasSolicitudes().length, 0)
})

test('bandeja paginada con filtros: estados y categoría se envían en formato del API', async () => {
  rutas['GET /prestamos/bandeja'] = () => ok({ data: [prestamoApi()], meta: { total: 1, page: 1, limit: 10, totalPages: 1 }, contadores: { pendiente: 1, aprobado: 2 } })
  const r = await aprobaciones.obtenerBandeja({ estado: 'Enviada', q: ' ana ', categoria: 'electronica', desde: hoy })
  assert.deepEqual(llamadas[0].consulta, { estado: 'pendiente', q: 'ana', categoria: 'electronica', desde: hoy, page: '1', limit: '10' })
  assert.equal(r.contadores.Enviada, 1)
  assert.equal(r.contadores.Aprobada, 2)
})

/* ---------- Asignación de unidad y aprobación ---------- */

test('unidades disponibles: GET /prestamos/:id/unidades-disponibles; 409 refresca la solicitud', async () => {
  await cargarBandeja()
  rutas['GET /prestamos/7/unidades-disponibles'] = () => ok([{ id: 90, codigo: 'INV-OSC-0090', estado: 'disponible', ubicacion: 'H-204' }])
  const r = await aprobaciones.unidadesLibres(7)
  assert.deepEqual(r, { ok: true, unidades: [{ id: 90, codigo: 'INV-OSC-0090', estado: 'disponible', ubicacion: 'H-204' }] })

  rutas['GET /prestamos/7/unidades-disponibles'] = () => error(409, 'Solo se puede resolver una solicitud pendiente.')
  rutas['GET /prestamos/7'] = () => ok(prestamoApi({ estado: 'rechazado', motivoRechazo: 'Otro: ya no aplica', usuario: { id: 3, nombre: 'Ana Pérez', correo: 'ana@aloe.ulima.edu.pe' } }))
  const no = await aprobaciones.unidadesLibres(7)
  assert.deepEqual([no.ok, no.status], [false, 409])
  assert.equal(registro.registroPorId(7).estado, 'Rechazada', 'la bandeja muestra el estado real')
})

test('aprobar: PUT /prestamos/:id/aprobar con equipoId numérico; la caché queda Aprobada con código y unidad', async () => {
  await cargarBandeja([prestamoApi({ usuario: usuario({ deudaPendiente: '0.00' }) })])
  rutas['PUT /prestamos/7/aprobar'] = () => ok({ id: 7, estado: 'aprobado', codigo: `PRE-${hoy.slice(0, 4)}-0007`, equipoId: 90, productoId: 9, fechaInicio: iso(hoy), fechaDevolucion: iso(sumarDias(hoy, 2)), usuarioId: 3 })
  rutas['GET /prestamos/7'] = () => ok(prestamoApi({ estado: 'aprobado', codigo: `PRE-${hoy.slice(0, 4)}-0007`, equipoId: 90, equipo: unidad90, usuario: { id: 3, nombre: 'Ana Pérez', correo: 'ana@aloe.ulima.edu.pe' } }))

  const r = await aprobaciones.aprobarSolicitud(7, '90', { autorizacionVerificada: true })
  assert.equal(r.ok, true)
  assert.deepEqual(rutasDe('PUT /prestamos/7/aprobar')[0].cuerpo, { equipoId: 90, autorizacionVerificada: true })
  const p = registro.registroPorId(7)
  assert.deepEqual([p.estado, p.estadoApi, p.prestamo, p.unidad, p.equipoId], ['Aprobada', 'aprobado', `PRE-${hoy.slice(0, 4)}-0007`, 'INV-OSC-0090', 90])
  assert.equal(p.solicitante.estado, 'activo', 'conserva lo que trajo la bandeja (estado y deuda del solicitante)')
  assert.equal(solicitudes.contarSolicitudesPendientes(), 0)
})

test('aprobar: sin unidad no llama al API; los 400/409 del API llegan como motivo legible', async () => {
  await cargarBandeja()
  assert.deepEqual(await aprobaciones.aprobarSolicitud(7, ''), { ok: false, motivo: 'Selecciona una unidad para aprobar.' })
  assert.equal(llamadas.length, 0)

  rutas['PUT /prestamos/7/aprobar'] = () => error(400, 'Confirma la autorización adicional del equipo.', { autorizacionVerificada: 'Debes verificar la autorización del docente.' })
  const r400 = await aprobaciones.aprobarSolicitud(7, 90)
  assert.deepEqual([r400.ok, r400.status, r400.motivo], [false, 400, 'Confirma la autorización adicional del equipo.'])
  assert.ok(r400.errores.autorizacionVerificada)

  rutas['PUT /prestamos/7/aprobar'] = () => error(409, 'El solicitante no está habilitado o tiene deuda pendiente.')
  rutas['GET /prestamos/7'] = () => ok(prestamoApi())
  const r409 = await aprobaciones.aprobarSolicitud(7, 90)
  assert.match(r409.motivo, /deuda pendiente/)
  assert.equal(rutasDe('GET /prestamos/7').length, 1, 'refresca la solicitud tras el 409')

  rutas['PUT /prestamos/7/aprobar'] = () => error(500, 'No se pudo completar la operación del préstamo.')
  await assert.rejects(aprobaciones.aprobarSolicitud(7, 90), (e) => e.status === 500)
})

test('rechazar: "Otro" exige detalle antes de llamar al API; el motivo se envía como lo espera el API', async () => {
  await cargarBandeja()
  assert.equal((await aprobaciones.rechazarSolicitud(7, 'Otro', '  ')).motivo, 'Describe el motivo del rechazo.')
  assert.equal((await aprobaciones.rechazarSolicitud(7, 'Inventado')).motivo, 'Selecciona un motivo de rechazo válido.')
  assert.equal(llamadas.length, 0)

  rutas['PUT /prestamos/7/rechazar'] = (_, cuerpo) => ok({ id: 7, estado: 'rechazado', motivoRechazo: `${cuerpo.motivoRechazo}: ${cuerpo.detalle}` })
  rutas['GET /prestamos/7'] = () => ok(prestamoApi({ estado: 'rechazado', motivoRechazo: 'Otro: Curso cancelado' }))
  const r = await aprobaciones.rechazarSolicitud(7, 'Otro', ' Curso cancelado ')
  assert.equal(r.ok, true)
  assert.deepEqual(rutasDe('PUT /prestamos/7/rechazar')[0].cuerpo, { motivoRechazo: 'Otro', detalle: 'Curso cancelado' })
  assert.deepEqual([registro.registroPorId(7).estado, registro.registroPorId(7).motivoRechazo], ['Rechazada', 'Otro: Curso cancelado'])

  rutas['PUT /prestamos/7/rechazar'] = () => ok({ id: 7, estado: 'rechazado', motivoRechazo: 'Sin unidades disponibles' })
  await aprobaciones.rechazarSolicitud(7, 'Sin unidades disponibles')
  assert.deepEqual(rutasDe('PUT /prestamos/7/rechazar')[1].cuerpo, { motivoRechazo: 'Sin unidades disponibles' })
})

test('proponer y reprogramar: la propuesta respeta préstamos aprobados/activos y la confirma PUT /reprogramar', async () => {
  PRODUCTOS.push({ id: 9, nombre: 'Osciloscopio Rigol', duracionMax: 5, unidades: [{ id: 90, codigo: 'INV-OSC-0090', estado: 'Disponible' }] })
  const ocupado = prestamoApi({ id: 8, estado: 'aprobado', codigo: 'PRE-2026-0008', equipoId: 90, equipo: unidad90, fechaInicio: iso(hoy), fechaDevolucion: iso(sumarDias(hoy, 3)) })
  await cargarBandeja([prestamoApi(), ocupado])

  const solicitud = registro.registroPorId(7)
  assert.equal(aprobaciones.unidadesLibresEnRango(PRODUCTOS[0], solicitudes.obtenerTodasLasSolicitudes(), hoy, sumarDias(hoy, 2), hoy, 7).length, 0)
  const propuesta = aprobaciones.proponerFechas(solicitud, hoy)
  assert.deepEqual(propuesta, { inicio: sumarDias(hoy, 4), fin: sumarDias(hoy, 6), dias: 2 })

  rutas['PUT /prestamos/7/reprogramar'] = (_, c) => ok({ id: 7, estado: 'pendiente', fechaInicio: iso(c.fechaInicio), fechaDevolucion: iso(c.fechaDevolucion) })
  rutas['GET /prestamos/7'] = () => ok(prestamoApi({ fechaInicio: iso(propuesta.inicio), fechaDevolucion: iso(propuesta.fin) }))
  const r = await aprobaciones.reprogramarSolicitud(7, propuesta)
  assert.equal(r.ok, true)
  assert.deepEqual(rutasDe('PUT /prestamos/7/reprogramar')[0].cuerpo, { fechaInicio: propuesta.inicio, fechaDevolucion: propuesta.fin })
  assert.deepEqual([registro.registroPorId(7).estado, registro.registroPorId(7).desde], ['Enviada', propuesta.inicio])

  rutas['PUT /prestamos/7/reprogramar'] = () => error(409, 'No hay una unidad libre durante las fechas propuestas.')
  assert.match((await aprobaciones.reprogramarSolicitud(7, propuesta)).motivo, /unidad libre/)
})

/* ---------- Entrega, constancia, vigentes y devolución ---------- */

test('entrega: PUT /prestamos/:id/entrega con fecha ISO y accesorios; el API pasa la unidad a Prestada', async () => {
  await cargarBandeja([prestamoApi({ estado: 'aprobado', codigo: 'PRE-2026-0007', equipoId: 90, equipo: unidad90 })])
  assert.equal((await prestamos.registrarEntrega(7, { fechaEntrega: 'ayer', accesorios: [] })).ok, false)
  assert.equal(llamadas.length, 0, 'una fecha inválida no llega al API')

  const entregado = prestamoApi({ estado: 'activo', codigo: 'PRE-2026-0007', equipoId: 90, equipo: unidad90, fechaEntrega: `${hoy}T14:30:00.000Z`, accesoriosEntregados: [{ nombre: 'Sonda', entregado: true }, { nombre: 'Cable', entregado: false }], observacionesEntrega: 'Sin rayones', constancia: { version: 1 } })
  rutas['PUT /prestamos/7/entrega'] = () => ok({ ...entregado, usuario: undefined, producto: undefined, equipo: undefined })
  rutas['GET /prestamos/7'] = () => ok(entregado)
  rutas['GET /productos/9'] = () => ok({ ...producto, unidades: [{ id: 90, codigo: 'INV-OSC-0090', estado: 'prestado' }] })

  const local = `${hoy}T09:30`
  const r = await prestamos.registrarEntrega(7, { fechaEntrega: local, accesorios: [{ nombre: 'Sonda', entregado: true }, { nombre: 'Cable', entregado: false }], observaciones: ' Sin rayones ' })
  assert.equal(r.ok, true)
  const cuerpo = rutasDe('PUT /prestamos/7/entrega')[0].cuerpo
  assert.deepEqual(cuerpo, { fechaEntrega: new Date(local).toISOString(), accesoriosEntregados: [{ nombre: 'Sonda', entregado: true }, { nombre: 'Cable', entregado: false }], observacionesEntrega: 'Sin rayones' })
  assert.equal(rutasDe('PUT /equipos/90/estado').length, 0, 'la vista no cambia la unidad a Prestada')
  assert.equal(rutasDe('GET /productos/9').length, 1, 'recarga el producto para ver la unidad Prestada')
  const p = prestamos.obtenerPrestamo(7)
  assert.deepEqual([p.estado, p.entrega.observaciones, p.tieneConstancia], ['Entregada', 'Sin rayones', true])
  assert.equal(PRODUCTOS.find((x) => x.id === 9).unidades[0].estado, 'Prestada')

  rutas['PUT /prestamos/7/entrega'] = () => error(409, 'Solo se entrega una solicitud aprobada que no tenga entrega registrada.')
  assert.match((await prestamos.registrarEntrega(7, { fechaEntrega: local, accesorios: [] })).motivo, /aprobada/)
})

test('constancia: GET /prestamos/:id/constancia → datos de la vista; 404 sin entrega y 403 ajena', async () => {
  rutas['GET /prestamos/7/constancia'] = () => ok({
    version: 1, prestamoId: 7, codigo: 'PRE-2026-0007',
    estudiante: { id: 3, nombre: 'Ana Pérez', correo: 'ana@aloe.ulima.edu.pe' }, encargado: { id: 1, nombre: 'Elena Rivas' },
    producto: { id: 9, nombre: 'Osciloscopio', marca: 'Rigol', modelo: 'DS1054Z' }, unidad: { id: 90, codigo: 'INV-OSC-0090', ubicacion: 'H-204' },
    fechaInicio: '2026-12-10T00:00:00.000Z', fechaDevolucionPactada: '2026-12-12T00:00:00.000Z', fechaEntrega: '2026-12-10T14:30:00.000Z',
    accesoriosEntregados: [{ nombre: 'Sonda', entregado: true }], observacionesEntrega: 'Sin rayones', penalizacionDiaria: 12, motivoAprobacion: null
  })
  const r = await constancias.constanciaDeSolicitud({ id: 7, curso: 'IN324 Circuitos' })
  assert.equal(r.ok, true)
  assert.deepEqual(r.constancia, {
    id: 7, codigo: 'PRE-2026-0007', estudiante: 'Ana Pérez', estudianteSub: 'ana@aloe.ulima.edu.pe', curso: 'IN324 Circuitos', docente: '',
    encargado: 'Elena Rivas', equipo: 'Osciloscopio (Rigol DS1054Z)', unidad: 'INV-OSC-0090', almacen: 'H-204',
    entrega: '10/12/2026 09:30', devolucion: '12/12/2026 · 19:00', accesorios: [{ nombre: 'Sonda', entregado: true }],
    observaciones: 'Sin rayones', penalidad: 12
  })

  rutas['GET /prestamos/8/constancia'] = () => error(404, 'Este préstamo no tiene una constancia de entrega registrada.')
  assert.equal((await constancias.obtenerConstancia(8)).motivo, 'sin-constancia')
  rutas['GET /prestamos/9/constancia'] = () => error(403, 'No puedes consultar esta constancia.')
  assert.equal((await constancias.obtenerConstancia(9)).motivo, 'sin-permiso')
})

test('vigentes: GET /prestamos/vigentes trae todas las páginas con la clasificación del API', async () => {
  const fila = (id, vencimiento, dia) => ({ ...prestamoApi({ id, estado: 'activo', codigo: `PRE-2026-00${id}`, equipoId: 90, equipo: unidad90, fechaDevolucion: iso(dia) }), vencimiento })
  rutas['GET /prestamos/vigentes'] = (q) => ok({
    data: q.page === '1' ? [fila(10, 'vencido', sumarDias(hoy, -2))] : [fila(11, 'vence_hoy', hoy)],
    resumen: { total: 2, vencidos: 1, hoy: 1, proximos: 0, sinFecha: 0 },
    meta: { total: 2, page: Number(q.page), limit: 50, totalPages: 2 }
  })
  const r = await prestamos.obtenerVigentes({ q: ' INV-OSC ' })
  assert.deepEqual(llamadas.map((l) => l.consulta), [{ q: 'INV-OSC', page: '1', limit: '50' }, { q: 'INV-OSC', page: '2', limit: '50' }])
  assert.deepEqual(r.prestamos.map((p) => [p.prestamo, p.vencimiento, p.estado]), [['PRE-2026-0010', 'vencido', 'Entregada'], ['PRE-2026-0011', 'vence_hoy', 'Entregada']])
  assert.equal(r.resumen.vencidos, 1)
})

test('devolución básica: PUT /prestamos/:id/devolucion (hoy sin cuerpo; día anterior a las 23:59 de Lima)', async () => {
  const activo = prestamoApi({ estado: 'activo', codigo: 'PRE-2026-0007', equipoId: 90, equipo: unidad90, fechaEntrega: `${sumarDias(hoy, -3)}T14:00:00.000Z`, fechaDevolucion: iso(sumarDias(hoy, -2)) })
  await cargarBandeja([activo])
  rutas['PUT /prestamos/7/devolucion'] = (_, c) => ok({ id: 7, estado: 'devuelto', fechaDevolucionReal: c.fechaDevolucionReal ? new Date(c.fechaDevolucionReal).toISOString() : new Date().toISOString() })
  rutas['GET /prestamos/7'] = () => ok({ ...activo, estado: 'devuelto', fechaDevolucionReal: `${hoy}T15:00:00.000Z`, usuario: undefined })
  rutas['GET /productos/9'] = () => ok({ ...producto, unidades: [{ id: 90, codigo: 'INV-OSC-0090', estado: 'disponible' }] })

  const r = await prestamos.registrarDevolucion(7, { fechaRetorno: hoy })
  assert.equal(r.ok, true)
  assert.deepEqual(rutasDe('PUT /prestamos/7/devolucion')[0].cuerpo, {})
  const p = prestamos.obtenerPrestamo(7)
  assert.deepEqual([p.estado, p.diasRetraso], ['Devuelta', 2])
  assert.equal(p.correo, 'ana@aloe.ulima.edu.pe', 'conserva el solicitante aunque el refresco no lo traiga')

  const ayer = sumarDias(hoy, -1)
  await prestamos.registrarDevolucion(7, { fechaRetorno: ayer })
  assert.deepEqual(rutasDe('PUT /prestamos/7/devolucion')[1].cuerpo, { fechaDevolucionReal: `${ayer}T23:59:00-05:00` })

  rutas['PUT /prestamos/7/devolucion'] = () => error(409, 'Solo se devuelve un préstamo activo.')
  assert.equal((await prestamos.registrarDevolucion(7)).motivo, 'Solo se devuelve un préstamo activo.')
})

test('próxima devolución: la más cercana entre los préstamos activos del producto', async () => {
  const activo = (id, dia) => prestamoApi({ id, estado: 'activo', codigo: `PRE-2026-00${id}`, equipoId: 90, equipo: unidad90, fechaDevolucion: iso(dia) })
  await cargarBandeja([activo(20, sumarDias(hoy, 6)), activo(21, sumarDias(hoy, 3)), prestamoApi({ id: 22, estado: 'aprobado', equipoId: 91, fechaDevolucion: iso(sumarDias(hoy, 1)) })])
  const osc = { id: 9, unidades: [{ codigo: 'INV-OSC-0090', estado: 'Prestada' }], proximaLiberacion: null }
  assert.equal(prestamos.proximaDevolucionDe(osc, hoy), sumarDias(hoy, 3))
  assert.equal(cupo.proximaDevolucionEquipo(osc, hoy), sumarDias(hoy, 3))
  assert.equal(cupo.proximaDevolucionEquipo({ id: 99, unidades: [] }, hoy), undefined)
})

test('renovación queda fuera de HU-4: responde que no está disponible y no llama al API', async () => {
  const r = await prestamos.renovarPrestamo(7, sumarDias(hoy, 5))
  assert.equal(r.ok, false)
  assert.equal(prestamos.limiteRenovacion({}), null)
  assert.equal(llamadas.length, 0)
})
