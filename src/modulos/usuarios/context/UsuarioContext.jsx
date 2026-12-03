/* eslint-disable react-refresh/only-export-components */
// Entidad Usuario: sesión, cuentas de estudiantes y encargados.
// API REST: /auth (sesión, registro, perfil, contraseña, recuperación) y /usuarios (lista y aprobación).
// Solo importa servicios de la entidad Usuario.
import { createContext, useEffect } from 'react'
import * as cuentas from '../services/cuentas'
import * as encargados from '../services/Encargadosstorage'
import { useActualizacion } from '../../../shared/hooks/useActualizacion'

export const UsuarioContext = createContext(null)

export function UsuarioProvider({ children }) {
  useActualizacion()
  // La sesión se guarda al iniciar/refrescar y avisa con 'datos-actualizados'; se lee en cada render.
  const usuario = cuentas.obtenerSesion()

  useEffect(() => {
    // Al abrir la app: valida el token guardado y trae el perfil (y la lista si es encargado).
    cuentas.refrescarSesion()
    // Un 401 del API (token vencido) cierra la sesión en todas las vistas.
    const alExpirar = () => cuentas.cerrarSesion()
    window.addEventListener('sesion-expirada', alExpirar)
    return () => window.removeEventListener('sesion-expirada', alExpirar)
  }, [])

  const valor = {
    // Sesión  → /auth
    usuario,
    iniciarSesion: cuentas.iniciarSesion, //          POST /auth/login (async)
    cerrarSesion: cuentas.cerrarSesion,
    obtenerSesion: cuentas.obtenerSesion,
    refrescarSesion: cuentas.refrescarSesion, //      GET  /auth/perfil
    almacenDeSesion: cuentas.almacenDeSesion,

    // Cuentas  → /usuarios (lista solo para encargados)
    cargarCuentas: cuentas.cargarCuentas, //          GET  /usuarios
    obtenerCuentas: cuentas.obtenerCuentas,
    obtenerCuenta: cuentas.obtenerCuenta,
    existeCuenta: cuentas.existeCuenta,
    existeCorreo: cuentas.existeCorreo,
    registrarCuenta: cuentas.registrarCuenta, //      POST /auth/registro (estudiante)
    actualizarPerfil: cuentas.actualizarPerfil, //    PUT  /auth/perfil
    cambiarContrasena: cuentas.cambiarContrasena, //  PUT  /auth/password
    solicitarRecuperacion: cuentas.solicitarRecuperacion, //   POST /auth/recuperar
    confirmarRecuperacion: cuentas.confirmarRecuperacion, //   POST /auth/recuperar/confirmar
    // Fuera de HU-1 a HU-4 (deudas y bloqueos): responden { ok:false, motivo:'no-disponible' }.
    asignarDeuda: cuentas.asignarDeuda,
    bloquearCuenta: cuentas.bloquearCuenta,
    desbloquearCuenta: cuentas.desbloquearCuenta,

    // Encargados
    obtenerEncargado: encargados.obtenerEncargado,
    obtenerEncargadoActual: encargados.obtenerEncargadoActual,
    obtenerEncargadosPendientes: encargados.obtenerEncargadosPendientes,
    datosPerfil: encargados.datosPerfil,
    correoYaRegistrado: encargados.correoYaRegistrado,
    registrarEncargado: encargados.registrarEncargado, //   POST /auth/registro (rol encargado)
    aprobarEncargado: encargados.aprobarEncargado, //       PUT  /usuarios/:id/aprobar
    actualizarEncargado: encargados.actualizarEncargado, // PUT  /auth/perfil
  }

  return <UsuarioContext.Provider value={valor}>{children}</UsuarioContext.Provider>
}
