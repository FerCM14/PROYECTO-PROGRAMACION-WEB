import ConstanciaEntrega from '../../../shared/components/ConstanciaEntrega'
import './Solicitudes.css'
import { useCallback, useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import HeaderEstudiante from '../../../layout/Header/Header-Estudiante'
import FooterEstudiante from '../../../layout/Footer/Footer-Estudiante'
import Error403 from '../../../layout/pages/403'
import { usePrestamo } from '../hooks/usePrestamo'
import { useUsuario } from '../../usuarios/hooks/useUsuario'

// HU-3 · "Mis solicitudes" contra el API: GET /prestamos?estado=&page=&limit= → { data, meta, contadores }.
// El filtro de estado y la paginación los resuelve el servidor; el rango de fechas filtra la página cargada.
const FILTRO_TODOS = 'todos'
const OPCIONES_ESTADO = ['Enviada', 'Aprobada', 'Entregada', 'Devuelta', 'Rechazada']
const POR_PAGINA = 10

const TEXTO_RETIRADA =
  'Solicitud retirada. La unidad vuelve a quedar disponible para otros estudiantes.'
const TEXTO_NO_RETIRABLE =
  'No pudimos retirar la solicitud porque ya no está pendiente. Contacta al encargado del almacén.'

function formatearFecha(iso) {
  if (!iso) return '—'
  const [anio, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${anio}`
}

// "IN324 Laboratorio de Circuitos Electrónicos · Ing. Elena Rivas" → sin el docente
function nombreCurso(curso) {
  return (curso || '').split(' · ')[0]
}

// Solo filtra por fechas: el estado ya lo filtró el API (?estado=).
function filtrarPorFechas(lista, desde, hasta) {
  return lista.filter((solicitud) => {
    if (desde && solicitud.devolucion < desde) return false
    if (hasta && solicitud.inicio > hasta) return false
    return true
  })
}

// Contadores del API por estado (de todas las páginas, no solo de la visible).
function contarResumen(contadores) {
  const cuenta = (...estados) => estados.reduce((total, estado) => total + (contadores?.[estado] || 0), 0)

  return {
    total: cuenta(...OPCIONES_ESTADO),
    pendientes: cuenta('Enviada'),
    aprobadas: cuenta('Aprobada'),
    historial: cuenta('Entregada', 'Devuelta', 'Rechazada')
  }
}

/* ---------- Estados implementados como funciones ---------- */

// Estado: todavía no hay solicitudes
function EstadoVacio({ onCatalogo }) {
  return (
    <div className="solicitudes-vacio">
      <div className="solicitudes-vacio-icono" aria-hidden="true" />
      <strong>Aún no tienes solicitudes</strong>
      <p>Busca un equipo en el catálogo y solicita tu primer préstamo.</p>
      <button type="button" className="solicitudes-btn" onClick={onCatalogo}>
        Ir al catálogo
      </button>
    </div>
  )
}

// Estado: hay solicitudes, pero ninguna coincide con los filtros
function EstadoSinCoincidencias({ onLimpiar }) {
  return (
    <div className="solicitudes-vacio">
      <strong>Ninguna solicitud coincide con los filtros</strong>
      <p>Prueba con otro estado o amplía el rango de fechas.</p>
      <button type="button" className="solicitudes-enlace" onClick={onLimpiar}>
        Limpiar filtros
      </button>
    </div>
  )
}

// Estado: notificación verde tras retirar una solicitud
function AvisoRetirada({ onCerrar }) {
  return (
    <div className="solicitudes-aviso solicitudes-aviso-exito" role="status">
      <span>{TEXTO_RETIRADA}</span>
      <button type="button" onClick={onCerrar} aria-label="Cerrar aviso">
        ×
      </button>
    </div>
  )
}

// Estado: mensaje rojo en la acción de una solicitud aprobada
function AvisoNoRetirable({ mensaje, onCerrar }) {
  return (
    <div className="solicitudes-aviso solicitudes-aviso-error" role="alert">
      <span>{mensaje || TEXTO_NO_RETIRABLE}</span>
      <button type="button" onClick={onCerrar} aria-label="Cerrar aviso">
        ×
      </button>
    </div>
  )
}

function InsigniaEstado({ estado }) {
  return (
    <span className={`solicitudes-estado solicitudes-estado-${estado.toLowerCase()}`}>
      {estado}
    </span>
  )
}

function AccionSolicitud({ solicitud, bloqueada, onRetirar, onVer, onCerrarBloqueo }) {
  if (bloqueada) return <AvisoNoRetirable mensaje={bloqueada} onCerrar={onCerrarBloqueo} />
  switch (solicitud.estado) {
    case 'Enviada':
      return (
        <div className="solicitudes-acciones-pila">
          <button type="button" className="solicitudes-accion" onClick={() => onVer('detalle')}>
            Ver detalle
          </button>
          <button
            type="button"
            className="solicitudes-accion solicitudes-accion-peligro"
            onClick={onRetirar}
          >
            Retirar solicitud
          </button>
        </div>
      )

    case 'Aprobada':
      return (
        <div className="solicitudes-acciones-pila">
          <button type="button" className="solicitudes-accion" onClick={() => onVer('detalle')}>
            Ver detalle
          </button>
          <button
            type="button"
            className="solicitudes-accion solicitudes-accion-peligro"
            onClick={onRetirar}
          >
            Retirar solicitud
          </button>
        </div>
      )

    case 'Devuelta':
    case 'Entregada':
      return (
        <button type="button" className="solicitudes-accion" onClick={() => onVer('constancia')}>
          Ver constancia
        </button>
      )

    case 'Rechazada':
      return (
        <button type="button" className="solicitudes-accion" onClick={() => onVer('motivo')}>
          Ver motivo
        </button>
      )

    default:
      return (
        <button type="button" className="solicitudes-accion" onClick={() => onVer('detalle')}>
          Ver detalle
        </button>
      )
  }
}

// Constancia de entrega: GET /prestamos/:id/constancia (solo el propio estudiante o el encargado).
function ConstanciaDeSolicitud({ solicitud }) {
  const { constanciaDeSolicitud } = usePrestamo()
  const [resultado, setResultado] = useState(null)

  useEffect(() => {
    let vigente = true
    constanciaDeSolicitud(solicitud)
      .then((r) => { if (vigente) setResultado(r) })
      .catch(() => { if (vigente) setResultado({ ok: false, mensaje: 'No se pudo cargar la constancia. Revisa tu conexión.' }) })
    return () => { vigente = false }
  }, [solicitud, constanciaDeSolicitud])

  if (!resultado) return <p role="status">Cargando constancia…</p>
  if (!resultado.ok) return <p role="status">{resultado.mensaje || 'No hay una constancia de entrega registrada para esta solicitud.'}</p>
  return <ConstanciaEntrega datos={resultado.constancia} />
}

// Ventana con el detalle, la constancia o el motivo de rechazo
function DetalleSolicitud({ solicitud, modo, onCerrar }) {
  const titulos = {
    detalle: 'Detalle de la solicitud',
    constancia: 'Constancia de entrega',
    motivo: 'Motivo del rechazo'
  }

  return (
    <div className="solicitudes-modal-fondo" onClick={onCerrar}>
      <div
        className={`solicitudes-modal ${modo === 'constancia' ? 'solicitudes-modal-constancia' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={titulos[modo]}
        onClick={(e) => e.stopPropagation()}
      >
        <h2>{titulos[modo]}</h2>

        {modo === 'constancia' ? (
          <ConstanciaDeSolicitud solicitud={solicitud} />
        ) : modo === 'motivo' ? (
          <p className="solicitudes-modal-texto">
            {solicitud.motivoRechazo || 'El encargado no registró un motivo.'}
          </p>
        ) : (
          <dl>
            <dt>Código</dt>
            <dd className="solicitudes-mono">{solicitud.codigo}</dd>
            <dt>Equipo</dt>
            <dd>{solicitud.equipo}</dd>
            <dt>Unidad asignada</dt>
            <dd className="solicitudes-mono">{solicitud.unidad || 'Pendiente de asignar'}</dd>
            <dt>Fechas</dt>
            <dd className="solicitudes-mono">
              {formatearFecha(solicitud.inicio)} → {formatearFecha(solicitud.devolucion)}
            </dd>
            <dt>Curso</dt>
            <dd>{solicitud.curso}</dd>
            <dt>Motivo de la solicitud</dt>
            <dd>{solicitud.motivo}</dd>
          </dl>
        )}

        <button type="button" className="solicitudes-btn" onClick={onCerrar}>
          Cerrar
        </button>
      </div>
    </div>
  )
}
// Ventana que pide confirmar antes de retirar la solicitud
function ConfirmarRetiro({ solicitud, onConfirmar, onCancelar, retirando }) {
  return (
    <div className="solicitudes-modal-fondo" onClick={onCancelar}>
      <div
        className="solicitudes-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Confirmar retiro de la solicitud"
        onClick={(e) => e.stopPropagation()}
      >
        <h2>¿Retirar esta solicitud?</h2>
        <p className="solicitudes-modal-texto">
          Se retirará la solicitud {solicitud.codigo} de {solicitud.equipo}. Esta acción no se
          puede deshacer.
        </p>

        <div className="solicitudes-modal-acciones">
          <button type="button" className="solicitudes-btn" onClick={onCancelar}>
            Cancelar
          </button>
          <button
            type="button"
            className="solicitudes-accion solicitudes-accion-peligro"
            onClick={onConfirmar}
            disabled={retirando}
          >
            {retirando ? 'Retirando…' : 'Sí, retirar'}
          </button>
        </div>
      </div>
    </div>
  )
}
/* ---------- Página ---------- */

function Solicitudes() {
  const { obtenerSesion, obtenerCuenta } = useUsuario()
  const navigate = useNavigate()
  const { state } = useLocation()
  const { obtenerMisSolicitudes, retirar: retirarSolicitud } = usePrestamo()

  const sesion = obtenerSesion()
  const cuenta = sesion ? obtenerCuenta(sesion.correo) : null
  const esEstudiante = cuenta?.rol === 'estudiante'

  const [filtroEstado, setFiltroEstado] = useState(FILTRO_TODOS)
  const [pagina, setPagina] = useState(1)
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [datos, setDatos] = useState({ solicitudes: [], meta: null, contadores: {} })
  const [carga, setCarga] = useState({ clave: '', error: '' }) // última consulta resuelta
  const [recarga, setRecarga] = useState(0)
  const [enviada] = useState(() => state?.solicitudEnviada || '') // aviso tras enviar el formulario
  const [retirada, setRetirada] = useState(false) // aviso verde
  const [bloqueada, setBloqueada] = useState(null) // { id, mensaje } con aviso rojo
  const [detalle, setDetalle] = useState(null) // { solicitud, modo }
  const [porRetirar, setPorRetirar] = useState(null) // solicitud pendiente de confirmar
  const [retirando, setRetirando] = useState(false)

  const recargar = useCallback(() => setRecarga((n) => n + 1), [])

  // GET /prestamos?estado=&page=&limit=
  useEffect(() => {
    if (!esEstudiante) return undefined
    let vigente = true
    const clave = `${filtroEstado}|${pagina}|${recarga}`
    obtenerMisSolicitudes({ estado: filtroEstado, page: pagina, limit: POR_PAGINA })
      .then((respuesta) => {
        if (!vigente) return
        setDatos(respuesta)
        setCarga({ clave, error: '' })
        // Si la página quedó vacía (p. ej. tras retirar la última), vuelve a la última que existe.
        if (respuesta.meta.page > respuesta.meta.totalPages) setPagina(respuesta.meta.totalPages)
      })
      .catch((error) => {
        if (vigente) setCarga({ clave, error: error?.message || 'No se pudieron cargar tus solicitudes.' })
      })
    return () => { vigente = false }
  }, [esEstudiante, filtroEstado, pagina, recarga, obtenerMisSolicitudes])

  // Acceso: solo estudiantes con sesión iniciada
  if (!cuenta) {
    return <Navigate to="/login" replace />
  }

  if (!esEstudiante) {
    return <Error403 />
  }

  // Cargando mientras la última respuesta no corresponda al filtro y la página actuales.
  const cargando = carga.clave !== `${filtroEstado}|${pagina}|${recarga}`
  const resumen = contarResumen(datos.contadores)
  const visibles = filtrarPorFechas(datos.solicitudes, desde, hasta)
  const meta = datos.meta || { total: 0, page: 1, totalPages: 1 }
  const hayFiltros = filtroEstado !== FILTRO_TODOS || desde || hasta

  const limpiarFiltros = () => {
    setFiltroEstado(FILTRO_TODOS)
    setPagina(1)
    setDesde('')
    setHasta('')
  }

  const cambiarEstado = (valor) => {
    setFiltroEstado(valor)
    setPagina(1)
  }

  // DELETE /prestamos/:id/retirar (el API solo permite retirar solicitudes pendientes)
  const retirar = async (solicitud) => {
    setRetirada(false)
    setBloqueada(null)
    setRetirando(true)

    try {
      const respuesta = await retirarSolicitud(solicitud.id)

      if (respuesta.ok) {
        setRetirada(true)
        recargar()
        return
      }

      // Ya aprobada (u otro estado): no se puede retirar
      setBloqueada({ id: solicitud.id, mensaje: respuesta.mensaje })
      recargar()
    } catch (error) {
      console.error('Error al retirar la solicitud:', error)
      setBloqueada({ id: solicitud.id, mensaje: error?.message })
    } finally {
      setRetirando(false)
    }
  }

  // Solo las "Enviada" piden confirmación; las demás muestran el aviso rojo con el motivo del API
  const pedirRetiro = (solicitud) => {
    if (solicitud.estado === 'Enviada') setPorRetirar(solicitud)
    else retirar(solicitud)
  }

  const confirmarRetiro = async () => {
    await retirar(porRetirar)
    setPorRetirar(null)
  }

  return (
    <>
      <HeaderEstudiante />

      <main className="solicitudes-main">
        <div className="solicitudes-cabecera">
          <div>
            <h1>Mis solicitudes</h1>
            <p className="solicitudes-resumen">
              {resumen.pendientes} {resumen.pendientes === 1 ? 'pendiente' : 'pendientes'} ·{' '}
              {resumen.aprobadas} {resumen.aprobadas === 1 ? 'aprobada' : 'aprobadas'} ·{' '}
              {resumen.historial} en el historial
            </p>
          </div>

          {(resumen.total > 0 || hayFiltros) && (
            <div className="solicitudes-filtros">
              <select
                value={filtroEstado}
                onChange={(e) => cambiarEstado(e.target.value)}
                aria-label="Filtrar por estado"
              >
                <option value={FILTRO_TODOS}>Estado: todos</option>
                {OPCIONES_ESTADO.map((estado) => (
                  <option key={estado} value={estado}>
                    Estado: {estado.toLowerCase()} ({datos.contadores?.[estado] || 0})
                  </option>
                ))}
              </select>

              <div className="solicitudes-rango">
                <input
                  type="date"
                  value={desde}
                  max={hasta || undefined}
                  onChange={(e) => setDesde(e.target.value)}
                  aria-label="Desde"
                />
                <span>–</span>
                <input
                  type="date"
                  value={hasta}
                  min={desde || undefined}
                  onChange={(e) => setHasta(e.target.value)}
                  aria-label="Hasta"
                />
              </div>
              {hayFiltros && (
                <button type="button" className="solicitudes-enlace" onClick={limpiarFiltros}>
                  Limpiar filtros
                </button>
              )}
            </div>
          )}
        </div>

        {enviada && !retirada && (
          <div className="solicitudes-aviso solicitudes-aviso-exito" role="status">
            <span>Solicitud {enviada} enviada. El encargado la revisará y te asignará una unidad.</span>
          </div>
        )}
        {retirada && <AvisoRetirada onCerrar={() => setRetirada(false)} />}

        {cargando && !datos.meta ? (
          <div className="solicitudes-vacio" role="status">
            <strong>Cargando tus solicitudes…</strong>
          </div>
        ) : carga.error ? (
          <div className="solicitudes-vacio" role="alert">
            <strong>No se pudieron cargar tus solicitudes</strong>
            <p>{carga.error}</p>
            <button type="button" className="solicitudes-btn" onClick={recargar}>
              Reintentar
            </button>
          </div>
        ) : resumen.total === 0 ? (
          <EstadoVacio onCatalogo={() => navigate('/catalogo')} />
        ) : visibles.length === 0 ? (
          <EstadoSinCoincidencias onLimpiar={limpiarFiltros} />
        ) : (
          <div className="solicitudes-tabla-caja">
            <table className="solicitudes-tabla">
              <thead>
                <tr>
                  <th>Equipo y curso</th>
                  <th>Fechas</th>
                  <th>Unidad asignada</th>
                  <th>Estado</th>
                  <th>Acción</th>
                </tr>
              </thead>

              <tbody>
                {visibles.map((solicitud) => (
                  <tr
                    key={solicitud.id}
                    className={solicitud.estado === 'Aprobada' ? 'solicitudes-fila-aprobada' : ''}
                  >
                    <td>
                      <strong>{solicitud.equipo}</strong>
                      <span className="solicitudes-curso">{nombreCurso(solicitud.curso)}</span>
                    </td>

                    <td className="solicitudes-mono">
                      {formatearFecha(solicitud.inicio)} → {formatearFecha(solicitud.devolucion)}
                    </td>

                    <td>
                      {solicitud.estado === 'Rechazada' ? (
                        <span className="solicitudes-tenue">—</span>
                      ) : solicitud.unidad ? (
                        <span className="solicitudes-mono">{solicitud.unidad}</span>
                      ) : (
                        <span className="solicitudes-tenue">Pendiente de asignar</span>
                      )}
                    </td>

                    <td>
                      <InsigniaEstado estado={solicitud.estado} />
                    </td>

                    <td>
                      <AccionSolicitud
                        solicitud={solicitud}
                        bloqueada={bloqueada?.id === solicitud.id ? bloqueada.mensaje || TEXTO_NO_RETIRABLE : null}
                        onRetirar={() => pedirRetiro(solicitud)}
                        onVer={(modo) => setDetalle({ solicitud, modo })}
                        onCerrarBloqueo={() => setBloqueada(null)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="solicitudes-paginacion">
              <span>
                Página {meta.page} de {meta.totalPages} · {meta.total}{' '}
                {meta.total === 1 ? 'solicitud' : 'solicitudes'}
                {desde || hasta ? ` · ${visibles.length} en el rango de fechas` : ''}
              </span>
              <button type="button" className="solicitudes-accion" disabled={meta.page <= 1 || cargando} onClick={() => setPagina(meta.page - 1)}>
                Anterior
              </button>
              <button type="button" className="solicitudes-accion" disabled={meta.page >= meta.totalPages || cargando} onClick={() => setPagina(meta.page + 1)}>
                Siguiente
              </button>
            </div>
          </div>
        )}
      </main>

      {detalle && (
        <DetalleSolicitud
          solicitud={detalle.solicitud}
          modo={detalle.modo}
          onCerrar={() => setDetalle(null)}
        />
      )}
      {porRetirar && (
      <ConfirmarRetiro
      solicitud={porRetirar}
      onConfirmar={confirmarRetiro}
      onCancelar={() => setPorRetirar(null)}
      retirando={retirando}
  />
)}

      <FooterEstudiante />
    </>
  )
}

export default Solicitudes