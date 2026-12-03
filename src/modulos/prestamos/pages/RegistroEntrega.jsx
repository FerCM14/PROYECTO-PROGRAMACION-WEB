// src/modulos/prestamos/pages/RegistroEntrega.jsx
// /encargado/registro-entrega?prestamo=<id>   (también acepta el código de préstamo, ej. PRE-2026-0001)
// Entrega: PUT /prestamos/:id/entrega (el API pasa la unidad a "Prestada").
// Constancia: la genera el API al registrar la entrega → GET /prestamos/:id/constancia.
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ConstanciaEntrega from '../../../shared/components/ConstanciaEntrega'
import HeaderEncargado from '../../../layout/Header/Header-Encargado'
import Operacion from '../../../layout/Operacion'
import FooterEncargado from '../../../layout/Footer/Footer-Encargado'
import './RegistroEntrega.css'
import { usePrestamo } from '../hooks/usePrestamo'
import { useEquipo } from '../../equipos/hooks/useEquipo'

// Rutas del encargado
const RUTA_BANDEJA = '/encargado/aprobacion-entrega'

const HORA_DEVOLUCION = '19:00'

const fmtFecha = (iso) => {
  if (!iso) return '-'
  const [a, m, d] = String(iso).slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

// Fecha → "AAAA-MM-DDTHH:mm" en la hora del navegador (formato del campo datetime-local).
function ahoraLocalDe(valor) {
  const d = new Date(valor)
  if (!Number.isFinite(d.getTime())) return ''
  const dos = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}`
}
const ahoraLocal = () => ahoraLocalDe(Date.now())

export default function RegistroEntrega() {
  const { obtenerPrestamo, estadoPrestamos } = usePrestamo()
  const params = useParams()
  const busqueda = new URLSearchParams(window.location.search)
  const codigo =
    params.codigo ||
    params.id ||
    params.prestamo ||
    busqueda.get('prestamo') ||
    busqueda.get('codigo') ||
    ''
  const navigate = useNavigate()
  const prestamo = obtenerPrestamo(codigo)
  const carga = estadoPrestamos()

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

  // Solo se registra la entrega de un préstamo aprobado (o se consulta la de uno ya entregado o devuelto)
  if (!prestamo) {
    return layout(
      <>
        <h1 className="entrega-titulo">Registrar entrega</h1>
        {!carga.cargado ? (
          <p role="status">Cargando préstamo…</p>
        ) : (
          <p className="entrega-vacio">
            No se encontró un préstamo aprobado{codigo ? <> con el código <b>{codigo}</b></> : ''}. Aprueba la solicitud primero desde la{' '}
            <Link to={RUTA_BANDEJA}>bandeja de solicitudes</Link>.
          </p>
        )}
      </>
    )
  }

  return layout(<FormularioEntrega key={prestamo.id} prestamo={prestamo} />)
}

function FormularioEntrega({ prestamo }) {
  const { registrarEntrega, obtenerConstancia } = usePrestamo()
  const { obtenerProducto } = useEquipo()
  const navigate = useNavigate()
  const producto = prestamo.productoId != null ? obtenerProducto(prestamo.productoId) : null

  // Accesorios: los del producto antes de entregar; los registrados en el API después.
  const yaEntregado = prestamo.entrega || null
  const listaAccesorios = yaEntregado ? yaEntregado.accesorios.map((a) => a.nombre) : producto?.accesorios || []

  const [marcados, setMarcados] = useState(() => {
    const base = Object.fromEntries(listaAccesorios.map((n) => [n, true]))
    yaEntregado?.accesorios?.forEach((a) => (base[a.nombre] = a.entregado))
    return base
  })
  const [fecha, setFecha] = useState(() => {
    if (yaEntregado?.fechaEntrega) return ahoraLocalDe(yaEntregado.fechaEntrega)
    const ahora = ahoraLocal()
    return ahora.slice(0, 10) > prestamo.hasta || ahora.slice(0, 10) < prestamo.desde ? `${prestamo.desde}T09:00` : ahora
  })
  const [observaciones, setObservaciones] = useState(yaEntregado?.observaciones || '')
  const [registrado, setRegistrado] = useState(Boolean(yaEntregado)) // si es true se muestra la constancia
  const [constancia, setConstancia] = useState(null) // { ok, constancia } | { ok: false, mensaje }
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  // GET /prestamos/:id/constancia una vez registrada la entrega
  useEffect(() => {
    if (!registrado) return undefined
    let vigente = true
    obtenerConstancia(prestamo.id, { curso: prestamo.curso })
      .then((r) => { if (vigente) setConstancia(r) })
      .catch(() => { if (vigente) setConstancia({ ok: false, mensaje: 'No se pudo cargar la constancia. Revisa tu conexión.' }) })
    return () => { vigente = false }
  }, [registrado, prestamo.id, prestamo.curso, obtenerConstancia])

  const estudiante = `${prestamo.solicitante?.nombres || prestamo.correo} ${prestamo.solicitante?.apellidos || ''}`.trim()
  const devolucion = `${fmtFecha(prestamo.hasta)} · ${HORA_DEVOLUCION}`
  const pendiente = prestamo.estadoApi === 'aprobado' && !registrado

  const alternar = (nombre) => setMarcados((m) => ({ ...m, [nombre]: !m[nombre] }))

  const registrar = async () => {
    if (!fecha) {
      setError('Indica la fecha y hora de entrega.')
      return
    }
    const diaEntrega = fecha.slice(0, 10)
    if (diaEntrega < prestamo.desde || diaEntrega > prestamo.hasta || fecha > ahoraLocal()) {
      setError('La entrega debe estar dentro del rango aprobado y no puede ser futura.')
      return
    }
    const accesorios = listaAccesorios.map((nombre) => ({ nombre, entregado: Boolean(marcados[nombre]) }))
    if (!window.confirm('¿Confirmas la entrega de esta unidad y los accesorios seleccionados?')) return
    setEnviando(true)
    try {
      const r = await registrarEntrega(prestamo.id, { fechaEntrega: fecha, accesorios, observaciones })
      if (!r.ok) {
        setError(r.motivo || 'No se pudo registrar la entrega.')
        return
      }
      setError('')
      setRegistrado(true)
    } catch {
      setError('No se pudo registrar la entrega. Revisa tu conexión e inténtalo de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <>
      <p className="entrega-migas">
        <Link to={RUTA_BANDEJA}>Solicitudes</Link> / {prestamo.prestamo || prestamo.codigo} / Registrar entrega
      </p>
      <h1 className="entrega-titulo">Registrar entrega</h1>

      {registrado && <p role="status">Entrega registrada. La constancia está disponible para ambas partes.</p>}
      {!registrado && !pendiente && (
        <p role="alert" className="entrega-error">Este préstamo ya no está pendiente de entrega (estado: {prestamo.estado}).</p>
      )}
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
              <p className="entrega-mono">{prestamo.prestamo || prestamo.codigo}</p>
            </div>
            <div>
              <span className="entrega-etiqueta">Equipo y unidad</span>
              <p className="entrega-mono">
                {producto?.nombre || prestamo.equipo} · {prestamo.unidad}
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
                  disabled={!pendiente}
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
                disabled={!pendiente}
                onChange={(e) => setFecha(e.target.value)}
              />
              {error && <p id="error-entrega" role="alert" className="entrega-error">{error}</p>}
            </label>
            <label className="entrega-campo entrega-ancho">
              <span className="entrega-etiqueta">Observaciones del estado inicial</span>
              <textarea
                rows={3}
                value={observaciones}
                disabled={!pendiente}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Describe el estado del equipo al entregarlo"
              />
            </label>
          </div>

          <div className="entrega-pie">
            <button type="button" className="entrega-cancelar" onClick={() => navigate(RUTA_BANDEJA)}>
              {registrado ? 'Volver a solicitudes' : 'Cancelar'}
            </button>
            <button type="button" className="entrega-btn primario" disabled={!pendiente || enviando} onClick={registrar}>
              {registrado ? 'Entrega registrada' : enviando ? 'Registrando…' : 'Registrar entrega y generar constancia'}
            </button>
          </div>
        </section>

        {/* ---------- Constancia de entrega (GET /prestamos/:id/constancia) ---------- */}
        {registrado && !constancia && <p role="status">Cargando constancia…</p>}
        {registrado && constancia?.ok && <ConstanciaEntrega datos={constancia.constancia} />}
        {registrado && constancia && !constancia.ok && <p role="alert" className="entrega-error">{constancia.mensaje}</p>}
      </div>
    </>
  )
}
