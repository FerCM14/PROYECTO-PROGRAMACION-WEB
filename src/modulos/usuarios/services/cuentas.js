import { guardarDato, eliminarDato } from '../../../shared/utils/almacenamiento'
// TODO(API): cruce con otra entidad: bloquear exige que no haya préstamos entregados; lo validará el servidor (PATCH /usuarios/:correo/bloqueo).
import { obtenerPrestamos } from '../../prestamos/services/Identificacion'
import {obtenerEncargados, obtenerEncargado, cambiarContrasenaEncargado, restablecerContrasenaEncargado,} from './Encargadosstorage'
// TODO(API): cruce con otra entidad: bloquear cancela las reservas vigentes; lo hará el servidor (PATCH /usuarios/:correo/bloqueo).
import { obtenerTodasLasReservas, cancelarReserva } from '../../reservas/services/Reservas'
// Las cuentas se guardan en localStorage (el navegador no puede reescribir un .js).
// Solo las cuentas creadas desde Register pueden iniciar sesión.

const CLAVE_CUENTAS = 'cuentasRegistradas'
const CLAVE_SESION = 'sesionActual'
const CAMPOS_PERFIL = ['nombres', 'apellidos', 'carrera', 'ciclo', 'celular']

function normalizar(correo) {
  return correo.trim().toLowerCase()
}

function guardarCuentas(cuentas) {
  guardarDato(CLAVE_CUENTAS, JSON.stringify(cuentas))
}

export function obtenerCuentas() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_CUENTAS)) || []
  } catch {
    return []
  }
}

export function obtenerCuenta(correo) {
  const buscado = normalizar(correo)
  return obtenerCuentas().find((cuenta) => cuenta.correo === buscado) || null
}

export function existeCuenta(correo) {
  return obtenerCuenta(correo) !== null
}

// Busca el correo entre estudiantes y encargados (para recuperar contraseña)
export function existeCorreo(correo) {
  return existeCuenta(correo) || obtenerEncargado(correo) !== null
}

export function registrarCuenta(datos) {
  const correo = normalizar(datos.correo)

  if (existeCuenta(correo)) {
    return { ok: false, motivo: 'duplicado' }
  }

  const cuentas = obtenerCuentas()

  cuentas.push({
    nombres: datos.nombres.trim(),
    apellidos: datos.apellidos.trim(),
    carrera: datos.carrera,
    ciclo: datos.ciclo,
    celular: '',
    correo,
    contrasena: datos.contrasena,
    rol: 'estudiante',
    deuda: null,
    bloqueada: false
  })

  guardarCuentas(cuentas)
  return { ok: true }
}

// Para pruebas / panel de tesorería: asigna o quita una deuda
// deuda = { monto: 45, prestamo: 'PRE-2026-0291' } o null para quitarla
export function asignarDeuda(correo, deuda) {
  const buscado = normalizar(correo)
  const cuentas = obtenerCuentas()
  const indice = cuentas.findIndex((cuenta) => cuenta.correo === buscado)

  if (indice === -1) {
    return { ok: false }
  }

  cuentas[indice] = { ...cuentas[indice], deuda }
  guardarCuentas(cuentas)
  return { ok: true }
}

// Panel del encargado: bloquea la cuenta (no podrá iniciar sesión)
export function bloquearCuenta(correo, motivo = 'Bloqueo desde el historial', detalle = '') {
  if (obtenerPrestamos().some((p) => p.correo === normalizar(correo) && p.estado === 'Entregado')) {
    return { ok: false, motivo: 'prestamo-pendiente' }
  }
  if (!motivo.trim()) return { ok: false, motivo: 'motivo-requerido' }
  const buscado = normalizar(correo)
  const cuentas = obtenerCuentas()
  const indice = cuentas.findIndex((cuenta) => cuenta.correo === buscado)

  if (indice === -1) {
    return { ok: false }
  }

  const evento = { fecha: new Date().toISOString(), accion: 'Cuenta bloqueada', motivo, detalle }
  cuentas[indice] = { ...cuentas[indice], bloqueada: true, historial: [...(cuentas[indice].historial || []), evento], notificaciones: [...(cuentas[indice].notificaciones || []), evento] }
  obtenerTodasLasReservas().filter((r) => r.correo === buscado && r.hasta >= new Date().toISOString().slice(0, 10)).forEach((r) => cancelarReserva(r.id))
  guardarCuentas(cuentas)
  return { ok: true }
}

export function desbloquearCuenta(correo) {
  const buscado = normalizar(correo)
  const cuentas = obtenerCuentas()
  const indice = cuentas.findIndex((cuenta) => cuenta.correo === buscado)

  if (indice === -1) {
    return { ok: false }
  }

  cuentas[indice] = { ...cuentas[indice], bloqueada: false, deuda: null }
  guardarCuentas(cuentas)
  return { ok: true }
}

// Recuperar contraseña (no pide la actual). Funciona para estudiantes y encargados.
export function actualizarContrasena(correo, nuevaContrasena) {
  const buscado = normalizar(correo)
  const cuentas = obtenerCuentas()
  const indice = cuentas.findIndex((cuenta) => cuenta.correo === buscado)

  if (indice === -1) {
    return restablecerContrasenaEncargado(correo, nuevaContrasena)
  }

  cuentas[indice] = { ...cuentas[indice], contrasena: nuevaContrasena }
  guardarCuentas(cuentas)
  return { ok: true }
}

// Mi cuenta: cambiar contraseña verificando la actual. Funciona para estudiantes y encargados.
export function cambiarContrasena(correo, actual, nueva) {
  const buscado = normalizar(correo)
  const cuentas = obtenerCuentas()
  const indice = cuentas.findIndex((cuenta) => cuenta.correo === buscado)

  if (indice === -1) {
    return cambiarContrasenaEncargado(correo, actual, nueva)
  }

  if (cuentas[indice].contrasena !== actual) {
    return { ok: false, motivo: 'actual-incorrecta' }
  }

  cuentas[indice] = { ...cuentas[indice], contrasena: nueva }
  guardarCuentas(cuentas)
  return { ok: true }
}

// Mi cuenta: guardar datos personales y refrescar la sesión (para el header)
export function actualizarPerfil(correo, cambios) {
  const buscado = normalizar(correo)
  const cuentas = obtenerCuentas()
  const indice = cuentas.findIndex((cuenta) => cuenta.correo === buscado)

  if (indice === -1) {
    return { ok: false }
  }

  const permitidos = {}
  CAMPOS_PERFIL.forEach((campo) => {
    if (campo in cambios) {
      const valor = cambios[campo]
      permitidos[campo] = typeof valor === 'string' ? valor.trim() : valor
    }
  })

  cuentas[indice] = { ...cuentas[indice], ...permitidos }
  guardarCuentas(cuentas)

  const sesion = obtenerSesion()
  if (sesion && sesion.correo === buscado) {
    guardarDato(
      CLAVE_SESION,
      JSON.stringify({
        ...sesion,
        nombres: cuentas[indice].nombres,
        apellidos: cuentas[indice].apellidos
      })
    )
  }

  return { ok: true, cuenta: cuentas[indice] }
}

// Devuelve { ok: false } si las credenciales fallan,
// { ok: false, motivo: 'pendiente' } si el encargado aún no fue aprobado,
// o { ok: false, motivo: 'bloqueada' } si la cuenta fue bloqueada por el encargado.
export function iniciarSesion(correo, contrasena) {
  const buscado = normalizar(correo)

  const cuenta = [...obtenerCuentas(), ...obtenerEncargados().map((e) => ({ ...e, rol: 'encargado' }))].find(
    (c) => c.correo === buscado && c.contrasena === contrasena
  )

  if (!cuenta) {
    return { ok: false }
  }

  if (cuenta.rol === 'encargado' && cuenta.estado !== 'Aprobado') {
    return { ok: false, motivo: 'pendiente' }
  }

  if (cuenta.bloqueada) {
    const bloqueo = [...(cuenta.historial || [])].reverse().find((e) => e.accion === 'Cuenta bloqueada')
    return { ok: false, motivo: 'bloqueada', razon: bloqueo?.motivo || cuenta.motivoBloqueo || 'Bloqueo registrado por el encargado.', detalle: bloqueo?.detalle || '' }
  }

  guardarDato('rol', cuenta.rol)
  guardarDato(
    CLAVE_SESION,
    JSON.stringify({
      correo: cuenta.correo,
      rol: cuenta.rol, almacen: cuenta.almacen || '',
      nombres: cuenta.nombres,
      apellidos: cuenta.apellidos,
      deuda: cuenta.deuda || null
    })
  )

  return { ok: true, cuenta }
}

export function obtenerSesion() {
  try {
    const sesion = JSON.parse(localStorage.getItem(CLAVE_SESION))
    if (sesion && obtenerCuenta(sesion.correo)?.bloqueada) return null
    return sesion
  } catch {
    return null
  }
}

// Almacén asignado al encargado con sesión (HU-1). Se lee de su registro para que
// refleje los cambios hechos en "Mi cuenta"; sin dato, se usa el almacén principal.
export function almacenDeSesion() {
  const sesion = obtenerSesion()
  if (sesion?.rol !== 'encargado') return 'Almacén H-102'
  return obtenerEncargado(sesion.correo)?.almacen || sesion.almacen || 'Almacén H-102'
}

export function cerrarSesion() {
  eliminarDato('rol')
  eliminarDato(CLAVE_SESION)
}

// Cuentas de prueba para el profesor (ver CUENTAS-DE-PRUEBA.md)
const CUENTAS_DEMO = [
  {
    nombres: 'Estudiante', apellidos: 'Demo', carrera: 'Ingeniería de Sistemas', ciclo: '5',
    celular: '', correo: 'estudiante@aloe.ulima.edu.pe', contrasena: 'Prueba123',
    rol: 'estudiante', deuda: null, bloqueada: false,
  },
]

export function sembrarCuentasDemo() {
  const actuales = obtenerCuentas()
  const faltan = CUENTAS_DEMO.filter((d) => !actuales.some((c) => c.correo === d.correo))
  if (faltan.length) guardarCuentas([...actuales, ...faltan])
}