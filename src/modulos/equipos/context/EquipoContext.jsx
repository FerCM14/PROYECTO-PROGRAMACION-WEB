/* eslint-disable react-refresh/only-export-components */
// Entidad Equipo: productos del catálogo y sus unidades físicas.
// API REST: /productos (catálogo, condiciones, unidades de un producto) y /equipos (unidades).
// Solo importa servicios de la entidad Equipo (la sesión se lee del contexto de Usuario).
import { createContext, useContext, useEffect } from 'react'
import * as producto from '../services/Producto'
import * as inventario from '../services/Inventario'
import * as estadoUnidad from '../services/EstadoUnidad'
import * as cupo from '../services/CupoEquipo'
import { useActualizacion } from '../../../shared/hooks/useActualizacion'
import { UsuarioContext } from '../../usuarios/context/UsuarioContext'
import { useCatalogos } from '../../../shared/hooks/useCatalogos'

export const EquipoContext = createContext(null)

export function EquipoProvider({ children }) {
  // Se vuelve a renderizar cuando cualquier carga o escritura emite 'datos-actualizados'.
  useActualizacion()
  const sesion = useContext(UsuarioContext)?.usuario ?? null
  const rol = sesion?.rol ?? null
  const usuarioId = sesion?.id ?? null
  // Categorías y recojo: GET /catalogos
  const { categorias, recojo, obtenerCategoria } = useCatalogos()

  // Carga el catálogo al abrir la app y cada vez que cambia la sesión (visitante, estudiante, encargado).
  useEffect(() => {
    producto.asegurarCatalogo(rol)
  }, [rol, usuarioId])

  const valor = {
    // Listas del API (GET /catalogos) y catálogo cargado
    CATEGORIAS: categorias,
    PRODUCTOS: producto.PRODUCTOS,
    RECOJO: recojo,
    MENSAJE_EQUIPO_DUPLICADO: producto.MENSAJE_EQUIPO_DUPLICADO,

    // Carga desde el API  → GET /productos, /productos/inventario, /equipos, /productos/:id
    estadoCatalogo: producto.estadoCatalogo,
    recargarCatalogo: () => producto.cargarCatalogo({ rol, forzar: true }),
    cargarProducto: producto.cargarProducto,

    // Consultas (síncronas, sobre lo cargado)
    obtenerCategoria,
    contarPorCategoria: producto.contarPorCategoria,
    obtenerProducto: producto.obtenerProducto,
    existeEquipo: producto.existeEquipo,
    normalizarDiasPrestamo: producto.normalizarDiasPrestamo,
    normalizarPenalidadPrestamo: producto.normalizarPenalidadPrestamo,
    obtenerInventario: inventario.obtenerInventario,
    contarUnidades: inventario.contarUnidades,

    // Disponibilidad
    // El cupo por fechas lo valida el API al solicitar (POST /prestamos responde 409 si no hay unidades libres).
    disponibilidadEquipo: cupo.disponibilidadEquipo,
    proximaDevolucionEquipo: cupo.proximaDevolucionEquipo,

    // Estado de una unidad
    consultarPrestamosUnidad: estadoUnidad.consultarPrestamosUnidad,
    consultarReservasUnidad: estadoUnidad.consultarReservasUnidad,
    errorTransicionManual: estadoUnidad.errorTransicionManual,

    // Operaciones del encargado (async)
    registrarEquipo: producto.agregarProducto, //            POST   /productos
    actualizarEquipo: producto.actualizarProducto, //        PUT    /productos/:id
    eliminarEquipo: producto.eliminarProducto, //            DELETE /productos/:id
    guardarCondiciones: producto.guardarCondicionesProducto, // PUT  /productos/:id/condiciones
    registrarUnidad: producto.registrarUnidadProducto, //    POST   /productos/:id/unidades
    cambiarEstadoUnidad: producto.cambiarEstadoUnidad, //    PUT    /equipos/:id/estado
    cambiarEstadoUnidadManual: estadoUnidad.cambiarEstadoUnidadManual // PUT /equipos/:id/estado
  }

  return <EquipoContext.Provider value={valor}>{children}</EquipoContext.Provider>
}
