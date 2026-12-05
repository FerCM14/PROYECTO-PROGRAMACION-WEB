// HU-2 · Catálogo e inventario contra el API REST (fetch simulado, sin servidor).
// Comprueba el mapeo de estados, la validación de URLs de imagen, la carga del catálogo por rol,
// el cuerpo de cada escritura y la traducción de los errores del API a la forma de las vistas.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { test, beforeEach } from 'node:test'
import { transformSync } from 'rolldown/utils'

// Los imports del frontend sin extensión los resuelve Vite durante la compilación.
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

const ESTADOS_API = ['disponible', 'prestado', 'mantenimiento', 'de_baja']
// Lo que responde GET /catalogos (categorías) en el API.
const CATEGORIAS_API = [
  { id: 'robotica', nombre: 'Robótica' }, { id: 'medicion', nombre: 'Medición' }, { id: 'audiovisual', nombre: 'Audiovisual' },
  { id: 'computo', nombre: 'Cómputo' }, { id: 'redes', nombre: 'Redes' }, { id: 'fisica', nombre: 'Laboratorio de física' }
]
let productosApi = []
let unidadesApi = []
let llamadas = []
let respuestaForzada = null // { metodo, ruta, status, cuerpo }

function sembrarApi() {
  productosApi = [
    { id: 1, codigo: 'INV-0001', nombre: 'Kit de robótica Arduino Mega', marca: 'Arduino', modelo: 'Mega 2560', categoria: 'robotica', descripcion: 'Kit', imagen: '/imagenes/equipos/arduino-kit.webp', fotos: [], accesorios: ['Cable USB'], requiereAutorizacion: false, admiteRenovacion: true, penalizacion: '12.50', duracionMax: 7 },
    { id: 3, codigo: 'INV-0003', nombre: 'Kit de sensores Raspberry Pi', marca: 'Raspberry', modelo: 'Pi 4 Model B', categoria: 'robotica', descripcion: '', imagen: null, fotos: ['https://cdn.ejemplo.pe/rpi.jpg'], accesorios: [], requiereAutorizacion: true, admiteRenovacion: false, penalizacion: '0.00', duracionMax: null },
    { id: 4, codigo: 'INV-0004', nombre: 'Osciloscopio TBS1052B', marca: 'Tektronix', modelo: 'TBS1052B', categoria: 'medicion', descripcion: '', imagen: '/imagenes/equipos/osciloscopio.jpg', fotos: [], accesorios: [], requiereAutorizacion: true, admiteRenovacion: false, penalizacion: '15.00', duracionMax: 7 },
    { id: 9, codigo: 'INV-0009', nombre: 'Multímetro digital Fluke 115', marca: 'Fluke', modelo: '115', categoria: 'medicion', descripcion: '', imagen: '/imagenes/equipos/multimetro.jpg', fotos: [], accesorios: [], requiereAutorizacion: false, admiteRenovacion: false, penalizacion: '15.00', duracionMax: 15 },
    // Producto sin unidades: solo lo ve el encargado (GET /productos/inventario).
    { id: 20, codigo: 'INV-NUEVO', nombre: 'Equipo nuevo', marca: 'QA', modelo: 'Sin unidades', categoria: 'redes', descripcion: '', imagen: null, fotos: [], accesorios: [], requiereAutorizacion: false, admiteRenovacion: false, penalizacion: '15.00', duracionMax: 7 }
  ]
  unidadesApi = [
    { id: 10, productoId: 1, codigo: 'INV-ARD-0010', estado: 'disponible', ubicacion: 'Almacén H-102' },
    { id: 11, productoId: 1, codigo: 'INV-ARD-0011', estado: 'prestado', ubicacion: 'Almacén H-102' },
    { id: 30, productoId: 3, codigo: 'INV-RPI-0030', estado: 'mantenimiento', ubicacion: 'Almacén H-102', motivoEstado: 'Pantalla' },
    { id: 31, productoId: 3, codigo: 'INV-RPI-0031', estado: 'disponible', ubicacion: 'Almacén H-102' },
    { id: 15, productoId: 4, codigo: 'INV-OSC-0042', estado: 'disponible', ubicacion: 'Almacén H-102' },
    { id: 16, productoId: 4, codigo: 'INV-OSC-0043', estado: 'de_baja', ubicacion: 'Almacén H-102', motivoEstado: 'Pantalla rota',
      historialEstados: [{ anterior: 'disponible', estado: 'de_baja', motivo: 'Pantalla rota', fecha: '2026-12-01T10:00:00Z' }] },
    { id: 90, productoId: 9, codigo: 'INV-MUL-0090', estado: 'disponible', ubicacion: 'Almacén H-102' }
  ]
}

const conteos = (p) => {
  const propias = unidadesApi.filter((u) => u.productoId === p.id)
  return { ...p, total: propias.length, activas: propias.filter((u) => u.estado !== 'de_baja').length, libres: propias.filter((u) => u.estado === 'disponible').length }
}

const respuesta = (status, cuerpo) => ({ ok: status >= 200 && status < 300, status, text: async () => (cuerpo === undefined ? '' : JSON.stringify(cuerpo)) })

globalThis.fetch = async (url, opciones = {}) => {
  const { pathname, searchParams } = new URL(url, 'http://api.local')
  const metodo = opciones.method || 'GET'
  const cuerpo = opciones.body ? JSON.parse(opciones.body) : undefined
  llamadas.push({ metodo, ruta: pathname, consulta: Object.fromEntries(searchParams), cuerpo, auth: opciones.headers?.Authorization })
  if (respuestaForzada && respuestaForzada.metodo === metodo && respuestaForzada.ruta === pathname) {
    const { status, cuerpo: c } = respuestaForzada
    respuestaForzada = null
    return respuesta(status, c)
  }
  let m
  if (metodo === 'GET' && (pathname === '/productos' || pathname === '/productos/inventario')) {
    const inventario = pathname.endsWith('inventario')
    const lista = productosApi.map(conteos).filter((p) => inventario || p.activas > 0)
    const limit = Number(searchParams.get('limit')); const page = Number(searchParams.get('page'))
    return respuesta(200, { data: lista.slice((page - 1) * limit, page * limit), meta: { total: lista.length, page, limit, totalPages: Math.max(1, Math.ceil(lista.length / limit)) } })
  }
  if (metodo === 'GET' && pathname === '/equipos') return respuesta(200, unidadesApi)
  if (metodo === 'GET' && (m = /^\/productos\/(\d+)$/.exec(pathname))) {
    const p = productosApi.find((x) => x.id === Number(m[1]))
    if (!p) return respuesta(404, { success: false, message: 'No se encontró.' })
    return respuesta(200, { ...conteos(p), unidades: unidadesApi.filter((u) => u.productoId === p.id).map(({ productoId: _omitido, ...u }) => u) })
  }
  if (metodo === 'POST' && pathname === '/productos') {
    const nuevo = { id: 50, codigo: 'INV-AB12CD34', descripcion: '', accesorios: [], requiereAutorizacion: false, admiteRenovacion: false, penalizacion: '15.00', duracionMax: null, ...cuerpo, imagen: cuerpo.fotos?.[0] || null }
    productosApi.push(nuevo)
    return respuesta(201, nuevo)
  }
  if (metodo === 'PUT' && (m = /^\/productos\/(\d+)\/condiciones$/.exec(pathname))) {
    const p = productosApi.find((x) => x.id === Number(m[1]))
    Object.assign(p, cuerpo, { penalizacion: String(cuerpo.penalizacion) })
    return respuesta(200, { duracionMax: p.duracionMax, requiereAutorizacion: p.requiereAutorizacion, admiteRenovacion: p.admiteRenovacion, penalizacion: Number(p.penalizacion) })
  }
  if (metodo === 'PUT' && (m = /^\/productos\/(\d+)$/.exec(pathname))) {
    const p = productosApi.find((x) => x.id === Number(m[1]))
    Object.assign(p, cuerpo, { imagen: cuerpo.fotos?.[0] || null })
    return respuesta(200, p)
  }
  if (metodo === 'DELETE' && (m = /^\/productos\/(\d+)$/.exec(pathname))) {
    productosApi = productosApi.filter((x) => x.id !== Number(m[1]))
    return respuesta(200, { eliminado: true, id: Number(m[1]) })
  }
  if (metodo === 'POST' && (m = /^\/productos\/(\d+)\/unidades$/.exec(pathname))) {
    if (unidadesApi.some((u) => u.codigo === cuerpo.codigo)) return respuesta(409, { success: false, message: 'El código o la combinación de marca y modelo ya existe.' })
    const nueva = { id: 100 + unidadesApi.length, productoId: Number(m[1]), estado: 'disponible', ...cuerpo }
    unidadesApi.push(nueva)
    return respuesta(201, nueva)
  }
  if (metodo === 'PUT' && (m = /^\/equipos\/(\d+)\/estado$/.exec(pathname))) {
    const u = unidadesApi.find((x) => x.id === Number(m[1]))
    if (!ESTADOS_API.includes(cuerpo.estado) || cuerpo.estado === 'prestado') return respuesta(400, { success: false, message: 'Estado inválido.' })
    if (!cuerpo.motivo) return respuesta(400, { success: false, message: 'Revisa los campos del formulario.', errores: { motivo: 'Ingresa un texto no vacío.' } })
    u.estado = cuerpo.estado
    u.motivoEstado = cuerpo.motivo
    return respuesta(200, u)
  }
  return respuesta(404, { success: false, message: 'Ruta no encontrada.' })
}

const estados = await import('../src/shared/estados.js')
const imagenes = await import('../src/shared/utils/imagenes.js')
const productos = await import('../src/modulos/equipos/services/Producto.js')
const { obtenerInventario, contarUnidades } = await import('../src/modulos/equipos/services/Inventario.js')
const { cambiarEstadoUnidadManual } = await import('../src/modulos/equipos/services/EstadoUnidad.js')
const { disponibilidadEquipo } = await import('../src/modulos/equipos/services/CupoEquipo.js')

function iniciarSesion(rol) {
  if (rol) registros.set('token', `token-${rol}`)
  else registros.delete('token')
}

beforeEach(() => {
  sembrarApi()
  llamadas = []
  respuestaForzada = null
  registros.clear()
})

/* ---------- Estados y fotos ---------- */

test('mapeo bidireccional de estados de unidad y de préstamo', () => {
  assert.deepEqual(ESTADOS_API.map(estados.estadoUnidadUI), ['Disponible', 'Prestada', 'Mantenimiento', 'De baja'])
  for (const api of ESTADOS_API) assert.equal(estados.estadoUnidadApi(estados.estadoUnidadUI(api)), api)
  assert.equal(estados.estadoUnidadApi('Inventada'), undefined)
  assert.equal(estados.estadoUnidadUI('otro'), 'otro')
  for (const api of ['pendiente', 'aprobado', 'activo', 'devuelto', 'rechazado']) {
    assert.equal(estados.estadoPrestamoApi(estados.estadoPrestamoUI(api)), api)
  }
  assert.equal(estados.estadoPrestamoUI('activo'), 'Entregada')
})

test('URL de imagen: acepta http(s) y rutas del sitio; rechaza base64, javascript:, // y espacios', () => {
  for (const ok of ['https://cdn.ejemplo.pe/foto.jpg', 'http://localhost:5173/a.png', '/imagenes/equipos/osciloscopio.jpg', '  /imagenes/x.webp  ']) {
    assert.equal(imagenes.validarUrlImagen(ok).ok, true, ok)
  }
  assert.equal(imagenes.validarUrlImagen('  /imagenes/x.webp ').valor, '/imagenes/x.webp')
  for (const malo of ['', 'data:image/png;base64,AAAA', 'javascript:alert(1)', '//evil.com/a.jpg', 'ftp://x.com/a.jpg', 'imagenes/a.jpg', 'https://', 'https://a.com/ruta con espacio.jpg', `/${'a'.repeat(2048)}`]) {
    assert.equal(imagenes.validarUrlImagen(malo).ok, false, malo)
  }
  assert.match(imagenes.validarUrlImagen('data:image/png;base64,AAAA').error, /base64/)
})

test('imagenEquipo usa la primera foto válida, luego la imagen y si no la ilustración de la categoría', () => {
  assert.equal(imagenes.imagenEquipo({ fotos: ['data:image/png;base64,AA', 'https://a.pe/1.jpg'], imagen: '/b.jpg', categoria: 'redes' }), 'https://a.pe/1.jpg')
  assert.equal(imagenes.imagenEquipo({ fotos: [], imagen: '/b.jpg', categoria: 'redes' }), '/b.jpg')
  assert.equal(imagenes.imagenEquipo({ fotos: [], imagen: 'javascript:alert(1)', categoria: 'redes' }), '/imagenes/redes.svg')
  assert.equal(imagenes.imagenEquipo({ categoria: 'desconocida' }), '/imagenes/medicion.svg')
})

/* ---------- Carga del catálogo ---------- */

test('visitante: GET /productos sin token, conteos del API y sin lista de unidades', async () => {
  iniciarSesion(null)
  await productos.cargarCatalogo({ forzar: true })
  assert.deepEqual(llamadas.map((l) => `${l.metodo} ${l.ruta}`), ['GET /productos'])
  assert.equal(llamadas[0].auth, undefined)
  assert.deepEqual(productos.PRODUCTOS.map((p) => p.id).sort((a, b) => a - b), [1, 3, 4, 9]) // sin el producto sin unidades
  const osc = productos.obtenerProducto('4')
  assert.equal(osc.unidadesCargadas, false)
  assert.deepEqual([osc.total, osc.activas, osc.libres], [2, 1, 1])
  assert.equal(osc.penalizacion, 15)
  assert.equal(osc.autorizacion, true)
  const { activas, libres } = disponibilidadEquipo(osc)
  assert.deepEqual([activas.length, libres], [1, 1])
  assert.equal(productos.obtenerProducto(1).renovable, true)
  assert.equal(productos.obtenerProducto(3).duracionMax, null)
  assert.equal(productos.estadoCatalogo().cargado, true)
})

test('encargado: /productos/inventario + /equipos con token, unidades con estados de la UI', async () => {
  iniciarSesion('encargado')
  await productos.cargarCatalogo({ rol: 'encargado', forzar: true })
  assert.deepEqual(llamadas.map((l) => `${l.metodo} ${l.ruta}`).sort(), ['GET /equipos', 'GET /productos/inventario'])
  assert.ok(llamadas.every((l) => l.auth === 'Bearer token-encargado'))
  assert.ok(productos.obtenerProducto(20), 'incluye productos sin unidades')
  const ard = productos.obtenerProducto(1)
  assert.deepEqual(ard.unidades.map((u) => [u.codigo, u.estado]), [['INV-ARD-0010', 'Disponible'], ['INV-ARD-0011', 'Prestada']])
  const osc = productos.obtenerProducto(4)
  const baja = osc.unidades.find((u) => u.codigo === 'INV-OSC-0043')
  assert.equal(baja.estado, 'De baja')
  assert.equal(baja.motivoBaja, 'Pantalla rota')
  assert.equal(baja.historial[0].estado, 'De baja')
  assert.deepEqual(disponibilidadEquipo(osc).activas.map((u) => u.codigo), ['INV-OSC-0042'])
  assert.equal(contarUnidades(), unidadesApi.length)
  assert.equal(obtenerInventario().length, 5)
})

test('estudiante: /productos + /equipos; una segunda carga con la misma sesión no repite llamadas', async () => {
  iniciarSesion('estudiante')
  await productos.cargarCatalogo({ rol: 'estudiante', forzar: true })
  assert.deepEqual(llamadas.map((l) => l.ruta).sort(), ['/equipos', '/productos'])
  assert.equal(productos.obtenerProducto(3).unidades.length, 2)
  llamadas = []
  await productos.cargarCatalogo({ rol: 'estudiante' })
  assert.equal(llamadas.length, 0)
})

test('ficha: GET /productos/:id trae las unidades; un 404 lo quita de la memoria', async () => {
  iniciarSesion(null)
  await productos.cargarCatalogo({ forzar: true })
  const ficha = await productos.cargarProducto(4)
  assert.equal(ficha.unidadesCargadas, true)
  assert.equal(productos.obtenerProducto(4).unidades.length, 2)
  assert.equal(productos.obtenerProducto(4).unidades[0].productoId, 4)
  productosApi = productosApi.filter((p) => p.id !== 4)
  assert.equal(await productos.cargarProducto(4), null)
  assert.equal(productos.obtenerProducto(4), null)
})

test('un error de red deja el catálogo sin cargar y con mensaje', async () => {
  const original = globalThis.fetch
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch') }
  try {
    iniciarSesion('otro-rol')
    await assert.rejects(productos.cargarCatalogo({ rol: 'otro-rol', forzar: true }), (e) => e.status === 0)
    assert.match(productos.estadoCatalogo().error, /No se pudo conectar/)
  } finally {
    globalThis.fetch = original
  }
})

/* ---------- Escrituras del encargado ---------- */

test('alta y edición de producto envían solo URLs de fotos; 409 se muestra como modelo duplicado', async () => {
  iniciarSesion('encargado')
  await productos.cargarCatalogo({ rol: 'encargado', forzar: true })
  const datos = { nombre: ' Router ', marca: 'MikroTik ', modelo: 'hAP ac2', categoria: 'redes', descripcion: 'Doble banda', accesorios: ['Fuente'], fotos: ['https://cdn.ejemplo.pe/r.jpg', '/imagenes/equipos/router.webp'] }
  const alta = await productos.agregarProducto(datos)
  assert.equal(alta.ok, true)
  const post = llamadas.find((l) => l.metodo === 'POST')
  assert.deepEqual(post.cuerpo, { nombre: 'Router', marca: 'MikroTik', modelo: 'hAP ac2', categoria: 'redes', descripcion: 'Doble banda', accesorios: ['Fuente'], fotos: datos.fotos })
  assert.equal(alta.producto.id, 50)
  assert.ok(productos.obtenerProducto(50), 'recarga el catálogo tras el alta')

  const edicion = await productos.actualizarProducto(50, { ...datos, nombre: 'Router doble banda', fotos: [] })
  assert.equal(edicion.ok, true)
  assert.equal(productos.obtenerProducto(50).nombre, 'Router doble banda')
  assert.equal(productos.obtenerProducto(50).imagen, '')

  respuestaForzada = { metodo: 'POST', ruta: '/productos', status: 409, cuerpo: { success: false, message: 'Ya existe un producto con esa marca y modelo.' } }
  const duplicado = await productos.agregarProducto(datos)
  assert.deepEqual(duplicado.errores, { modelo: productos.MENSAJE_EQUIPO_DUPLICADO })

  respuestaForzada = { metodo: 'PUT', ruta: '/productos/50', status: 400, cuerpo: { success: false, message: 'La imagen debe ser una URL HTTP o una ruta local.', errores: { fotos: 'No se admiten archivos ni imágenes base64.' } } }
  const invalido = await productos.actualizarProducto(50, datos)
  assert.equal(invalido.errores.fotos, 'No se admiten archivos ni imágenes base64.')
  assert.match(invalido.errores.general, /URL HTTP/)
})

test('eliminar: éxito recarga; 409 devuelve el motivo del API', async () => {
  iniciarSesion('encargado')
  await productos.cargarCatalogo({ rol: 'encargado', forzar: true })
  respuestaForzada = { metodo: 'DELETE', ruta: '/productos/1', status: 409, cuerpo: { success: false, message: 'El producto tiene préstamos o solicitudes pendientes.' } }
  assert.deepEqual(await productos.eliminarProducto(1), { ok: false, motivo: 'El producto tiene préstamos o solicitudes pendientes.' })
  assert.deepEqual(await productos.eliminarProducto(20), { ok: true })
  assert.equal(productos.obtenerProducto(20), null)
})

test('condiciones: dias → duracionMax (vacío = sin límite) y penalidad numérica', async () => {
  iniciarSesion('encargado')
  await productos.cargarCatalogo({ rol: 'encargado', forzar: true })
  const r = await productos.guardarCondicionesProducto(9, { dias: '', penalizacion: '12,50', requiereAutorizacion: true, admiteRenovacion: true })
  assert.equal(r.ok, true)
  assert.deepEqual(llamadas.find((l) => l.ruta === '/productos/9/condiciones').cuerpo, { duracionMax: null, penalizacion: 12.5, requiereAutorizacion: true, admiteRenovacion: true })
  assert.deepEqual(r.condiciones, { dias: null, penalizacion: 12.5, requiereAutorizacion: true, admiteRenovacion: true })
  const p = productos.obtenerProducto(9)
  assert.deepEqual([p.duracionMax, p.penalizacion, p.autorizacion, p.renovable], [null, 12.5, true, true])
  assert.equal((await productos.guardarCondicionesProducto(9, { dias: '45', penalizacion: '1', requiereAutorizacion: true, admiteRenovacion: true })).ok, false)
  assert.equal(llamadas.filter((l) => l.metodo === 'PUT').length, 1, 'no envía datos inválidos')
})

test('unidades: alta con formato INV-XXX-0000, duplicado por 409 y cambio de estado con motivo', async () => {
  iniciarSesion('encargado')
  await productos.cargarCatalogo({ rol: 'encargado', forzar: true })
  assert.deepEqual(await productos.registrarUnidadProducto(9, { codigo: 'mal', ubicacion: 'Almacén H-102' }), { ok: false, motivo: 'datos-invalidos' })
  assert.deepEqual(await productos.registrarUnidadProducto(9, { codigo: ' inv-mul-0091 ', ubicacion: 'Almacén H-102' }), { ok: true })
  assert.deepEqual(llamadas.find((l) => l.metodo === 'POST').cuerpo, { codigo: 'INV-MUL-0091', ubicacion: 'Almacén H-102', observaciones: '' })
  assert.ok(productos.obtenerProducto(9).unidades.some((u) => u.codigo === 'INV-MUL-0091' && u.estado === 'Disponible'))
  assert.equal((await productos.registrarUnidadProducto(9, { codigo: 'INV-MUL-0091', ubicacion: 'Almacén H-102' })).motivo, 'codigo-duplicado')

  // Mantenimiento exige motivo en la vista; Disponible usa un motivo por defecto (el API lo exige siempre).
  assert.equal((await cambiarEstadoUnidadManual('INV-MUL-0090', 'Mantenimiento', ' ')).campo, 'motivo')
  assert.deepEqual(await cambiarEstadoUnidadManual('INV-MUL-0090', 'Mantenimiento', 'Calibración'), { ok: true })
  assert.deepEqual(llamadas.filter((l) => l.ruta === '/equipos/90/estado').at(-1).cuerpo, { estado: 'mantenimiento', motivo: 'Calibración' })
  assert.equal(productos.obtenerProducto(9).unidades.find((u) => u.codigo === 'INV-MUL-0090').estado, 'Mantenimiento')
  assert.deepEqual(await cambiarEstadoUnidadManual('INV-MUL-0090', 'Disponible', ''), { ok: true })
  assert.equal(llamadas.filter((l) => l.ruta === '/equipos/90/estado').at(-1).cuerpo.estado, 'disponible')

  // Transiciones que la vista bloquea antes de llamar al API.
  assert.match((await cambiarEstadoUnidadManual('INV-ARD-0011', 'Disponible', 'x')).mensaje, /devolución/)
  assert.match((await cambiarEstadoUnidadManual('INV-OSC-0043', 'Disponible', 'x')).mensaje, /definitiva/)
  assert.match((await cambiarEstadoUnidadManual('INV-NO-EXISTE', 'Disponible', 'x')).mensaje, /No se encontró/)
  respuestaForzada = { metodo: 'PUT', ruta: '/equipos/15/estado', status: 409, cuerpo: { success: false, message: 'La unidad tiene un préstamo o solicitud asignados.' } }
  assert.deepEqual(await cambiarEstadoUnidadManual('INV-OSC-0042', 'De baja', 'Golpe'), { ok: false, mensaje: 'La unidad tiene un préstamo o solicitud asignados.', campo: undefined })
  assert.equal((await productos.cambiarEstadoUnidad('INV-OSC-0042', 'Prestada')).motivo, 'gestionado-por-prestamos')
})

/* ---------- Funciones de las páginas que usan el catálogo ---------- */

function extraerFuncion(ruta, nombre) {
  const source = readFileSync(new URL(ruta, import.meta.url), 'utf8')
  const { code } = transformSync(ruta.split('/').at(-1), source, { jsx: { runtime: 'classic' } })
  const cuerpo = code.replace(/^import .*$/gm, '').replace(/^export default .*$/gm, '')
  return new Function(cuerpo + `\nreturn ${nombre}`)()
}

test('retorno después del login restringido a fichas internas vigentes', async () => {
  iniciarSesion(null)
  await productos.cargarCatalogo({ forzar: true })
  const destinoTrasLogin = extraerFuncion('../src/modulos/usuarios/pages/LoginPage.jsx', 'destinoTrasLogin')
  const destino = (rol, desde) => destinoTrasLogin(rol, desde, productos.obtenerProducto)
  assert.equal(destino('estudiante', '/equipo/4'), '/catalogo/4')
  assert.equal(destino('estudiante', '/visitante/cata/9'), '/catalogo/9')
  assert.equal(destino('encargado', '/equipo/4'), '/encargado/inventario')
  assert.equal(destino('estudiante', 'https://externo.test/equipo/1'), '/cuenta')
  assert.equal(destino('estudiante', '//externo.test/equipo/1'), '/cuenta')
  assert.equal(destino('estudiante', '/equipo/777'), '/cuenta')
})

test('el término buscado en Inicio filtra el catálogo sin importar mayúsculas ni tildes', async () => {
  iniciarSesion('estudiante')
  await productos.cargarCatalogo({ rol: 'estudiante', forzar: true })
  const filtrarProductos = extraerFuncion('../src/modulos/equipos/pages/Catalogo.jsx', 'filtrarProductos')
  const equipo = { PRODUCTOS: productos.PRODUCTOS, obtenerProducto: productos.obtenerProducto, obtenerCategoria: (id) => CATEGORIAS_API.find((c) => c.id === id) || null, disponibilidadEquipo }
  const filtros = { categorias: [], disponibilidad: 'todas', duracion: 'sin-limite' }
  const ids = (q, f = filtros) => filtrarProductos(f, q, equipo).map((p) => p.id).sort((a, b) => a - b)

  assert.deepEqual(ids(''), [1, 3, 4, 9])
  assert.deepEqual(ids('OSCILOSCOPIO'), [4])
  assert.deepEqual(ids('robotica'), ids('Robótica'))
  assert.deepEqual(ids('medición'), [4, 9])
  assert.deepEqual(ids('tbs1052b'), [4]) // modelo
  assert.deepEqual(ids('inv-0009'), [9]) // código
  assert.deepEqual(ids('kit robotica'), [1, 3])
  assert.deepEqual(ids('Kit Arduino'), [1])
  assert.deepEqual(ids('palabra-que-no-existe'), [])
  assert.deepEqual(ids('', { ...filtros, duracion: '7' }), [1, 4]) // sin límite (3) y 15 días (9) quedan fuera
})
