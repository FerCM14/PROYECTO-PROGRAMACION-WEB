/* eslint-disable react-refresh/only-export-components */
// Reportes del encargado (HU-7): métricas, ranking y resumen de usuarios.
// No es una entidad: agrega datos de Equipo, Usuario y Préstamo. Por eso sus
// servicios leen otras entidades (TODO(API): pasará a GET /reportes/* en el servidor).
// Este contexto solo importa servicios de reportes.
import { createContext } from 'react'
import * as metricas from '../services/Metricas'
import * as ranking from '../services/Ranking'
import { useActualizacion } from '../../../shared/hooks/useActualizacion'

export const ReportesContext = createContext(null)

export function ReportesProvider({ children }) {
  useActualizacion()

  const valor = {
    COLORES: metricas.COLORES,
    MESES: metricas.MESES,
    almacenActual: metricas.almacenActual,
    calcularMetricas: metricas.calcularMetricas, //           GET /reportes/metricas
    exportarCSV: metricas.exportarCSV,
    obtenerPeriodoMetricas: metricas.obtenerPeriodoMetricas,
    guardarPeriodoMetricas: metricas.guardarPeriodoMetricas,
    calcularRanking: ranking.calcularRanking, //               GET /reportes/ranking
    usuariosConResumen: ranking.usuariosConResumen //          GET /reportes/usuarios
  }

  return <ReportesContext.Provider value={valor}>{children}</ReportesContext.Provider>
}
