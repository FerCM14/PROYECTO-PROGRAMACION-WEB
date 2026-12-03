import { guardarDato } from '../../../shared/utils/almacenamiento'
// encargadosStorage.js
// Almacén de encargados registrados.
// Un navegador no puede escribir directamente en un archivo .js, así que los datos
// viven en el array `encargados` (memoria) y se respaldan en localStorage para que
// sobrevivan a recargas de página.

const STORAGE_KEY = 'almacen_equipos_encargados'

// Array principal donde se guardan los registros
export const encargados = cargarDesdeStorage()

function cargarDesdeStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function persistir() {
  try {
    guardarDato(STORAGE_KEY, JSON.stringify(encargados))
  } catch (error) {
    console.error('No se pudo guardar en localStorage:', error)
  }
}

export function correoYaRegistrado(correo) {
  return encargados.some(
    (e) => e.correo.toLowerCase() === correo.trim().toLowerCase()
  )
}

/**
 * Guarda un nuevo encargado con estado "Pendiente de aprobación".
 * @param {{nombres:string, apellidos:string, correo:string, contrasena:string, almacen:string, anexo:string}} datos
 * @returns {object} el registro guardado
 */
export function registrarEncargado(datos) {
  const nuevo = {
    id: Date.now(),
    nombres: datos.nombres.trim(),
    apellidos: datos.apellidos.trim(),
    correo: datos.correo.trim().toLowerCase(),
    contrasena: datos.contrasena, // Solo para prototipo: en producción se guarda hasheada en el servidor
    almacen: datos.almacen,
    anexo: datos.anexo.trim(),
    estado: 'Pendiente de aprobación',
    fechaRegistro: new Date().toISOString(),
  }

  encargados.push(nuevo)
  persistir()
  return nuevo
}

export function obtenerEncargados() {
  return [...encargados]
}

const ENCARGADOS_DEMO = [
  { id: 1, nombres: 'Elena', apellidos: 'Rivas', correo: 'encargado@ulima.edu.pe', contrasena: 'Prueba123',
    almacen: 'Almacén H-102', anexo: '1234', estado: 'Aprobado', fechaRegistro: '2026-01-01T00:00:00.000Z' },
  { id: 2, nombres: 'Pedro', apellidos: 'Pendiente', correo: 'pendiente@ulima.edu.pe', contrasena: 'Prueba123',
    almacen: 'Almacén N-005', anexo: '5678', estado: 'Pendiente de aprobación', fechaRegistro: '2026-01-01T00:00:00.000Z' },
]

export function sembrarEncargadosDemo() {
  const faltan = ENCARGADOS_DEMO.filter((d) => !correoYaRegistrado(d.correo))
  if (!faltan.length) return
  encargados.push(...faltan)
  persistir()
}

export function obtenerEncargado(correo) {
  const buscado = correo.trim().toLowerCase()
  return encargados.find((e) => e.correo === buscado) || null
}

export function actualizarEncargado(correo, cambios) {
  const e = obtenerEncargado(correo)
  if (!e) return { ok: false }
  ;['nombres', 'apellidos', 'almacen', 'anexo'].forEach((campo) => {
    if (campo in cambios) e[campo] = String(cambios[campo]).trim()
  })
  persistir()

  const sesion = JSON.parse(localStorage.getItem('sesionActual') || 'null')
  if (sesion?.correo === e.correo) {
    guardarDato('sesionActual', JSON.stringify({
      ...sesion, nombres: e.nombres, apellidos: e.apellidos, almacen: e.almacen,
    }))
  }
  return { ok: true, cuenta: e }
}

export function cambiarContrasenaEncargado(correo, actual, nueva) {
  const e = obtenerEncargado(correo)
  if (!e) return { ok: false, motivo: 'no-existe' }
  if (e.contrasena !== actual) return { ok: false, motivo: 'actual-incorrecta' }
  e.contrasena = nueva
  persistir()
  return { ok: true }
}

export function restablecerContrasenaEncargado(correo, nueva) {
  const e = obtenerEncargado(correo)
  if (!e) return { ok: false }
  e.contrasena = nueva
  persistir()
  return { ok: true }
}

/* ---------- Encargado con sesión (encabezado y pie del panel) ---------- */

// Si se pasa el correo se busca esa cuenta; si no, se usa el último encargado registrado.
export function obtenerEncargadoActual(correo) {
  const lista = obtenerEncargados()
  correo = correo || JSON.parse(localStorage.getItem('sesionActual') || 'null')?.correo
  if (correo) {
    return lista.find((e) => e.correo === String(correo).trim().toLowerCase()) || null
  }
  return lista[lista.length - 1] || null
}

const primeraPalabra = (texto = '') => texto.trim().split(/\s+/)[0] || ''
const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1)

// "Elena Sofía" + "Rivas Talledo" -> { nombreCorto: "Elena Rivas", iniciales: "ER", ... }
export function datosPerfil(encargado) {
  if (!encargado) return null

  const nombre = capitalizar(primeraPalabra(encargado.nombres))
  const apellido = capitalizar(primeraPalabra(encargado.apellidos))
  const codigos = encargado.almacen.match(/[A-Z]-\d{3}/g)

  return {
    nombreCorto: `${nombre} ${apellido}`.trim(),
    iniciales: `${nombre.charAt(0)}${apellido.charAt(0)}`.toUpperCase(),
    almacen: encargado.almacen,
    codigoAlmacen: codigos ? codigos[codigos.length - 1] : encargado.almacen,
  }
}
