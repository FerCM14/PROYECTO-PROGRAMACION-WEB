// HU-1 · Cuentas y sesión contra el API REST (/auth y /usuarios).
// En el navegador solo quedan el token y los datos de la propia cuenta (sesión). Las cuentas
// de otros usuarios (lista del encargado) se leen con GET /usuarios y se guardan en memoria.
import { apiGet, apiPost, apiPut, guardarToken, borrarToken, leerToken, ErrorApi } from '../../../shared/api'
import { guardarDato, eliminarDato } from '../../../shared/utils/almacenamiento'

const CLAVE_SESION = 'sesionActual'
const avisar = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event('datos-actualizados')) }
const normalizar = (correo) => String(correo || '').trim().toLowerCase()

// Usuario del API → forma que usan las vistas (nombres/apellidos/deuda/bloqueada).
export function cuentaDesdeApi(u) {
  if (!u) return null
  const deuda = Number(u.deudaPendiente || 0)
  return {
    id: u.id,
    nombres: u.nombre || '',
    apellidos: u.apellidos || '',
    correo: u.correo,
    rol: u.rol,
    estado: u.estado, // 'activo' | 'pendiente'
    carrera: u.carrera || '',
    ciclo: u.ciclo ?? '',
    celular: u.celular || '',
    almacen: u.almacen || '',
    anexo: u.anexo || '',
    deuda: deuda > 0 ? { monto: deuda, prestamo: '' } : null,
    bloqueada: false,
  }
}

/* ---------- Sesión ---------- */

export function obtenerSesion() {
  if (!leerToken()) return null
  try {
    return JSON.parse(localStorage.getItem(CLAVE_SESION)) || null
  } catch {
    return null
  }
}

function guardarSesion(usuarioApi) {
  const sesion = cuentaDesdeApi(usuarioApi)
  guardarDato(CLAVE_SESION, JSON.stringify(sesion))
  return sesion
}

export function cerrarSesion() {
  borrarToken()
  cuentasEnMemoria = []
  eliminarDato(CLAVE_SESION)
}

// Resultado: { ok: true, cuenta } | { ok: false } (credenciales) | { ok: false, motivo: 'pendiente' }.
// Los errores de red se lanzan (ErrorApi con status 0) para que la vista muestre su aviso.
export async function iniciarSesion(correo, contrasena) {
  try {
    const { token, usuario } = await apiPost('/auth/login', { correo: normalizar(correo), password: contrasena })
    guardarToken(token)
    const cuenta = guardarSesion(usuario)
    if (cuenta.rol === 'encargado') cargarCuentas().catch(() => {})
    return { ok: true, cuenta }
  } catch (error) {
    if (error instanceof ErrorApi && error.status === 401) return { ok: false }
    if (error instanceof ErrorApi && error.status === 403) return { ok: false, motivo: 'pendiente' }
    throw error
  }
}

// Revalida el token guardado y trae el perfil actualizado (al abrir la app).
export async function refrescarSesion() {
  if (!leerToken()) return null
  try {
    const sesion = guardarSesion(await apiGet('/auth/perfil'))
    if (sesion.rol === 'encargado') await cargarCuentas().catch(() => {})
    return sesion
  } catch (error) {
    if (error instanceof ErrorApi && (error.status === 401 || error.status === 404)) cerrarSesion()
    return obtenerSesion()
  }
}

// Almacén asignado al encargado con sesión; sin dato, el almacén principal.
export function almacenDeSesion() {
  const sesion = obtenerSesion()
  return (sesion?.rol === 'encargado' && sesion.almacen) || 'Almacén H-102'
}

/* ---------- Cuentas (lista del encargado, en memoria) ---------- */

let cuentasEnMemoria = []

// GET /usuarios (solo encargado). Devuelve la lista con la forma de las vistas.
export async function cargarCuentas() {
  const lista = await apiGet('/usuarios')
  cuentasEnMemoria = (Array.isArray(lista) ? lista : []).map(cuentaDesdeApi)
  avisar()
  return cuentasEnMemoria
}

export function obtenerCuentas() {
  const sesion = obtenerSesion()
  if (sesion && !cuentasEnMemoria.some((c) => c.correo === sesion.correo)) return [...cuentasEnMemoria, sesion]
  return [...cuentasEnMemoria]
}

export function obtenerCuenta(correo) {
  const buscado = normalizar(correo)
  if (!buscado) return null
  const sesion = obtenerSesion()
  if (sesion?.correo === buscado) return sesion
  return cuentasEnMemoria.find((c) => c.correo === buscado) || null
}

export function existeCuenta(correo) {
  return obtenerCuenta(correo) !== null
}
export const existeCorreo = existeCuenta

/* ---------- Registro, perfil y contraseña ---------- */

// Convierte un ErrorApi de validación en { ok:false, motivo, errores, mensaje } para las vistas.
function resultadoDeError(error) {
  if (!(error instanceof ErrorApi) || error.status === 0 || error.status >= 500) throw error
  if (error.status === 409) return { ok: false, motivo: 'duplicado', errores: error.errores, mensaje: error.message }
  return { ok: false, motivo: 'validacion', errores: error.errores, mensaje: error.message }
}

// Errores por campo del API → nombres de campo de los formularios del front.
const CAMPOS_FORMULARIO = { password: 'contrasena', confirmar: 'confirmarContrasena' }
export function erroresParaFormulario(errores = {}, nombres = {}) {
  const mapa = { ...CAMPOS_FORMULARIO, ...nombres }
  return Object.fromEntries(Object.entries(errores || {}).map(([campo, mensaje]) => [mapa[campo] || campo, mensaje]))
}

// Estudiante: POST /auth/registro (queda activo).
export async function registrarCuenta(datos) {
  try {
    await apiPost('/auth/registro', {
      rol: 'estudiante',
      nombres: datos.nombres.trim(),
      apellidos: datos.apellidos.trim(),
      correo: normalizar(datos.correo),
      password: datos.contrasena,
      carrera: datos.carrera,
      ciclo: Number(datos.ciclo),
    })
    return { ok: true }
  } catch (error) {
    return resultadoDeError(error)
  }
}

// PUT /auth/perfil con los campos editables del rol; actualiza la sesión guardada.
export async function actualizarPerfil(_correo, cambios) {
  const sesion = obtenerSesion()
  const campos = sesion?.rol === 'encargado' ? ['nombres', 'apellidos', 'almacen', 'anexo'] : ['nombres', 'apellidos', 'carrera', 'ciclo', 'celular']
  const cuerpo = {}
  for (const campo of campos) {
    if (!(campo in cambios)) continue
    const valor = cambios[campo]
    cuerpo[campo] = campo === 'ciclo' ? Number(valor) : typeof valor === 'string' ? valor.trim() : valor
  }
  try {
    const cuenta = guardarSesion(await apiPut('/auth/perfil', cuerpo))
    return { ok: true, cuenta }
  } catch (error) {
    return resultadoDeError(error)
  }
}

// PUT /auth/password. motivo 'actual-incorrecta' cuando el API marca errores.actual.
export async function cambiarContrasena(_correo, actual, nueva) {
  try {
    await apiPut('/auth/password', { actual, nueva, confirmar: nueva })
    return { ok: true }
  } catch (error) {
    const resultado = resultadoDeError(error)
    if (resultado.errores?.actual) return { ...resultado, motivo: 'actual-incorrecta' }
    return resultado
  }
}

/* ---------- Recuperación de contraseña (código temporal) ---------- */

// Paso 1: el API responde igual exista o no la cuenta. codigoDesarrollo solo llega en desarrollo.
export async function solicitarRecuperacion(correo) {
  const respuesta = await apiPost('/auth/recuperar', { correo: normalizar(correo) })
  return { ok: true, mensaje: respuesta?.message, codigoDesarrollo: respuesta?.codigoDesarrollo || '' }
}

// Paso 2: código de 6 dígitos + nueva contraseña.
export async function confirmarRecuperacion(correo, codigo, nueva) {
  try {
    await apiPost('/auth/recuperar/confirmar', { correo: normalizar(correo), codigo: String(codigo).trim(), nueva, confirmar: nueva })
    return { ok: true }
  } catch (error) {
    return resultadoDeError(error)
  }
}

/* ---------- Fuera del alcance HU-1 a HU-4 ---------- */
// Deudas y bloqueo de cuentas (HU-5+) no existen en el API: no modifican nada.
const noDisponible = () => ({ ok: false, motivo: 'no-disponible' })
export const asignarDeuda = noDisponible
export const bloquearCuenta = noDisponible
export const desbloquearCuenta = noDisponible
