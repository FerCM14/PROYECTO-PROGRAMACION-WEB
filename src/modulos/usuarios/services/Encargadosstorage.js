// HU-1 · Encargados contra el API REST.
// (Se conserva el nombre del archivo para no confundir al equipo; ya no usa localStorage.)
// Registro: POST /auth/registro (rol encargado, queda "pendiente").
// Aprobación: PUT /usuarios/:id/aprobar (otro encargado activo).
import { apiPost, apiPut } from '../../../shared/api'
import { obtenerCuentas, obtenerSesion, actualizarPerfil, cambiarContrasena, cargarCuentas } from './cuentas'

const normalizar = (correo) => String(correo || '').trim().toLowerCase()

export function obtenerEncargados() {
  return obtenerCuentas().filter((c) => c.rol === 'encargado')
}

export function obtenerEncargadosPendientes() {
  return obtenerEncargados().filter((c) => c.estado === 'pendiente')
}

export function correoYaRegistrado(correo) {
  return obtenerCuentas().some((c) => c.correo === normalizar(correo))
}

export async function registrarEncargado(datos) {
  try {
    await apiPost('/auth/registro', {
      rol: 'encargado',
      nombres: datos.nombres.trim(),
      apellidos: datos.apellidos.trim(),
      correo: normalizar(datos.correo),
      password: datos.contrasena,
      almacen: datos.almacen,
      anexo: datos.anexo.trim(),
    })
    return { ok: true }
  } catch (error) {
    if (error?.status === 409) return { ok: false, motivo: 'duplicado', errores: error.errores }
    if (error?.status === 400) return { ok: false, motivo: 'validacion', errores: error.errores, mensaje: error.message }
    throw error
  }
}

export async function aprobarEncargado(id) {
  try {
    await apiPut(`/usuarios/${id}/aprobar`)
    await cargarCuentas()
    return { ok: true }
  } catch (error) {
    if (error?.status >= 400 && error?.status < 500) return { ok: false, mensaje: error.message }
    throw error
  }
}

export function obtenerEncargado(correo) {
  const buscado = normalizar(correo)
  const sesion = obtenerSesion()
  if (sesion?.rol === 'encargado' && sesion.correo === buscado) return sesion
  return obtenerEncargados().find((e) => e.correo === buscado) || null
}

export const actualizarEncargado = (correo, cambios) => actualizarPerfil(correo, cambios)
export const cambiarContrasenaEncargado = (correo, actual, nueva) => cambiarContrasena(correo, actual, nueva)

/* ---------- Encargado con sesión (encabezado y pie del panel) ---------- */

export function obtenerEncargadoActual(correo) {
  if (correo) return obtenerEncargado(correo)
  const sesion = obtenerSesion()
  return sesion?.rol === 'encargado' ? sesion : null
}

const primeraPalabra = (texto = '') => String(texto).trim().split(/\s+/)[0] || ''
const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1)

// "Elena Sofía" + "Rivas Talledo" -> { nombreCorto: "Elena Rivas", iniciales: "ER", ... }
export function datosPerfil(encargado) {
  if (!encargado) return null

  const nombre = capitalizar(primeraPalabra(encargado.nombres))
  const apellido = capitalizar(primeraPalabra(encargado.apellidos))
  const almacen = encargado.almacen || ''
  const codigos = almacen.match(/[A-Z]-\d{3}/g)

  return {
    nombreCorto: `${nombre} ${apellido}`.trim(),
    iniciales: `${nombre.charAt(0)}${apellido.charAt(0)}`.toUpperCase(),
    almacen,
    codigoAlmacen: codigos ? codigos[codigos.length - 1] : almacen,
  }
}
