import { obtenerPrestamo, obtenerPrestamoDeSolicitud } from './Identificacion'
// TODO(API): cruce con otra entidad: la constancia incluye datos del estudiante; la generará el servidor (GET /prestamos/:id/constancia).
import { obtenerCuenta } from '../../usuarios/services/cuentas'
// TODO(API): cruce con otra entidad: la constancia incluye datos del equipo; la generará el servidor (GET /prestamos/:id/constancia).
import { obtenerProducto, RECOJO } from '../../equipos/services/Producto'
import { formatearFecha } from '../../../shared/utils/fechas'

// Se guarda una copia en la entrega; cambios de perfil, equipo o renovaciones
// posteriores no alteran la constancia que fue emitida.
export function datosConstancia(prestamo, solicitud, cuenta, producto) {
  const entrega = prestamo?.entrega
  if (!entrega) return null
  if (entrega.constancia) return entrega.constancia
  return {
    codigo: prestamo.codigo,
    estudiante: cuenta ? `${cuenta.nombres} ${cuenta.apellidos}` : prestamo.correo,
    estudianteSub: [cuenta?.carrera, cuenta?.ciclo].filter(Boolean).join(' · '),
    curso: solicitud?.curso || solicitud?.cursoAsociado || '',
    docente: solicitud?.docente || solicitud?.profesor || '',
    equipo: prestamo.equipo || producto?.titulo || producto?.nombre || 'Equipo',
    unidad: prestamo.unidad,
    almacen: producto?.unidades.find((u) => u.codigo === prestamo.unidad)?.ubicacion || RECOJO.lugar,
    entrega: `${formatearFecha(entrega.fechaEntrega.slice(0, 10))} ${entrega.fechaEntrega.slice(11, 16)}`,
    devolucion: `${formatearFecha(prestamo.hasta)} · 19:00`,
    accesorios: entrega.accesorios || [],
    observaciones: entrega.observaciones || '',
    penalidad: producto?.penalizacion ?? 15
  }
}

export function constanciaDeSolicitud(solicitud, correo) {
  if (!solicitud || (correo && solicitud.correo !== correo)) return null
  const prestamo = (solicitud.prestamo && obtenerPrestamo(solicitud.prestamo)) || obtenerPrestamoDeSolicitud(solicitud.codigo)
  if (!prestamo || prestamo.solicitud !== solicitud.codigo || prestamo.correo !== solicitud.correo) return null
  return datosConstancia(prestamo, solicitud, obtenerCuenta(prestamo.correo), obtenerProducto(prestamo.productoId))
}
