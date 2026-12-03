import { usePrestamo } from '../hooks/usePrestamo'
const POR_PAGINA = 7

export default function TablaSolicitudes({ pagVisibles, visibles, paginaActual, totalPaginas, setPagina, alAprobar, alRechazar, irARegistrarEntrega, setModal }) {
  const { desdeDe, hastaDe, equipoDe, motivoDe, fmt, soles, antiguedad } = usePrestamo()
  return (
          <div className="ae-tabla-wrap">
            <table className="ae-tabla">
              <thead>
                <tr>
                  <th>Solicitante</th>
                  <th>Equipo</th>
                  <th>Fechas</th>
                  <th>Motivo</th>
                  <th>Antigüedad</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {pagVisibles.length === 0 && (
                  <tr>
                    <td colSpan={7} className="ae-vacio">
                      No hay solicitudes con estos filtros.
                    </td>
                  </tr>
                )}
                {pagVisibles.map((fila) => {
                  const { s, cuenta, deuda } = fila
                  return (
                    <tr key={s.codigo} className={deuda ? 'con-deuda' : ''}>
                      <td>
                        <div className="ae-nombre">
                          {cuenta.nombres} {cuenta.apellidos}
                        </div>
                        <div className="ae-meta">
                          {cuenta.carrera}
                          {cuenta.ciclo ? ` · ${cuenta.ciclo}` : ''}
                        </div>
                        {deuda && <div className="ae-deuda">Deuda {soles(deuda.monto)}</div>}
                      </td>
                      <td>{equipoDe(s) || fila.producto?.nombre || '—'}</td>
                      <td className="ae-mono">
                        {fmt(desdeDe(s), false)} → {fmt(hastaDe(s))}
                      </td>
                      <td className="ae-motivo">{motivoDe(s) || '—'}</td>
                      <td className="ae-mono ae-meta">{antiguedad(s)}</td>
                      <td>
                        <span className={`ae-chip ${(s.estado || '').toLowerCase()}`}>{s.estado}</span>
                      </td>
                      <td>
                        {s.estado === 'Enviada' && (
                          <div className="ae-acciones">
                            <button type="button" className="ae-btn primario" onClick={() => alAprobar(fila)}>
                              Aprobar
                            </button>
                            <button type="button" className="ae-btn peligro-borde" onClick={() => alRechazar(fila)}>
                              Rechazar
                            </button>
                          </div>
                        )}
                        {s.estado === 'Aprobada' && (
                          <>
                            <button
                              type="button"
                              className="ae-link"
                              disabled={!s.prestamo}
                              onClick={() => irARegistrarEntrega(fila)}
                            >
                              Registrar entrega
                            </button>
                            {s.prestamo && <div className="ae-meta ae-mono">{s.prestamo}</div>}
                          </>
                        )}
                        {s.estado === 'Rechazada' && (
                          <button type="button" className="ae-link" onClick={() => setModal({ tipo: 'motivo', fila })}>
                            Ver motivo
                          </button>
                        )}
                        {['Entregada', 'Devuelta'].includes(s.estado) && <>
                          <button type="button" className="ae-link" onClick={() => irARegistrarEntrega(fila)}>Ver constancia</button>
                          <div className="ae-meta ae-mono">{s.prestamo || fila.prestamo?.codigo || s.unidad}</div>
                        </>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            <div className="ae-pie-tabla">
              <span className="ae-meta">
                {visibles.length === 0
                  ? 'Sin resultados'
                  : `Mostrando ${(paginaActual - 1) * POR_PAGINA + 1} a ${Math.min(
                      paginaActual * POR_PAGINA,
                      visibles.length
                    )} de ${visibles.length} solicitudes`}
              </span>
              <div className="ae-paginas">
                <button type="button" disabled={paginaActual === 1} onClick={() => setPagina(paginaActual - 1)}>
                  ‹
                </button>
                {Array.from({ length: totalPaginas }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    className={paginaActual === i + 1 ? 'activo' : ''}
                    onClick={() => setPagina(i + 1)}
                  >
                    {i + 1}
                  </button>
                ))}
                <button type="button" disabled={paginaActual === totalPaginas} onClick={() => setPagina(paginaActual + 1)}>
                  ›
                </button>
              </div>
            </div>
          </div>
  )
}
