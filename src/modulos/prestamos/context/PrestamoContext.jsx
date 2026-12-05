/* eslint-disable react-refresh/only-export-components */
// Entidad Préstamo: todo su ciclo de vida en un solo contexto.
//   solicitud → aprobación/rechazo/reprogramación → entrega → devolución   (API REST: /prestamos)
// Las lecturas son síncronas sobre la caché de préstamos de la sesión (RegistroPrestamos);
// las escrituras son async y refrescan la caché. Solo importa servicios de la entidad Préstamo.
import { createContext, useContext, useEffect } from 'react'
import * as solicitudes from '../services/Solicitudes'
import * as aprobaciones from '../services/Aprobaciones'
import * as prestamos from '../services/Identificacion'
import * as constancias from '../services/Constancias'
import * as deudas from '../services/deudas'
import * as retrasos from '../services/retrasos'
import { useActualizacion } from '../../../shared/hooks/useActualizacion'
import { UsuarioContext } from '../../usuarios/context/UsuarioContext'
import { useCatalogos } from '../../../shared/hooks/useCatalogos'

export const PrestamoContext = createContext(null)

export function PrestamoProvider({ children }) {
  useActualizacion()
  const sesion = useContext(UsuarioContext)?.usuario ?? null
  const rol = sesion?.rol ?? null
  const usuarioId = sesion?.id ?? null
  // Motivos de rechazo: GET /catalogos
  const { motivosRechazo } = useCatalogos()

  // Encargado: bandeja completa; estudiante/profesor: sus préstamos; visitante: nada.
  useEffect(() => {
    prestamos.asegurarPrestamos(rol)
  }, [rol, usuarioId])

  const valor = {
    // Carga  → GET /prestamos/bandeja (encargado) | GET /prestamos (estudiante)
    estadoPrestamos: prestamos.estadoPrestamos,
    recargarPrestamos: () => prestamos.cargarPrestamos({ rol, forzar: true }),

    // Solicitudes del estudiante (HU-3, async)
    solicitar: solicitudes.registrarSolicitud, //                POST   /prestamos
    obtenerMisSolicitudes: solicitudes.obtenerMisSolicitudes, // GET    /prestamos?estado=&page=&limit=
    retirar: solicitudes.retirarSolicitud, //                    DELETE /prestamos/:id/retirar

    // Solicitudes cargadas (síncronas)
    obtenerTodasLasSolicitudes: solicitudes.obtenerTodasLasSolicitudes,
    obtenerSolicitudes: solicitudes.obtenerSolicitudes,
    ultimaSolicitudProducto: solicitudes.ultimaSolicitudProducto,
    contarSolicitudesPendientes: solicitudes.contarSolicitudesPendientes,

    // Bandeja del encargado (HU-4, async)
    obtenerBandeja: aprobaciones.obtenerBandeja, //              GET /prestamos/bandeja
    unidadesLibres: aprobaciones.unidadesLibres, //              GET /prestamos/:id/unidades-disponibles
    aprobar: aprobaciones.aprobarSolicitud, //                   PUT /prestamos/:id/aprobar
    rechazar: aprobaciones.rechazarSolicitud, //                 PUT /prestamos/:id/rechazar
    reprogramar: aprobaciones.reprogramarSolicitud, //           PUT /prestamos/:id/reprogramar
    proponerFechas: aprobaciones.proponerFechas,
    deudaEstudiante: aprobaciones.deudaEstudiante,
    buscarProducto: aprobaciones.buscarProducto,
    MOTIVOS_RECHAZO: motivosRechazo,
    // Lectura de campos y formato de una solicitud
    desdeDe: aprobaciones.desdeDe,
    hastaDe: aprobaciones.hastaDe,
    equipoDe: aprobaciones.equipoDe,
    motivoDe: aprobaciones.motivoDe,
    antiguedad: aprobaciones.antiguedad,
    fmt: aprobaciones.fmt,
    soles: aprobaciones.soles,

    // Préstamos (HU-4)
    obtenerPrestamos: prestamos.obtenerPrestamos,
    obtenerPrestamo: prestamos.obtenerPrestamo,
    obtenerPrestamoDeSolicitud: prestamos.obtenerPrestamoDeSolicitud,
    contarPrestamosDe: prestamos.contarPrestamosDe,
    proximaDevolucionDe: prestamos.proximaDevolucionDe,
    obtenerVigentes: prestamos.obtenerVigentes, //               GET /prestamos/vigentes
    registrarEntrega: prestamos.registrarEntrega, //             PUT /prestamos/:id/entrega
    registrarDevolucion: prestamos.registrarDevolucion, //       PUT /prestamos/:id/devolucion
    // Renovación: fuera de HU-1 a HU-4 (responde que no está disponible)
    limiteRenovacion: prestamos.limiteRenovacion,
    errorRenovacionPrestamo: prestamos.errorRenovacionPrestamo,
    renovar: prestamos.renovarPrestamo,

    // Constancia de entrega  → GET /prestamos/:id/constancia
    obtenerConstancia: constancias.obtenerConstancia,
    datosConstancia: constancias.datosConstancia,
    constanciaDeSolicitud: constancias.constanciaDeSolicitud,

    // Deudas y retrasos: HU-5 (aún locales, fuera de este alcance)
    obtenerDeudas: deudas.obtenerDeudas,
    obtenerDeudasPendientes: deudas.obtenerDeudasPendientes,
    totalDeuda: deudas.totalDeuda,
    registrarDeuda: deudas.registrarDeuda,
    pagarDeuda: deudas.pagarDeuda,
    obtenerRetrasos: retrasos.obtenerRetrasos,
    contarRetrasos: retrasos.contarRetrasos,
    registrarRetraso: retrasos.registrarRetraso
  }

  return <PrestamoContext.Provider value={valor}>{children}</PrestamoContext.Provider>
}
