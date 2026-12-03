/* eslint-disable react-refresh/only-export-components */
// Entidad Usuario: sesión, cuentas de estudiantes y encargados.
// Recursos REST previstos: /auth (sesión) y /usuarios (cuentas).
// Solo importa servicios de la entidad Usuario.
import { createContext, useState } from 'react'
import * as cuentas from '../services/cuentas'
import * as encargados from '../services/Encargadosstorage'
import { useActualizacion } from '../../../shared/hooks/useActualizacion'

export const UsuarioContext = createContext(null)

export function UsuarioProvider({ children }) {
  useActualizacion()
  // Usuario con sesión iniciada (antes AuthContext).
  const [usuario, setUsuario] = useState(cuentas.obtenerSesion)

  function iniciarSesion(correo, contrasena) { //  POST /auth/login
    const resultado = cuentas.iniciarSesion(correo, contrasena)
    if (resultado.ok) setUsuario(cuentas.obtenerSesion())
    return resultado
  }

  function cerrarSesion() { //                       POST /auth/logout
    cuentas.cerrarSesion()
    setUsuario(null)
  }

  const valor = {
    // Sesión  → /auth
    usuario,
    iniciarSesion,
    cerrarSesion,
    obtenerSesion: cuentas.obtenerSesion, //          GET /auth/sesion
    almacenDeSesion: cuentas.almacenDeSesion,

    // Cuentas de estudiantes  → /usuarios
    obtenerCuentas: cuentas.obtenerCuentas, //        GET   /usuarios
    obtenerCuenta: cuentas.obtenerCuenta, //          GET   /usuarios/:correo
    existeCuenta: cuentas.existeCuenta,
    existeCorreo: cuentas.existeCorreo,
    registrarCuenta: cuentas.registrarCuenta, //      POST  /usuarios
    actualizarPerfil: cuentas.actualizarPerfil, //    PATCH /usuarios/:correo
    cambiarContrasena: cuentas.cambiarContrasena, //  PATCH /usuarios/:correo/contrasena
    restablecerContrasena: cuentas.actualizarContrasena, // POST /auth/recuperar
    asignarDeuda: cuentas.asignarDeuda, //            PATCH /usuarios/:correo/deuda
    bloquearCuenta: cuentas.bloquearCuenta, //        POST  /usuarios/:correo/bloqueo
    desbloquearCuenta: cuentas.desbloquearCuenta, //  DELETE /usuarios/:correo/bloqueo

    // Encargados  → /usuarios?rol=encargado
    obtenerEncargado: encargados.obtenerEncargado,
    obtenerEncargadoActual: encargados.obtenerEncargadoActual,
    datosPerfil: encargados.datosPerfil,
    correoYaRegistrado: encargados.correoYaRegistrado,
    registrarEncargado: encargados.registrarEncargado, //   POST  /usuarios (rol encargado)
    actualizarEncargado: encargados.actualizarEncargado //  PATCH /usuarios/:correo
  }

  return <UsuarioContext.Provider value={valor}>{children}</UsuarioContext.Provider>
}
