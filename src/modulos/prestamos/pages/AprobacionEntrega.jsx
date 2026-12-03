import TablaSolicitudes from '../components/TablaSolicitudes'
import FiltrosSolicitudes from '../components/FiltrosSolicitudes'
import ModalSolicitud from '../components/ModalSolicitud'
// src/modulos/prestamos/pages/AprobacionEntrega.jsx
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import HeaderEncargado from '../../../layout/Header/Header-Encargado'
import Operacion from '../../../layout/Operacion'
import FooterEncargado from '../../../layout/Footer/Footer-Encargado'
import './AprobacionEntrega.css'
import { usePrestamo } from '../hooks/usePrestamo'
import { useUsuario } from '../../usuarios/hooks/useUsuario'
import { useEquipo } from '../../equipos/hooks/useEquipo'

const POR_PAGINA = 7
/* ---------- Utilidades ---------- */

/* ---------- Componente ---------- */

export default function AprobacionEntrega() {
  const { almacenDeSesion, obtenerCuenta } = useUsuario()
  const { desdeDe, hastaDe, equipoDe, motivoDe, soles, buscarProducto, unidadesLibres, proponerFechas, deudaEstudiante, MOTIVOS_RECHAZO, obtenerTodasLasSolicitudes, estadoPrestamos, recargarPrestamos, aprobar, rechazar, reprogramar } = usePrestamo()
  const { PRODUCTOS, CATEGORIAS, proximaDevolucionEquipo } = useEquipo()
  const carga = estadoPrestamos()
  const almacen = almacenDeSesion()
  const navigate = useNavigate()
  const solicitudes = obtenerTodasLasSolicitudes()
  const [parametros] = useSearchParams()
  const [error, setError] = useState('')
  const [errorDetalle, setErrorDetalle] = useState('')
  const [filtroEquipo, setFiltroEquipo] = useState('todos')
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState('')
  const [aviso, setAviso] = useState('')
  const [filtroEstado, setFiltroEstado] = useState(parametros.get('q') ? 'todas' : 'Enviada')
  const [filtroCategoria, setFiltroCategoria] = useState('todas')
  const [busqueda, setBusqueda] = useState(parametros.get('q') || '')
  const [pagina, setPagina] = useState(1)
  const [modal, setModal] = useState(null) // { tipo, fila }
  const [unidadElegida, setUnidadElegida] = useState('')
  const [motivoRechazo, setMotivoRechazo] = useState(MOTIVOS_RECHAZO[0])
  const [detalleRechazo, setDetalleRechazo] = useState('')
  const [autorizacion, setAutorizacion] = useState(false)
  const [enviando, setEnviando] = useState(false)


  // Solicitudes de GET /prestamos/bandeja: el solicitante (nombre, estado y deuda) llega embebido.
  // Carrera y ciclo se completan con la cuenta si ya está cargada (Gestión de usuarios).
  const filas = solicitudes.map((s) => {
    const registrada = obtenerCuenta(s.correo || '')
    const cuenta = { ...(s.solicitante || { nombres: s.correo, apellidos: '', correo: s.correo }), carrera: registrada?.carrera || '', ciclo: registrada?.ciclo || '' }
    return { s, cuenta, producto: buscarProducto(s), deuda: deudaEstudiante(cuenta) }
  })

  // Aviso rojo: suma de la deuda de los solicitantes con deuda
  const deudores = useMemo(() => {
    const porCorreo = new Map()
    filas.forEach(({ cuenta, deuda }) => {
      if (deuda && Number(deuda.monto) > 0) porCorreo.set(cuenta.correo, Number(deuda.monto))
    })
    return { cantidad: porCorreo.size, total: [...porCorreo.values()].reduce((a, b) => a + b, 0) }
  }, [filas])

  const conteo = (estado) => filas.filter((f) => f.s.estado === estado).length

  const visibles = filas.filter(({ s, cuenta, producto }) => {
    if (filtroEstado !== 'todas' && s.estado !== filtroEstado) return false
    if (filtroEquipo !== 'todos' && String(producto?.id) !== filtroEquipo) return false
    if (fechaDesde && hastaDe(s) < fechaDesde) return false
    if (fechaHasta && desdeDe(s) > fechaHasta) return false
    if (filtroCategoria !== 'todas' && producto?.categoria !== filtroCategoria) return false
    const q = busqueda.trim().toLowerCase()
    if (!q) return true
    const texto = [
      cuenta.nombres,
      cuenta.apellidos,
      cuenta.carrera,
      equipoDe(s),
      motivoDe(s),
      s.curso || s.cursoAsociado || '',
      s.codigo,
      s.prestamo || '',
      s.unidad || '',
      producto?.codigo || '',
      producto?.unidades.map((u) => u.codigo).join(' ') || ''
    ].join(' ')
    return texto.toLowerCase().includes(q)
  })

  const totalPaginas = Math.max(1, Math.ceil(visibles.length / POR_PAGINA))
  const paginaActual = Math.min(pagina, totalPaginas)
  const pagVisibles = visibles.slice((paginaActual - 1) * POR_PAGINA, paginaActual * POR_PAGINA)

  /* ----- Acciones ----- */

  const cerrar = () => setModal(null)

  // GET /prestamos/:id/unidades-disponibles: unidades libres en todo el rango de la solicitud.
  const alAprobar = async (fila) => {
    setError('')
    setAviso('')
    setEnviando(true)
    try {
      const r = await unidadesLibres(fila.s.id)
      if (!r.ok) { setError(r.motivo); return }
      const actual = buscarProducto(fila.s)
      const tipo = fila.deuda || r.unidades.length === 0 ? 'bloqueo' : 'aprobar'
      const propuesta = tipo === 'bloqueo' && !fila.deuda ? proponerFechas(fila.s) : null
      setUnidadElegida(r.unidades[0]?.id ?? '')
      setAutorizacion(false)
      setModal({ tipo, fila: { ...fila, producto: actual }, libres: r.unidades, propuesta, proximaDevolucion: proximaDevolucionEquipo(actual) })
    } catch {
      setError('No se pudo consultar las unidades disponibles. Revisa tu conexión e inténtalo de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  const alRechazar = (fila) => {
    setError('')
    setErrorDetalle('')
    setMotivoRechazo(fila.deuda ? 'Penalidad pendiente' : MOTIVOS_RECHAZO[1])
    setDetalleRechazo('')
    setModal({ tipo: 'rechazar', fila })
  }

  // Ejecuta una escritura del API; los errores de red o del servidor se muestran sin cerrar el modal.
  const ejecutar = async (operacion, alTerminar) => {
    setEnviando(true)
    try {
      const resultado = await operacion()
      if (!resultado.ok) { setError(resultado.motivo); return }
      cerrar()
      setError('')
      alTerminar(resultado)
    } catch {
      setError('No se pudo completar la operación. Revisa tu conexión e inténtalo de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  const confirmarAprobacion = () => {
    if (!unidadElegida) { setError('Selecciona una unidad para aprobar.'); return }
    if (modal.fila.producto?.autorizacion && !autorizacion) { setError('Confirma que verificaste la autorización del docente.'); return }
    const opciones = modal.fila.producto?.autorizacion ? { autorizacionVerificada: true } : {}
    ejecutar(() => aprobar(modal.fila.s.id, unidadElegida, opciones), (r) => {
      setAviso(`Solicitud aprobada (${r.prestamo.prestamo || r.prestamo.codigo}, unidad ${r.prestamo.unidad}). Ya puedes registrar la entrega.`)
      setFiltroEstado('Aprobada')
    })
  }

  const confirmarRechazo = () => {
    if (motivoRechazo === 'Otro' && !detalleRechazo.trim()) {
      setErrorDetalle('Describe el motivo del rechazo.')
      return
    }
    ejecutar(() => rechazar(modal.fila.s.id, motivoRechazo, detalleRechazo), () => {
      setAviso('Solicitud rechazada. El estudiante puede consultar el motivo.')
      setFiltroEstado('Rechazada')
    })
  }

  const confirmarPropuesta = () => {
    ejecutar(() => reprogramar(modal.fila.s.id, modal.propuesta), () => {
      setAviso('Nuevas fechas guardadas. El estudiante puede consultarlas en Mis solicitudes. La solicitud sigue pendiente de aprobación.')
    })
  }

  const buscarEnCabecera = (texto) => {
    setBusqueda(texto)
    setFiltroEstado('todas')
    setFiltroEquipo('todos')
    setFiltroCategoria('todas')
    setFechaDesde('')
    setFechaHasta('')
    setPagina(1)
  }

  const irARegistrarEntrega = (fila) => navigate(`/encargado/registro-entrega?prestamo=${fila.s.id}`)

  /* ----- Render ----- */

  return (
    <div className="ae-app">
      <HeaderEncargado onBuscar={buscarEnCabecera} />

      <div className="ae-body">
        <div className="ae-side">
          <Operacion activo="solicitudes" />
        </div>

        <main className="ae-main">
          <div className="ae-head">
            <div>
              <h1>Bandeja de solicitudes</h1>
              <p className="ae-sub">{filas.length} solicitudes · {almacen}</p>
            </div>
            <div className="ae-tabs">
              {[
                ['Enviada', 'Enviadas'],
                ['Aprobada', 'Aprobadas'],
                ['Rechazada', 'Rechazadas']
              ].map(([valor, texto]) => (
                <button
                  key={valor}
                  type="button"
                  className={filtroEstado === valor ? 'activo' : ''}
                  onClick={() => {
                    setFiltroEstado(valor)
                    setPagina(1)
                  }}
                >
                  {texto} {conteo(valor)}
                </button>
              ))}
            </div>
          </div>
          <br />    
          {deudores.cantidad > 0 && (
            <div className="ae-alerta" role="alert">
              <strong>Aviso de deuda pendiente.</strong> {deudores.cantidad}{' '}
              {deudores.cantidad === 1 ? 'solicitante de esta bandeja tiene' : 'solicitantes de esta bandeja tienen'}{' '}
              penalidades sin regularizar por <span className="ae-mono">{soles(deudores.total)}</span> en total. Sus filas
              están marcadas con el indicador de deuda.
            </div>
          )}
          <br />
          {carga.cargando && !carga.cargado && <p role="status">Cargando solicitudes…</p>}
          {carga.error && (
            <p role="alert" className="ae-alerta">
              {carga.error}{' '}
              <button type="button" className="ae-link" onClick={() => recargarPrestamos().catch(() => {})}>Reintentar</button>
            </p>
          )}
          {error && !modal && <p role="alert" className="ae-alerta">{error}</p>}
          {aviso && <p role="status">{aviso}</p>}
          <FiltrosSolicitudes
            filtroEquipo={filtroEquipo}
            setFiltroEquipo={setFiltroEquipo}
            fechaDesde={fechaDesde}
            setFechaDesde={setFechaDesde}
            fechaHasta={fechaHasta}
            setFechaHasta={setFechaHasta}
            filtroEstado={filtroEstado}
            setFiltroEstado={setFiltroEstado}
            filtroCategoria={filtroCategoria}
            setFiltroCategoria={setFiltroCategoria}
            busqueda={busqueda}
            setBusqueda={setBusqueda}
            setPagina={setPagina}
            productos={PRODUCTOS}
            categorias={CATEGORIAS}
          />

          <TablaSolicitudes
            pagVisibles={pagVisibles}
            visibles={visibles}
            paginaActual={paginaActual}
            totalPaginas={totalPaginas}
            setPagina={setPagina}
            alAprobar={alAprobar}
            alRechazar={alRechazar}
            irARegistrarEntrega={irARegistrarEntrega}
            setModal={setModal}
          />
        </main>
      </div>

      <FooterEncargado />

      {/* ---------- Modales ---------- */}
      {modal && (
        <ModalSolicitud
          modal={modal}
          cerrar={cerrar}
          unidadElegida={unidadElegida}
          setUnidadElegida={setUnidadElegida}
          confirmarAprobacion={confirmarAprobacion}
          alRechazar={alRechazar}
          error={error}
          errorDetalle={errorDetalle}
          confirmarPropuesta={confirmarPropuesta}
          motivoRechazo={motivoRechazo}
          setMotivoRechazo={setMotivoRechazo}
          detalleRechazo={detalleRechazo}
          setDetalleRechazo={setDetalleRechazo}
          confirmarRechazo={confirmarRechazo}
          autorizacion={autorizacion}
          setAutorizacion={setAutorizacion}
          enviando={enviando}
        />
      )}
    </div>
  )
}
