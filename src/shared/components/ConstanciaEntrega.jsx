import { useState } from 'react'
import { descargarConstanciaPdf } from '../services/generarPdf'
import '../../modulos/prestamos/pages/RegistroEntrega.css'

export default function ConstanciaEntrega({ datos }) {
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')
  function descargar() {
    try {
      descargarConstanciaPdf(datos)
      setError('')
      setAviso('Se inició la descarga de la constancia.')
    } catch {
      setError('No se pudo descargar la constancia. Puedes intentar imprimirla.')
    }
  }
  if (!datos) return <p role="status">No hay una constancia de entrega registrada para esta solicitud.</p>
  return (
          <section className="constancia-entrega entrega-panel entrega-panel-constancia">
            <div className="entrega-constancia-cab entrega-no-print">
              <h2>Constancia de entrega</h2>
              <div className="entrega-acciones">
                <button type="button" className="entrega-btn outline" onClick={descargar}>
                  Descargar PDF
                </button>
                <button type="button" className="entrega-btn primario" onClick={() => window.print()}>
                  Imprimir
                </button>
              </div>
            </div>

            {aviso && <p role="status" className="entrega-no-print">{aviso}</p>}
            {error && <p role="alert" className="entrega-error entrega-no-print">{error}</p>}
            <article className="entrega-hoja">
              <header className="entrega-hoja-cab">
                <div>
                  <span className="entrega-etiqueta">Universidad de Lima · Facultad de Ingeniería</span>
                  <h3>Constancia de entrega de equipo</h3>
                </div>
                <div className="entrega-hoja-codigo">
                  <span className="entrega-etiqueta">Código de préstamo</span>
                  <p className="entrega-mono">{datos.codigo}</p>
                </div>
              </header>

              <div className="entrega-hoja-datos">
                <div>
                  <span className="entrega-etiqueta">Estudiante</span>
                  <p>{datos.estudiante}</p>
                  <small>{datos.estudianteSub}</small>
                </div>
                <div>
                  <span className="entrega-etiqueta">Curso asociado</span>
                  <p>{datos.curso || '-'}</p>
                  {datos.docente && <small>Docente: {datos.docente}</small>}
                </div>
                <div>
                  <span className="entrega-etiqueta">Equipo y unidad</span>
                  <p>{datos.equipo}</p>
                  <p className="entrega-mono">
                    {datos.unidad} · {datos.almacen}
                  </p>
                </div>
                <div>
                  <span className="entrega-etiqueta">Fechas</span>
                  <p className="entrega-mono">Entrega: {datos.entrega}</p>
                  <p className="entrega-mono">Devolución: {datos.devolucion}</p>
                </div>
              </div>

              <span className="entrega-etiqueta">Observaciones del estado inicial</span>
              <p>{datos.observaciones || 'Sin observaciones.'}</p>
              <span className="entrega-etiqueta">Accesorios entregados</span>
              <table className="entrega-tabla">
                <thead>
                  <tr>
                    <th>Accesorio</th>
                    <th>Entregado</th>
                  </tr>
                </thead>
                <tbody>
                  {datos.accesorios.length === 0 && <tr><td colSpan={2}>No se registraron accesorios en esta entrega.</td></tr>}
                  {datos.accesorios.map((a) => (
                    <tr key={a.nombre}>
                      <td>{a.nombre}</td>
                      <td>{a.entregado ? 'Sí' : 'No'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <p className="entrega-declaracion">
                Declaro recibir el equipo en las condiciones descritas y me comprometo a devolverlo en la fecha pactada.
                El retraso genera una penalidad de <span className="entrega-mono">S/ {Number(datos.penalidad).toFixed(2)}</span> por día
                y suspende nuevos préstamos.
              </p>

              <div className="entrega-firmas">
                <div>
                  <hr />
                  <small>Firma del estudiante</small>
                </div>
                <div>
                  <hr />
                  <small>Firma del encargado de almacén</small>
                </div>
              </div>
            </article>
          </section>
  )
}
