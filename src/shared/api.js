// Cliente HTTP del API REST (PROYECTO-PROGRAMACION-WEB-API).
// VITE_API_URL: URL base del backend (local: http://localhost:3000; producción: la URL de Render).
// En el navegador solo se guarda el token de sesión (no datos de negocio).

const entorno = import.meta.env ?? {}
const URL_BASE = String(entorno.VITE_API_URL || (entorno.DEV ? 'http://localhost:3000' : '')).replace(/\/+$/, '')
if (!URL_BASE && typeof window !== 'undefined') console.error('Falta VITE_API_URL: configura la URL del API en Vercel (Settings → Environment Variables).')

const CLAVE_TOKEN = 'token'

export class ErrorApi extends Error {
  constructor(status, mensaje, errores = {}, datos = null) {
    super(mensaje)
    this.name = 'ErrorApi'
    this.status = status // 0 = sin conexión
    this.errores = errores // { campo: mensaje } que devuelve el API en los 400
    this.datos = datos
  }
}

export function leerToken() {
  try { return localStorage.getItem(CLAVE_TOKEN) } catch { return null }
}
export function guardarToken(token) {
  localStorage.setItem(CLAVE_TOKEN, token)
}
export function borrarToken() {
  try { localStorage.removeItem(CLAVE_TOKEN) } catch { /* sin almacenamiento */ }
}

const MENSAJES = {
  0: 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
  401: 'Tu sesión venció. Vuelve a iniciar sesión.',
  403: 'No tienes permiso para esta acción.',
  404: 'No se encontró lo que buscabas.',
  500: 'El servidor tuvo un problema. Inténtalo de nuevo en unos minutos.',
}

function armarUrl(ruta, consulta) {
  const url = `${URL_BASE}${ruta.startsWith('/') ? ruta : `/${ruta}`}`
  if (!consulta) return url
  const params = new URLSearchParams()
  for (const [clave, valor] of Object.entries(consulta)) {
    if (valor === undefined || valor === null || valor === '') continue
    params.append(clave, String(valor))
  }
  const texto = params.toString()
  return texto ? `${url}?${texto}` : url
}

/**
 * Llama al API y devuelve el JSON de la respuesta.
 * Lanza ErrorApi con status, mensaje del servidor y errores por campo.
 * Un 401 con sesión iniciada borra el token y avisa con el evento 'sesion-expirada'.
 */
export async function api(ruta, { metodo = 'GET', cuerpo, consulta, signal } = {}) {
  const token = leerToken()
  const cabeceras = { Accept: 'application/json' }
  if (cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json'
  if (token) cabeceras.Authorization = `Bearer ${token}`

  let respuesta
  try {
    respuesta = await fetch(armarUrl(ruta, consulta), {
      method: metodo,
      headers: cabeceras,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new ErrorApi(0, MENSAJES[0])
  }

  const texto = await respuesta.text()
  let datos
  try { datos = texto ? JSON.parse(texto) : null } catch { datos = null }

  if (!respuesta.ok) {
    if (respuesta.status === 401 && token) {
      borrarToken()
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('sesion-expirada'))
    }
    const mensaje = datos?.message || MENSAJES[respuesta.status] || MENSAJES[respuesta.status >= 500 ? 500 : 0]
    throw new ErrorApi(respuesta.status, mensaje, datos?.errores || {}, datos)
  }
  return datos
}

export const apiGet = (ruta, consulta, opciones) => api(ruta, { ...opciones, consulta })
export const apiPost = (ruta, cuerpo, opciones) => api(ruta, { ...opciones, metodo: 'POST', cuerpo })
export const apiPut = (ruta, cuerpo, opciones) => api(ruta, { ...opciones, metodo: 'PUT', cuerpo })
export const apiDelete = (ruta, cuerpo, opciones) => api(ruta, { ...opciones, metodo: 'DELETE', cuerpo })
