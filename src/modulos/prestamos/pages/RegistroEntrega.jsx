// src/modulos/prestamos/pages/RegistroEntrega.jsx
// Ruta sugerida: /registro-entrega/:codigo   (codigo = código de préstamo, ej. PRE-2026-0001)
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCuentas } from '../../cuentas/hooks/useCuentas'
import { useSolicitudes } from '../../solicitudes/hooks/useSolicitudes'
import { usePrestamos } from '../hooks/usePrestamos'
import { useCatalogo } from '../../catalogo/hooks/useCatalogo'
import ConstanciaEntrega from '../../../shared/components/ConstanciaEntrega'
import { datosConstancia } from '../services/Constancias'
import HeaderEncargado from '../../../shared/layout/Header/Header-Encargado'
import Operacion from '../../../shared/layout/Operacion'
import FooterEncargado from '../../../shared/layout/Footer/Footer-Encargado'
import './RegistroEntrega.css'

// Rutas del encargado
const RUTA_BANDEJA = '/encargado/aprobacion-entrega'

const HORA_DEVOLUCION = '19:00'


const fmtFecha = (iso) => {
  if (!iso) return '-'
  const [a, m, d] = String(iso).slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}


export default function RegistroEntrega() {
  const { obtenerPrestamo, registrarEntrega } = usePrestamos()
  const { obtenerTodasLasSolicitudes } = useSolicitudes()
  const { obtenerProducto } = useCatalogo()
  const { obtenerCuenta } = useCuentas()
  const params = useParams()
  const codigo =
    params.codigo ||
    params.id ||
    params.prestamo ||
    Object.values(params)[0] ||
    new URLSearchParams(window.location.search).get('codigo') ||
    new URLSearchParams(window.location.search).get('prestamo') ||
    ''
  const navigate = useNavigate()

  const prestamo = obtenerPrestamo(codigo)
  const solicitud = prestamo ? obtenerTodasLasSolicitudes().find((s) => s.codigo === prestamo.solicitud) : null
  const cuenta = prestamo ? obtenerCuenta(prestamo.correo) : null
  const producto = prestamo?.productoId != null ? obtenerProducto(prestamo.productoId) : null

  const listaAccesorios = producto?.accesorios || []
  const yaEntregado = prestamo?.entrega || null

  const [marcados, setMarcados] = useState(() => {
    const base = Object.fromEntries(listaAccesorios.map((n) => [n, true]))
    yaEntregado?.accesorios?.forEach((a) => (base[a.nombre] = a.entregado))
    return base
  })
  const [fecha, setFecha] = useState(
    () => yaEntregado?.fechaEntrega || `${prestamo?.desde || ''}T${new Date().toTimeString().slice(0, 5)}`
  )
  const [observaciones, setObservaciones] = useState(yaEntregado?.observaciones || '')
  const [registro, setRegistro] = useState(yaEntregado) // si no es null se muestra la constancia
  const [error, setError] = useState('')

  // Solo se registra la entrega de solicitudes aprobadas que ya tienen su código de préstamo
  const valido = prestamo && cuenta && solicitud && (['Aprobada', 'Entregada'].includes(solicitud.estado) || Boolean(prestamo.entrega))

  const buscarEnCabecera = (texto) => navigate(`/encargado/aprobacion-entrega?q=${encodeURIComponent(texto)}`)

  const layout = (contenido) => (
    <div className="entrega-app">
      <HeaderEncargado onBuscar={buscarEnCabecera} />
      <div className="entrega-body">
        <div className="entrega-side">
          <Operacion activo="solicitudes" />
        </div>
        <div className="entrega-main">{contenido}</div>
      </div>
      <FooterEncargado />
    </div>
  )

  if (!valido) {
    return layout(
      <>
        <h1 className="entrega-titulo">Registrar entrega</h1>
        <p className="entrega-vacio">
          No se encontró un préstamo aprobado{codigo ? <> con el código <b>{codigo}</b></> : ''}. Aprueba la solicitud primero desde la{' '}
          <Link to={RUTA_BANDEJA}>bandeja de solicitudes</Link>.
        </p>
      </>
    )
  }

  const estudiante = `${cuenta.nombres} ${cuenta.apellidos}`
  const devolucion = `${fmtFecha(prestamo.hasta)} · ${HORA_DEVOLUCION}`
  const registrado = Boolean(registro)

  const alternar = (nombre) => setMarcados((m) => ({ ...m, [nombre]: !m[nombre] }))

  const registrar = () => {
    const diaEntrega = fecha.slice(0, 10)
    const hoy = new Date()
    const hoyLocal = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`
    if (diaEntrega < prestamo.desde || diaEntrega > prestamo.hasta || diaEntrega > hoyLocal) {
      setError('La entrega debe estar dentro del rango aprobado y no puede ser futura.')
      return
    }
    if (!fecha) {
      setError('Indica la fecha y hora de entrega.')
      return
    }
    const accesorios = listaAccesorios.map((nombre) => ({ nombre, entregado: Boolean(marcados[nombre]) }))
    if (!window.confirm('¿Confirmas la entrega de esta unidad y los accesorios seleccionados?')) return
    const r = registrarEntrega(prestamo.codigo, { fechaEntrega: fecha, accesorios, observaciones })
    if (!r.ok) {
      setError(r.motivo || 'No se pudo registrar la entrega.')
      return
    }
    setError('')
    setRegistro(r.prestamo.entrega)
  }


  return layout(
    <>
      <p className="entrega-migas">
        <Link to={RUTA_BANDEJA}>Solicitudes</Link> / {prestamo.codigo} / Registrar entrega
      </p>
      <h1 className="entrega-titulo">Registrar entrega</h1>

      {registrado && <p role="status">Entrega registrada. La constancia está disponible para ambas partes.</p>}
      <div className={`entrega-grid ${registrado ? 'con-constancia' : ''}`}>
        {/* ---------- Registro de entrega ---------- */}
        <section className="entrega-panel entrega-no-print">
          <div className="entrega-resumen">
            <div>
              <span className="entrega-etiqueta">Estudiante</span>
              <p>{estudiante}</p>
            </div>
            <div>
              <span className="entrega-etiqueta">Código de préstamo</span>
              <p className="entrega-mono">{prestamo.codigo}</p>
            </div>
            <div>
              <span className="entrega-etiqueta">Equipo y unidad</span>
              <p className="entrega-mono">
                {producto?.titulo || prestamo.equipo} · {prestamo.unidad}
              </p>
            </div>
            <div>
              <span className="entrega-etiqueta">Devolución pactada</span>
              <p className="entrega-mono">{devolucion}</p>
            </div>
          </div>

          <span className="entrega-etiqueta">Accesorios entregados</span>
          <div className="entrega-accesorios">
            {listaAccesorios.length === 0 && <p className="entrega-nota">Este equipo no tiene accesorios registrados.</p>}
            {listaAccesorios.map((nombre) => (
              <label key={nombre} className={`entrega-accesorio ${marcados[nombre] ? '' : 'no'}`}>
                <input
                  type="checkbox"
                  checked={Boolean(marcados[nombre])}
                  disabled={registrado}
                  onChange={() => alternar(nombre)}
                />
                <span>{nombre}</span>
                <em>{marcados[nombre] ? 'entregado' : 'no se entrega'}</em>
              </label>
            ))}
          </div>

          <div className="entrega-fila">
            <label className="entrega-campo">
              <span className="entrega-etiqueta">Fecha de entrega</span>
              <input
                type="datetime-local"
                min={`${prestamo.desde}T00:00`}
                max={`${prestamo.hasta}T23:59`}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'error-entrega' : undefined}
                value={fecha}
                disabled={registrado}
                onChange={(e) => setFecha(e.target.value)}
              />
              {error && <p id="error-entrega" role="alert" className="entrega-error">{error}</p>}
            </label>
            <label className="entrega-campo entrega-ancho">
              <span className="entrega-etiqueta">Observaciones del estado inicial</span>
              <textarea
                rows={3}
                value={observaciones}
                disabled={registrado}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Describe el estado del equipo al entregarlo"
              />
            </label>
          </div>



          <div className="entrega-pie">
            <button type="button" className="entrega-cancelar" onClick={() => navigate(RUTA_BANDEJA)}>
              {registrado ? 'Volver a solicitudes' : 'Cancelar'}
            </button>
            <button type="button" className="entrega-btn primario" disabled={registrado} onClick={registrar}>
              {registrado ? 'Entrega registrada' : 'Registrar entrega y generar constancia'}
            </button>
          </div>
        </section>

        {/* ---------- Constancia de entrega ---------- */}
        {registrado && (
          <ConstanciaEntrega datos={datosConstancia(prestamo, solicitud, cuenta, producto)} />
        )}
      </div>
    </>
  )
}