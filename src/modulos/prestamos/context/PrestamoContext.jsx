/* eslint-disable react-refresh/only-export-components */
// Entidad Préstamo: todo su ciclo de vida en un solo contexto.
//   solicitud → aprobación/rechazo → entrega → renovación → devolución (+ deuda y retraso)
// Recurso REST previsto: /prestamos (las solicitudes son préstamos en estado "Enviada").
// Solo importa servicios de la entidad Préstamo.
import { createContext } from 'react'
import * as solicitudes from '../services/Solicitudes'
import * as aprobaciones from '../services/Aprobaciones'
import * as prestamos from '../services/Identificacion'
import * as constancias from '../services/Constancias'
import * as deudas from '../services/deudas'
import * as retrasos from '../services/retrasos'
import { useActualizacion } from '../../../shared/hooks/useActualizacion'

export const PrestamoContext = createContext(null)

export function PrestamoProvider({ children }) {
  useActualizacion()

  const valor = {
    // Solicitudes  → GET /prestamos?estado=...
    obtenerTodasLasSolicitudes: solicitudes.obtenerTodasLasSolicitudes,
    obtenerSolicitudes: solicitudes.obtenerSolicitudes, //       GET /prestamos?correo=
    ultimaSolicitudProducto: solicitudes.ultimaSolicitudProducto,
    contarSolicitudesPendientes: solicitudes.contarSolicitudesPendientes,
    solicitar: solicitudes.registrarSolicitud, //                POST   /prestamos
    retirar: solicitudes.retirarSolicitud, //                    DELETE /prestamos/:codigo (estudiante)

    // Bandeja del encargado
    aprobar: aprobaciones.aprobarSolicitud, //                   POST /prestamos/:codigo/aprobacion
    rechazar: aprobaciones.rechazarSolicitud, //                 POST /prestamos/:codigo/rechazo
    reprogramar: aprobaciones.reprogramarSolicitud, //           POST /prestamos/:codigo/reprogramacion
    proponerFechas: aprobaciones.proponerFechas,
    unidadesLibres: aprobaciones.unidadesLibres,
    deudaEstudiante: aprobaciones.deudaEstudiante,
    buscarProducto: aprobaciones.buscarProducto,
    MOTIVOS_RECHAZO: aprobaciones.MOTIVOS_RECHAZO,
    // Lectura de campos y formato de una solicitud
    desdeDe: aprobaciones.desdeDe,
    hastaDe: aprobaciones.hastaDe,
    equipoDe: aprobaciones.equipoDe,
    motivoDe: aprobaciones.motivoDe,
    antiguedad: aprobaciones.antiguedad,
    fmt: aprobaciones.fmt,
    soles: aprobaciones.soles,

    // Préstamos  → GET /prestamos/:codigo
    obtenerPrestamos: prestamos.obtenerPrestamos,
    obtenerPrestamo: prestamos.obtenerPrestamo,
    obtenerPrestamoDeSolicitud: prestamos.obtenerPrestamoDeSolicitud,
    contarPrestamosDe: prestamos.contarPrestamosDe,
    limiteRenovacion: prestamos.limiteRenovacion,
    errorRenovacionPrestamo: prestamos.errorRenovacionPrestamo,
    registrarEntrega: prestamos.registrarEntrega, //             POST /prestamos/:codigo/entrega
    renovar: prestamos.renovarPrestamo, //                       POST /prestamos/:codigo/renovacion
    registrarDevolucion: prestamos.registrarDevolucion, //       POST /prestamos/:codigo/devolucion

    // Constancia de entrega  → GET /prestamos/:codigo/constancia
    datosConstancia: constancias.datosConstancia,
    constanciaDeSolicitud: constancias.constanciaDeSolicitud,

    // Deudas por retraso  → /prestamos/deudas
    obtenerDeudas: deudas.obtenerDeudas,
    obtenerDeudasPendientes: deudas.obtenerDeudasPendientes,
    totalDeuda: deudas.totalDeuda,
    registrarDeuda: deudas.registrarDeuda, //                    POST  /prestamos/:codigo/deuda
    pagarDeuda: deudas.pagarDeuda, //                            PATCH /prestamos/:codigo/deuda

    // Retrasos  → /prestamos/retrasos
    obtenerRetrasos: retrasos.obtenerRetrasos,
    contarRetrasos: retrasos.contarRetrasos,
    registrarRetraso: retrasos.registrarRetraso //               POST /prestamos/:codigo/retraso
  }

  return <PrestamoContext.Provider value={valor}>{children}</PrestamoContext.Provider>
}
