import { usePrestamos } from '../../prestamos/hooks/usePrestamos'
import { almacenDeSesion } from '../../cuentas/services/cuentas'
import TablaSolicitudes from '../components/TablaSolicitudes'
import FiltrosSolicitudes from '../components/FiltrosSolicitudes'
import ModalSolicitud from '../components/ModalSolicitud'
// src/modulos/aprobaciones/pages/AprobacionEntrega.jsx
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAprobaciones } from '../hooks/useAprobaciones'
import { desdeDe, hastaDe, equipoDe, motivoDe, soles, buscarProducto, unidadesLibres, proponerFechas, deudaEstudiante, MOTIVOS_RECHAZO } from '../services/Aprobaciones'
import { obtenerCuenta } from '../../cuentas/services/cuentas'
import { PRODUCTOS, CATEGORIAS } from '../../catalogo/services/Producto'
import HeaderEncargado from '../../../shared/layout/Header/Header-Encargado'
import Operacion from '../../../shared/layout/Operacion'
import FooterEncargado from '../../../shared/layout/Footer/Footer-Encargado'
import './AprobacionEntrega.css'

const POR_PAGINA = 7
/* ---------- Utilidades ---------- */

/* ---------- Componente ---------- */

export default function AprobacionEntrega() {
  const almacen = almacenDeSesion()
  const navigate = useNavigate()
  const { obtenerPrestamoDeSolicitud } = usePrestamos()
  const { solicitudes, aprobar, rechazar, reprogramar } = useAprobaciones()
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


  // Solo solicitudes de usuarios registrados (existen en Cuentas)
  const filas = solicitudes
        .map((s) => {
          const cuenta = obtenerCuenta(s.correo || '')
          if (!cuenta) return null
          return { s, cuenta, producto: buscarProducto(s), deuda: deudaEstudiante(cuenta), prestamo: obtenerPrestamoDeSolicitud(s.codigo) }
        })
        .filter(Boolean)
        .sort((a, b) => String(b.s.creada || b.s.fecha).localeCompare(String(a.s.creada || a.s.fecha)))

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

  const alAprobar = (fila) => {
    setError('')
    setAviso('')
    try {
      const actual = buscarProducto(fila.s)
      const cuenta = obtenerCuenta(fila.s.correo)
      const deuda = deudaEstudiante(cuenta)
      const libres = unidadesLibres(actual, desdeDe(fila.s), hastaDe(fila.s), solicitudes, fila.s.codigo)
      const tipo = deuda || libres.length === 0 ? 'bloqueo' : 'aprobar'
      const propuesta = tipo === 'bloqueo' ? proponerFechas(fila.s) : null
      setUnidadElegida(libres[0]?.codigo || '')
      setModal({ tipo, fila: { ...fila, producto: actual, deuda }, libres, propuesta })
    } catch (fallo) {
      setError(fallo.message)
    }
  }

  const alRechazar = (fila) => {
    setError('')
    setErrorDetalle('')
    setMotivoRechazo(fila.deuda ? 'Penalidad pendiente' : MOTIVOS_RECHAZO[1])
    setDetalleRechazo('')
    setModal({ tipo: 'rechazar', fila })
  }

  const confirmarAprobacion = () => {
    if (!unidadElegida) { setError('Selecciona una unidad para aprobar.'); return }
    const resultado = aprobar(modal.fila.s.codigo, unidadElegida)
    if (!resultado.ok) { setError(resultado.motivo); return }
    cerrar()
    setError('')
    setAviso('Solicitud aprobada. Ya puedes registrar la entrega.')
    setFiltroEstado('Aprobada')
  }

  const confirmarRechazo = () => {
    if (motivoRechazo === 'Otro' && !detalleRechazo.trim()) {
      setErrorDetalle('Describe el motivo del rechazo.')
      return
    }
    const resultado = rechazar(modal.fila.s.codigo, motivoRechazo, detalleRechazo)
    if (!resultado.ok) { setError(resultado.motivo); return }
    cerrar()
    setError('')
    setAviso('Solicitud rechazada. El estudiante puede consultar el motivo.')
    setFiltroEstado('Rechazada')
  }

  const confirmarPropuesta = () => {
    const resultado = reprogramar(modal.fila.s.codigo, modal.propuesta)
    if (!resultado.ok) { setError(resultado.motivo); return }
    cerrar()
    setError('')
    setAviso('Nuevas fechas guardadas. El estudiante puede consultarlas en Mis solicitudes. La solicitud sigue pendiente de aprobación.')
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

  const irARegistrarEntrega = (fila) => navigate(`/encargado/registro-entrega?codigo=${encodeURIComponent((fila.s.prestamo || fila.prestamo?.codigo || ''))}`)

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
          {error && <p role="alert" className="ae-alerta">{error}</p>}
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
        />
      )}
    </div>
  )
}
