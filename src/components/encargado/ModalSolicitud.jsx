import { desdeDe, hastaDe, equipoDe, fmt, soles } from '../../data/Aprobaciones'
const MOTIVOS_RECHAZO = ['Penalidad pendiente', 'Sin unidades disponibles', 'Equipo en mantenimiento', 'Datos incompletos', 'Otro']

export default function ModalSolicitud({ modal, cerrar, unidadElegida, setUnidadElegida, confirmarAprobacion, propuestaDe, confirmarPropuesta, motivoRechazo, setMotivoRechazo, detalleRechazo, setDetalleRechazo, confirmarRechazo }) {
  return (
<div className="ae-overlay" onClick={cerrar}>
          <div className="ae-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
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
                  <p className="ae-aviso amarillo">Este equipo requiere autorización del docente. Verifícala antes de aprobar la solicitud.</p>
                )}
                <p className="ae-etiqueta">Unidad a asignar</p>
                <div className="ae-unidades">
                  {modal.libres.map((u) => (
                    <label key={u.codigo} className={unidadElegida === u.codigo ? 'sel' : ''}>
                      <input
                        type="radio"
                        name="unidad"
                        checked={unidadElegida === u.codigo}
                        onChange={() => setUnidadElegida(u.codigo)}
                      />
                      <span className="ae-mono">{u.codigo}</span>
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
                  <button type="button" className="ae-btn primario" onClick={confirmarAprobacion}>
                    Aprobar y asignar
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
                    {modal.fila.producto?.proximaLiberacion
                      ? `La primera se libera el ${fmt(modal.fila.producto.proximaLiberacion)}.`
                      : 'No hay fecha de liberación registrada.'}
                  </div>
                )}
                <button type="button" className="ae-btn deshabilitado" disabled>
                  Aprobar y asignar
                </button>
                <button type="button" className="ae-btn outline" onClick={confirmarPropuesta}>
                  Proponer del {fmt(propuestaDe(modal.fila).inicio, false)} al {fmt(propuestaDe(modal.fila).fin, false)}
                </button>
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
                  <span className="ae-etiqueta">Detalle</span>
                  <textarea
                    rows={4}
                    value={detalleRechazo}
                    onChange={(e) => setDetalleRechazo(e.target.value)}
                    placeholder="Explica el motivo a la estudiante"
                  />
                </label>
                <div className="ae-aviso amarillo">Este texto será visible para la estudiante en su detalle de solicitud.</div>
                <div className="ae-modal-pie">
                  <button type="button" className="ae-btn neutro" onClick={cerrar}>
                    Cancelar
                  </button>
                  <button type="button" className="ae-btn peligro" onClick={confirmarRechazo}>
                    Rechazar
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
