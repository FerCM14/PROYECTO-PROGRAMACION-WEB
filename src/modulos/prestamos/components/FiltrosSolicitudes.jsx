export default function FiltrosSolicitudes({
  filtroEquipo, setFiltroEquipo,
  fechaDesde, setFechaDesde,
  fechaHasta, setFechaHasta,
  filtroEstado, setFiltroEstado,
  filtroCategoria, setFiltroCategoria,
  busqueda, setBusqueda,
  setPagina,
  productos,
  categorias
}) {
  return (
          <div className="ae-filtros">
            <label>Equipo:
              <select value={filtroEquipo} onChange={(e) => { setFiltroEquipo(e.target.value); setPagina(1) }}>
                <option value="todos">Todos</option>
                {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </label>
            <label>Desde: <input type="date" value={fechaDesde} max={fechaHasta || undefined} onChange={(e) => { setFechaDesde(e.target.value); setPagina(1) }} /></label>
            <label>Hasta: <input type="date" value={fechaHasta} min={fechaDesde || undefined} onChange={(e) => { setFechaHasta(e.target.value); setPagina(1) }} /></label>
            <label>
              <span>Estado:</span>
              <select
                value={filtroEstado}
                onChange={(e) => {
                  setFiltroEstado(e.target.value)
                  setPagina(1)
                }}
              >
                <option value="Enviada">enviadas</option>
                <option value="Aprobada">aprobadas</option>
                <option value="Rechazada">rechazadas</option>
                <option value="Entregada">entregadas</option>
                <option value="Devuelta">devueltas</option>
                <option value="todas">todas</option>
              </select>
            </label>
            <label>
              <span>Categoría:</span>
              <select
                value={filtroCategoria}
                onChange={(e) => {
                  setFiltroCategoria(e.target.value)
                  setPagina(1)
                }}
              >
                <option value="todas">todas</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
            <input
              type="search"
              aria-label="Buscar solicitudes"
              placeholder="Buscar por estudiante, curso o equipo"
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value)
                setPagina(1)
              }}
            />
          </div>
  )
}
