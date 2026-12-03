// HU-2 · Inventario del encargado: productos con sus unidades (cargados del API en Producto.js).
import { PRODUCTOS } from './Producto'

export function obtenerInventario() {
  return PRODUCTOS.map((p) => ({ ...p, unidades: [...p.unidades] }))
}

export function contarUnidades() {
  return PRODUCTOS.reduce((total, p) => total + (p.unidadesCargadas ? p.unidades.length : p.total), 0)
}
