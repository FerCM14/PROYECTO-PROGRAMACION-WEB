/* eslint-disable react-refresh/only-export-components */
// Entidad Equipo: productos del catálogo y sus unidades físicas.
// Recursos REST previstos: /productos (catálogo) y /equipos (unidades).
// Solo importa servicios de la entidad Equipo.
import { createContext } from 'react'
import * as producto from '../services/Producto'
import * as inventario from '../services/Inventario'
import * as estadoUnidad from '../services/EstadoUnidad'
import * as cupo from '../services/CupoEquipo'
import * as disponibilidad from '../services/Disponibilidad'
import { useActualizacion } from '../../../shared/hooks/useActualizacion'

export const EquipoContext = createContext(null)

export function EquipoProvider({ children }) {
  // Se vuelve a renderizar cuando cualquier escritura emite 'datos-actualizados'.
  useActualizacion()

  const valor = {
    // Constantes del catálogo
    CATEGORIAS: producto.CATEGORIAS,
    PRODUCTOS: producto.PRODUCTOS,
    RECOJO: producto.RECOJO,
    MENSAJE_EQUIPO_DUPLICADO: producto.MENSAJE_EQUIPO_DUPLICADO,

    // Consultas  → GET /productos, GET /productos/:id, GET /equipos
    obtenerCategoria: producto.obtenerCategoria,
    contarPorCategoria: producto.contarPorCategoria,
    obtenerProducto: producto.obtenerProducto,
    existeEquipo: producto.existeEquipo,
    normalizarDiasPrestamo: producto.normalizarDiasPrestamo,
    normalizarPenalidadPrestamo: producto.normalizarPenalidadPrestamo,
    obtenerInventario: inventario.obtenerInventario,
    contarUnidades: inventario.contarUnidades,

    // Disponibilidad  → GET /productos/:id/disponibilidad
    disponibilidadEquipo: cupo.disponibilidadEquipo,
    proximaDevolucionEquipo: cupo.proximaDevolucionEquipo,
    consultarCupoSolicitud: disponibilidad.consultarCupoSolicitud,
    proximoRangoConCupo: disponibilidad.proximoRangoConCupo,

    // Historial de una unidad  → GET /equipos/:codigo/movimientos
    consultarPrestamosUnidad: estadoUnidad.consultarPrestamosUnidad,
    consultarReservasUnidad: estadoUnidad.consultarReservasUnidad,
    errorTransicionManual: estadoUnidad.errorTransicionManual,

    // Operaciones
    registrarEquipo: producto.agregarProducto, //            POST   /productos
    actualizarEquipo: producto.actualizarProducto, //        PUT    /productos/:id
    eliminarEquipo: producto.eliminarProducto, //            DELETE /productos/:id
    guardarCondiciones: producto.guardarCondicionesProducto, // PATCH /productos/:id/condiciones
    registrarUnidad: producto.registrarUnidadProducto, //    POST   /equipos
    cambiarEstadoUnidad: producto.cambiarEstadoUnidad, //    PATCH  /equipos/:codigo/estado (sistema)
    cambiarEstadoUnidadManual: estadoUnidad.cambiarEstadoUnidadManual // PATCH /equipos/:codigo/estado (encargado)
  }

  return <EquipoContext.Provider value={valor}>{children}</EquipoContext.Provider>
}
