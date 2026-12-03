import { usePrestamo } from '../hooks/usePrestamo'


export default function ModalSolicitud({
  modal,
  cerrar,
  unidadElegida, setUnidadElegida,
  confirmarAprobacion,
  error, errorDetalle,
  confirmarPropuesta,
  motivoRechazo, setMotivoRechazo,
  detalleRechazo, setDetalleRechazo,
  confirmarRechazo,
  autorizacion, setAutorizacion,
  enviando
}) {
  const { desdeDe, hastaDe, equipoDe, fmt, soles, MOTIVOS_RECHAZO } = usePrestamo()
  return (
<div className="ae-overlay" onClick={cerrar}>
          <div className="ae-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            {error && <p role="alert" className="ae-aviso rojo">{error}</p>}
            {modal.unidadCambio && <p className="ae-aviso amarillo" role="status">La unidad seleccionada ya no está disponible. Revisa las opciones antes de continuar.</p>}
            {/* 4.2 Aprobar: asignar unidad */}
            {modal.tipo === 'aprobar' && (
              <>
                <h2>Aprobar solicitud</h2>
                <p className="ae-modal-sub">
                  {modal.fila.cuenta.nombres} {modal.fila.cuenta.apellidos} · {equipoDe(modal.fila.s)} ·{' '}
                  {fmt(desdeDe(modal.fila.s), false)} → {fmt(hastaDe(modal.fila.s))}
                </p>
                {modal.fila.producto?.autorizacion && (
                  <>
                    <p className="ae-aviso amarillo">Este equipo requiere autorización del docente. Verifícala antes de aprobar la solicitud.</p>
                    <label className="ae-campo">
                      <input type="checkbox" checked={autorizacion} onChange={(e) => setAutorizacion(e.target.checked)} />{' '}
                      Verifiqué la autorización del docente
                    </label>
                  </>
                )}
                <p className="ae-etiqueta">Unidad a asignar</p>
                <div className="ae-unidades">
                  {modal.libres.map((u) => (
                    <label key={u.id} className={unidadElegida === u.id ? 'sel' : ''}>
                      <input
                        type="radio"
                        name="unidad"
                        checked={unidadElegida === u.id}
                        onChange={() => setUnidadElegida(u.id)}
                      />
                      <span className="ae-mono">{u.codigo}</span>
                      <span>{u.ubicacion || 'Sin ubicación registrada'}</span>
                    </label>
                  ))}
                </div>
                <p className="ae-meta">
                  {modal.libres.length} {modal.libres.length === 1 ? 'unidad libre' : 'unidades libres'} en todo el rango
                  solicitado.
                </p>
                <div className="ae-modal-pie">
                  <button type="button" className="ae-btn neutro" onClick={cerrar}>
                    Cancelar
                  </button>
                  <button type="button" className="ae-btn primario" disabled={enviando} onClick={confirmarAprobacion}>
                    {enviando ? 'Aprobando…' : 'Aprobar y asignar'}
                  </button>
                </div>
              </>
            )}

            {/* 4.3 Sin unidades en el rango o solicitante con deuda */}
            {modal.tipo === 'bloqueo' && (
              <>
                <h2>Aprobar solicitud</h2>
                <p className="ae-modal-sub">
                  {modal.fila.cuenta.nombres} {modal.fila.cuenta.apellidos} · {equipoDe(modal.fila.s)} ·{' '}
                  {fmt(desdeDe(modal.fila.s), false)} → {fmt(hastaDe(modal.fila.s))}
                </p>
                {modal.fila.deuda && (
                  <div className="ae-aviso rojo">
                    La solicitante tiene una penalidad pendiente de <b className="ae-mono">{soles(modal.fila.deuda.monto)}</b>.
                  </div>
                )}
                {modal.libres.length === 0 && (
                  <div className="ae-aviso amarillo">
                    No hay unidades libres en todo el rango.{' '}
                    {modal.proximaDevolucion
                      ? `La primera se libera el ${fmt(modal.proximaDevolucion)}.`
                      : 'No hay fecha de liberación registrada.'}
                  </div>
                )}
                <button type="button" className="ae-btn deshabilitado" disabled>
                  Aprobar y asignar
                </button>
                {modal.fila.deuda ? null : modal.propuesta ? <button type="button" className="ae-btn outline" disabled={enviando} onClick={confirmarPropuesta}>
                  Confirmar nuevas fechas: {fmt(modal.propuesta.inicio, false)} al {fmt(modal.propuesta.fin, false)}
                </button> : <p role="status">No se encontró un rango con cupo dentro de los próximos 60 días.</p>}
                <div className="ae-modal-pie">
                  <button type="button" className="ae-btn neutro" onClick={cerrar}>
                    Cancelar
                  </button>
                </div>
              </>
            )}

            {/* 4.4 Rechazar */}
            {modal.tipo === 'rechazar' && (
              <>
                <h2>Rechazar solicitud</h2>
                <p className="ae-modal-sub">
                  {modal.fila.cuenta.nombres} {modal.fila.cuenta.apellidos} · {equipoDe(modal.fila.s)}
                </p>
                <label className="ae-campo">
                  <span className="ae-etiqueta">Motivo *</span>
                  <select value={motivoRechazo} onChange={(e) => setMotivoRechazo(e.target.value)}>
                    {MOTIVOS_RECHAZO.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
                <label className="ae-campo">
                  <span className="ae-etiqueta">Detalle{motivoRechazo === 'Otro' ? ' *' : ''}</span>
                  <textarea
                    required={motivoRechazo === 'Otro'}
                    aria-invalid={Boolean(errorDetalle)}
                    aria-describedby={errorDetalle ? 'error-rechazo' : undefined}
                    rows={4}
                    value={detalleRechazo}
                    onChange={(e) => setDetalleRechazo(e.target.value)}
                    placeholder="Explica el motivo a la estudiante"
                  />
                </label>
                {errorDetalle && <p id="error-rechazo" className="ae-aviso rojo" role="alert">{errorDetalle}</p>}
                <div className="ae-aviso amarillo">Este texto será visible para la estudiante en su detalle de solicitud.</div>
                <div className="ae-modal-pie">
                  <button type="button" className="ae-btn neutro" onClick={cerrar}>
                    Cancelar
                  </button>
                  <button type="button" className="ae-btn peligro" disabled={enviando} onClick={confirmarRechazo}>
                    {enviando ? 'Rechazando…' : 'Rechazar'}
                  </button>
                </div>
              </>
            )}

            {/* Ver motivo */}
            {modal.tipo === 'motivo' && (
              <>
                <h2>Motivo del rechazo</h2>
                <p className="ae-modal-sub">
                  {modal.fila.cuenta.nombres} {modal.fila.cuenta.apellidos} · {equipoDe(modal.fila.s)}
                </p>
                <p>{modal.fila.s.motivoRechazo || 'Sin motivo registrado.'}</p>
                <div className="ae-modal-pie">
                  <button type="button" className="ae-btn neutro" onClick={cerrar}>
                    Cerrar
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
  )
}
