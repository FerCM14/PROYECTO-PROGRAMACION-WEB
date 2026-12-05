// HU-2 · Catálogo e inventario contra el API REST (/productos y /equipos).
// Ya no hay datos de ejemplo ni localStorage: el catálogo se carga del API y se guarda en memoria
// (PRODUCTOS) para que las vistas lo lean de forma síncrona. Cada escritura vuelve a cargarlo.
//
// Qué se carga según la sesión:
//   visitante  → GET /productos (solo productos con unidades activas; sin lista de unidades)
//                y GET /productos/:id al abrir una ficha (incluye sus unidades)
//   estudiante → lo anterior + GET /equipos (unidades de todos los productos)
//   encargado  → GET /productos/inventario (incluye productos sin unidades) + GET /equipos
import { apiGet, apiPost, apiPut, apiDelete, ErrorApi, leerToken } from '../../../shared/api'
import { estadoUnidadUI } from '../../../shared/estados'

export const CATEGORIAS = [
  { id: 'robotica', nombre: 'Robótica', etiqueta: 'ROBÓTICA' },
  { id: 'medicion', nombre: 'Medición', etiqueta: 'MEDICIÓN' },
  { id: 'audiovisual', nombre: 'Audiovisual', etiqueta: 'AUDIOVISUAL' },
  { id: 'computo', nombre: 'Cómputo', etiqueta: 'CÓMPUTO' },
  { id: 'redes', nombre: 'Redes', etiqueta: 'REDES' },
  { id: 'fisica', nombre: 'Laboratorio de física', etiqueta: 'LAB. FÍSICA' }
]

export const RECOJO = {
  lugar: 'Almacén H-102',
  horario: 'lunes a viernes de 08:00 a 19:00'
}

export const MENSAJE_EQUIPO_DUPLICADO = 'Ya existe un equipo con esta marca y modelo.'

// Catálogo en memoria. Se modifica en el sitio (no se reasigna) para que los imports vean siempre la misma lista.
export const PRODUCTOS = []

const avisar = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event('datos-actualizados')) }

/* ---------- Conversión API → vista ---------- */

// Unidad del API → { id, codigo, estado: 'Disponible' | 'Prestada' | 'Mantenimiento' | 'De baja', ... }
export function unidadDesdeApi(u) {
  const estado = estadoUnidadUI(u.estado)
  return {
    id: u.id,
    productoId: u.productoId ?? null,
    codigo: u.codigo,
    estado,
    ubicacion: u.ubicacion || '',
    observaciones: u.observaciones || '',
    nota: u.motivoEstado || '',
    ...(estado === 'De baja' && u.motivoEstado ? { motivoBaja: u.motivoEstado } : {}),
    historial: Array.isArray(u.historialEstados)
      ? u.historialEstados.map((h) => ({ ...h, anterior: estadoUnidadUI(h.anterior), estado: estadoUnidadUI(h.estado) }))
      : []
  }
}

// Producto del API → forma que usan las vistas. unidades: lista ya convertida o null si no se conoce.
export function productoDesdeApi(p, unidades = null) {
  const lista = unidades ?? []
  const conocidas = unidades !== null
  return {
    id: p.id,
    codigo: p.codigo,
    nombre: p.nombre,
    titulo: p.nombre,
    marca: p.marca || '',
    modelo: p.modelo || '',
    categoria: p.categoria || '',
    descripcion: p.descripcion || '',
    imagen: p.imagen || '',
    fotos: Array.isArray(p.fotos) ? p.fotos : [],
    accesorios: Array.isArray(p.accesorios) ? p.accesorios : [],
    duracionMax: p.duracionMax ?? null,
    penalizacion: Number(p.penalizacion ?? 0),
    autorizacion: Boolean(p.requiereAutorizacion),
    renovable: Boolean(p.admiteRenovacion),
    // La fecha de la próxima devolución sale de los préstamos (HU-4), no del producto.
    proximaLiberacion: null,
    // Conteos del API (los mismos que filtra el catálogo); con unidades conocidas se recalculan de ellas.
    total: conocidas ? lista.length : Number(p.total ?? 0),
    activas: conocidas ? lista.filter((u) => u.estado !== 'De baja').length : Number(p.activas ?? 0),
    libres: conocidas ? lista.filter((u) => u.estado === 'Disponible').length : Number(p.libres ?? 0),
    unidadesCargadas: conocidas,
    unidades: lista
  }
}

/* ---------- Carga del catálogo ---------- */

let claveCargada = null // `${rol}|${token}` de la última carga
let cargaEnCurso = null
let ultimoError = ''
let version = 0 // cambia con cada carga: sirve como dependencia de useMemo en las vistas

// Recorre todas las páginas de un listado paginado del API ({ data, meta }).
async function leerTodasLasPaginas(ruta) {
  const productos = []
  for (let page = 1; ; page += 1) {
    const respuesta = await apiGet(ruta, { page, limit: 50, orden: 'az' })
    productos.push(...(respuesta?.data || []))
    if (page >= (respuesta?.meta?.totalPages || 1)) return productos
  }
}

function reemplazarCatalogo(lista) {
  // Sin sesión el catálogo no trae unidades: se conservan las de una ficha ya cargada con GET /productos/:id.
  const fusionada = lista.map((nuevo) => {
    if (nuevo.unidadesCargadas) return nuevo
    const previo = PRODUCTOS.find((p) => p.id === nuevo.id)
    return previo?.unidadesCargadas ? previo : nuevo
  })
  PRODUCTOS.splice(0, PRODUCTOS.length, ...fusionada)
  version += 1
}

// Carga el catálogo para el rol indicado. forzar: vuelve a leer aunque ya esté cargado.
export async function cargarCatalogo({ rol = null, forzar = false } = {}) {
  const token = leerToken()
  const clave = `${token ? rol || 'sesion' : 'visitante'}|${token || ''}`
  if (!forzar && clave === claveCargada) return PRODUCTOS
  if (cargaEnCurso && !forzar && cargaEnCurso.clave === clave) return cargaEnCurso.promesa

  const promesa = (async () => {
    try {
      const esEncargado = token && rol === 'encargado'
      const [productos, unidades] = await Promise.all([
        leerTodasLasPaginas(esEncargado ? '/productos/inventario' : '/productos'),
        token ? apiGet('/equipos') : Promise.resolve(null)
      ])
      const porProducto = new Map()
      for (const u of Array.isArray(unidades) ? unidades : []) {
        if (u.productoId == null) continue
        if (!porProducto.has(u.productoId)) porProducto.set(u.productoId, [])
        porProducto.get(u.productoId).push(unidadDesdeApi(u))
      }
      for (const lista of porProducto.values()) lista.sort((a, b) => a.codigo.localeCompare(b.codigo))
      reemplazarCatalogo(productos.map((p) => productoDesdeApi(p, unidades ? porProducto.get(p.id) || [] : null)))
      claveCargada = clave
      ultimoError = ''
    } catch (error) {
      ultimoError = error?.message || 'No se pudo cargar el catálogo.'
      throw error
    } finally {
      if (cargaEnCurso?.promesa === promesa) cargaEnCurso = null
      avisar()
    }
    return PRODUCTOS
  })()
  cargaEnCurso = { clave, promesa }
  return promesa
}

// Para el proveedor: carga si cambió la sesión; los errores quedan en estadoCatalogo().
export function asegurarCatalogo(rol) {
  cargarCatalogo({ rol }).catch(() => {})
}

const recargar = () => cargarCatalogo({ rol: rolCargado(), forzar: true }).catch(() => {})
const rolCargado = () => (claveCargada || '').split('|')[0] || null

export function estadoCatalogo() {
  return { cargado: claveCargada !== null, cargando: Boolean(cargaEnCurso), error: ultimoError, version }
}

// GET /productos/:id: trae un producto con sus unidades (fichas de detalle, también para visitantes).
export async function cargarProducto(id) {
  try {
    const p = await apiGet(`/productos/${Number(id)}`)
    const producto = productoDesdeApi(p, (p.unidades || []).map((u) => unidadDesdeApi({ ...u, productoId: p.id })))
    const indice = PRODUCTOS.findIndex((x) => x.id === producto.id)
    if (indice >= 0) PRODUCTOS[indice] = producto
    else PRODUCTOS.push(producto)
    version += 1
    avisar()
    return producto
  } catch (error) {
    if (error instanceof ErrorApi && (error.status === 404 || error.status === 400)) {
      const indice = PRODUCTOS.findIndex((x) => x.id === Number(id))
      if (indice >= 0) { PRODUCTOS.splice(indice, 1); version += 1; avisar() }
      return null
    }
    throw error
  }
}

/* ---------- Consultas (síncronas, sobre la memoria) ---------- */

export function obtenerCategoria(id) {
  return CATEGORIAS.find((categoria) => categoria.id === id) || null
}

export function contarPorCategoria(id) {
  return PRODUCTOS.filter((producto) => producto.categoria === id).length
}

export function obtenerProducto(id) {
  return PRODUCTOS.find((p) => p.id === Number(id)) || null
}

// Busca una unidad por su código en el catálogo cargado.
export function buscarUnidad(codigo) {
  for (const producto of PRODUCTOS) {
    const unidad = producto.unidades.find((u) => u.codigo === codigo)
    if (unidad) return { producto, unidad }
  }
  return null
}

function normalizarIdentificacion(texto) {
  return String(texto || '').trim().toLowerCase().replace(/\s+/g, ' ')
}

// Aviso previo en el formulario; el API vuelve a comprobarlo (409).
export function existeEquipo(marca, modelo, ignorarId = null) {
  const marcaBuscada = normalizarIdentificacion(marca)
  const modeloBuscado = normalizarIdentificacion(modelo)
  if (!marcaBuscada || !modeloBuscado) return false
  return PRODUCTOS.some(
    (p) =>
      p.id !== Number(ignorarId) &&
      normalizarIdentificacion(p.marca) === marcaBuscada &&
      normalizarIdentificacion(p.modelo) === modeloBuscado
  )
}

export function normalizarDiasPrestamo(valor) {
  if (valor === null) return null
  if (typeof valor !== 'string' && typeof valor !== 'number') return undefined
  const texto = String(valor).trim()
  if (!texto) return null
  const dias = Number(texto)
  return /^\d+$/.test(texto) && dias >= 1 && dias <= 30 ? dias : undefined
}

export function normalizarPenalidadPrestamo(valor) {
  if (typeof valor !== 'string' && typeof valor !== 'number') return undefined
  const texto = String(valor).trim().replace(',', '.')
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(texto)) return undefined

  const [soles, centimos = ''] = texto.split('.')
  const esperado = `${(soles || '0').replace(/^0+(?=\d)/, '')}.${centimos.padEnd(2, '0')}`
  const importe = Number(texto)
  return Number.isFinite(importe) && importe.toFixed(2) === esperado ? importe : undefined
}

/* ---------- Escrituras del encargado ---------- */

// Errores de red o del servidor (5xx) se relanzan; los 4xx se devuelven para mostrarlos en el formulario.
function esErrorDeCliente(error) {
  return error instanceof ErrorApi && error.status >= 400 && error.status < 500
}

function cuerpoProducto(datos) {
  return {
    nombre: datos.nombre.trim(),
    marca: datos.marca.trim(),
    modelo: datos.modelo.trim(),
    categoria: datos.categoria,
    descripcion: (datos.descripcion || '').trim(),
    accesorios: datos.accesorios || [],
    fotos: datos.fotos || []
  }
}

function erroresProducto(error) {
  if (error.status === 409) return { modelo: MENSAJE_EQUIPO_DUPLICADO }
  return { ...(error.errores || {}), general: error.message }
}

// POST /productos. datos: { nombre, categoria, marca, modelo, descripcion, accesorios, fotos (URLs) }
export async function agregarProducto(datos) {
  try {
    const creado = await apiPost('/productos', cuerpoProducto(datos))
    await recargar()
    return { ok: true, producto: obtenerProducto(creado.id) || productoDesdeApi(creado, []), persistido: true }
  } catch (error) {
    if (esErrorDeCliente(error)) return { ok: false, persistido: false, errores: erroresProducto(error) }
    throw error
  }
}

// PUT /productos/:id
export async function actualizarProducto(id, datos) {
  try {
    await apiPut(`/productos/${Number(id)}`, cuerpoProducto(datos))
    await recargar()
    return { ok: true, producto: obtenerProducto(id) }
  } catch (error) {
    if (esErrorDeCliente(error)) return { ok: false, errores: erroresProducto(error) }
    throw error
  }
}

// DELETE /productos/:id (baja lógica; el API impide eliminar con préstamos o solicitudes vigentes).
export async function eliminarProducto(id) {
  try {
    await apiDelete(`/productos/${Number(id)}`)
    await recargar()
    return { ok: true }
  } catch (error) {
    if (esErrorDeCliente(error)) return { ok: false, motivo: error.message }
    throw error
  }
}

// PUT /productos/:id/condiciones. condiciones: { dias (null = sin límite), penalizacion, requiereAutorizacion, admiteRenovacion }
export async function guardarCondicionesProducto(id, condiciones) {
  const dias = normalizarDiasPrestamo(condiciones?.dias)
  const penalizacion = normalizarPenalidadPrestamo(condiciones?.penalizacion)
  if (dias === undefined || penalizacion === undefined ||
      typeof condiciones.requiereAutorizacion !== 'boolean' || typeof condiciones.admiteRenovacion !== 'boolean') {
    return { ok: false, mensaje: 'Revisa los datos de las condiciones antes de guardar.' }
  }
  try {
    const guardadas = await apiPut(`/productos/${Number(id)}/condiciones`, {
      duracionMax: dias,
      penalizacion,
      requiereAutorizacion: condiciones.requiereAutorizacion,
      admiteRenovacion: condiciones.admiteRenovacion
    })
    await recargar()
    return {
      ok: true,
      condiciones: {
        dias: guardadas.duracionMax,
        penalizacion: Number(guardadas.penalizacion),
        requiereAutorizacion: guardadas.requiereAutorizacion,
        admiteRenovacion: guardadas.admiteRenovacion
      }
    }
  } catch (error) {
    if (esErrorDeCliente(error)) return { ok: false, mensaje: error.status === 404 ? 'El equipo ya no está en el inventario.' : error.message }
    throw error
  }
}

const normalizarCodigo = (codigo) => String(codigo ?? '').replace(/\s+/g, '').toUpperCase()

// POST /productos/:id/unidades. Resultado: { ok } | { ok:false, motivo: 'datos-invalidos' | 'codigo-duplicado' | 'equipo-inexistente', mensaje }
export async function registrarUnidadProducto(id, unidad) {
  const codigo = normalizarCodigo(unidad?.codigo)
  const ubicacion = String(unidad?.ubicacion ?? '').trim()
  const observaciones = String(unidad?.observaciones ?? '').trim()
  if (!/^INV-[A-Z]{3}-\d{4}$/.test(codigo) || !ubicacion) return { ok: false, motivo: 'datos-invalidos' }

  try {
    await apiPost(`/productos/${Number(id)}/unidades`, { codigo, ubicacion, observaciones })
    await recargarProductoOCatalogo(id)
    return { ok: true }
  } catch (error) {
    if (!esErrorDeCliente(error)) throw error
    if (error.status === 409) return { ok: false, motivo: 'codigo-duplicado', mensaje: error.message }
    if (error.status === 404) return { ok: false, motivo: 'equipo-inexistente', mensaje: error.message }
    return { ok: false, motivo: 'datos-invalidos', mensaje: error.message }
  }
}

async function recargarProductoOCatalogo(id) {
  await recargar()
  if (!obtenerProducto(id)?.unidadesCargadas) await cargarProducto(id).catch(() => {})
}

// PUT /equipos/:id/estado. estadoApi: 'disponible' | 'mantenimiento' | 'de_baja' ('prestado' solo lo asigna el flujo de préstamos).
export async function cambiarEstadoUnidadApi(unidadId, productoId, estadoApi, motivo) {
  try {
    await apiPut(`/equipos/${Number(unidadId)}/estado`, { estado: estadoApi, motivo })
    await recargarProductoOCatalogo(productoId)
    return { ok: true }
  } catch (error) {
    if (esErrorDeCliente(error)) return { ok: false, mensaje: error.message, campo: error.errores?.motivo ? 'motivo' : undefined }
    throw error
  }
}

// Compatibilidad: el cambio a "Prestada" lo hace el API al entregar un préstamo (HU-4), no la vista.
export async function cambiarEstadoUnidad(codigoUnidad, estado, motivo) {
  if (estado === 'Prestada') return { ok: false, motivo: 'gestionado-por-prestamos' }
  const encontrada = buscarUnidad(codigoUnidad)
  if (!encontrada) return { ok: false, motivo: 'unidad-inexistente' }
  const estados = { Disponible: 'disponible', Mantenimiento: 'mantenimiento', 'De baja': 'de_baja' }
  if (!estados[estado]) return { ok: false, motivo: 'estado-invalido' }
  return cambiarEstadoUnidadApi(encontrada.unidad.id, encontrada.producto.id, estados[estado], motivo || 'Cambio de estado')
}
