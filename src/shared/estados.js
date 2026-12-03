// Mapeo bidireccional entre los estados del API REST y las etiquetas que muestra la UI.
// El API usa valores en minúscula (enum de PostgreSQL); las vistas usan textos con mayúscula.

function invertir(mapa) {
  return Object.fromEntries(Object.entries(mapa).map(([api, ui]) => [ui, api]))
}

/* ---------- Unidades físicas (/equipos, /productos/:id → unidades) ---------- */

export const ESTADO_UNIDAD_UI = {
  disponible: 'Disponible',
  prestado: 'Prestada',
  mantenimiento: 'Mantenimiento',
  de_baja: 'De baja',
}
export const ESTADO_UNIDAD_API = invertir(ESTADO_UNIDAD_UI)

// 'prestado' → 'Prestada'. Un valor desconocido se devuelve tal cual para no ocultarlo.
export const estadoUnidadUI = (estadoApi) => ESTADO_UNIDAD_UI[estadoApi] ?? estadoApi
// 'Prestada' → 'prestado'. Devuelve undefined si la etiqueta no existe.
export const estadoUnidadApi = (estadoUi) => ESTADO_UNIDAD_API[estadoUi]

/* ---------- Préstamos (/prestamos) · se usa desde HU-3 y HU-4 ---------- */

export const ESTADO_PRESTAMO_UI = {
  pendiente: 'Enviada',
  aprobado: 'Aprobada',
  activo: 'Entregada',
  devuelto: 'Devuelta',
  rechazado: 'Rechazada',
}
export const ESTADO_PRESTAMO_API = invertir(ESTADO_PRESTAMO_UI)

export const estadoPrestamoUI = (estadoApi) => ESTADO_PRESTAMO_UI[estadoApi] ?? estadoApi
export const estadoPrestamoApi = (estadoUi) => ESTADO_PRESTAMO_API[estadoUi]
