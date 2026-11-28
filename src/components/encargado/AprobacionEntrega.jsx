import ModalSolicitud from './ModalSolicitud'
// src/pages/AprobacionEntrega.jsx
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAprobaciones } from '../../context/aprobaciones/AprobacionesContext'
import { claveDe, desdeDe, hastaDe, equipoDe, motivoDe, fmt, sumarDias, soles, buscarProducto, antiguedad, unidadesLibres } from '../../data/Aprobaciones'
import { obtenerCuenta } from '../../data/cuentas'
import { PRODUCTOS, CATEGORIAS, obtenerProducto } from '../../data/Producto'
import HeaderEncargado from '../Header/Header-Encargado'
import Operacion from '../Extra/Operacion'
import FooterEncargado from '../Footer/Footer-Encargado'
import './AprobacionEntrega.css'

const POR_PAGINA = 7
const DIAS_PROPUESTA = 5

const MOTIVOS_RECHAZO = [
  'Penalidad pendiente',
  'Sin unidades disponibles',
  'Equipo en mantenimiento',
  'Datos incompletos',
  'Otro'
]

/* ---------- Utilidades ---------- */

/* ---------- Componente ---------- */

export default function AprobacionEntrega() {
  const navigate = useNavigate()
  const { error, solicitudes, guardarCambios, crearPrestamo, obtenerTodasLasSolicitudes } = useAprobaciones()
  const [filtroEquipo, setFiltroEquipo] = useState('todos')
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState('')
  const [aviso, setAviso] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('Enviada')
  const [filtroCategoria, setFiltroCategoria] = useState('todas')
  const [busqueda, setBusqueda] = useState('')
  const [pagina, setPagina] = useState(1)
  const [modal, setModal] = useState(null) // { tipo, fila }
  const [unidadElegida, setUnidadElegida] = useState('')
  const [motivoRechazo, setMotivoRechazo] = useState(MOTIVOS_RECHAZO[0])
  const [detalleRechazo, setDetalleRechazo] = useState('')


  // Solo solicitudes de usuarios registrados (existen en Cuentas)
  const filas = useMemo(
    () =>
      solicitudes
        .map((s) => {
          const cuenta = obtenerCuenta(s.correo || '')
          if (!cuenta) return null
          return { s, cuenta, producto: buscarProducto(s), deuda: cuenta.deuda || null }
        })
        .filter(Boolean)
        .sort((a, b) => String(b.s.creada || b.s.fecha).localeCompare(String(a.s.creada || a.s.fecha))),
    [solicitudes]
  )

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
    const texto = `${cuenta.nombres} ${cuenta.apellidos} ${cuenta.carrera} ${equipoDe(s)} ${motivoDe(s)} ${s.curso || s.cursoAsociado || ''} ${s.codigo}`
    return texto.toLowerCase().includes(q)
  })

  const totalPaginas = Math.max(1, Math.ceil(visibles.length / POR_PAGINA))
  const paginaActual = Math.min(pagina, totalPaginas)
  const pagVisibles = visibles.slice((paginaActual - 1) * POR_PAGINA, paginaActual * POR_PAGINA)

  /* ----- Acciones ----- */

  const cerrar = () => setModal(null)

  const alAprobar = (fila) => {
    const desde = desdeDe(fila.s)
    const hasta = hastaDe(fila.s)
    const libres = unidadesLibres(fila.producto, desde, hasta, solicitudes, fila.s.codigo)
    const tipo = fila.deuda || libres.length === 0 ? 'bloqueo' : 'aprobar'
    setUnidadElegida(libres[0]?.codigo || '')
    setModal({ tipo, fila, libres })
  }

  const alRechazar = (fila) => {
    setMotivoRechazo(fila.deuda ? 'Penalidad pendiente' : MOTIVOS_RECHAZO[1])
    setDetalleRechazo('')
    setModal({ tipo: 'rechazar', fila })
  }

  const confirmarAprobacion = () => {
    if (!unidadElegida) return
    const { s, cuenta, producto } = modal.fila
    const actual = obtenerProducto(producto?.id)
    const libres = unidadesLibres(actual, desdeDe(s), hastaDe(s), obtenerTodasLasSolicitudes(), s.codigo)
    if (!libres.some((u) => u.codigo === unidadElegida)) {
      setUnidadElegida(libres[0]?.codigo || '')
      setModal({ ...modal, tipo: libres.length ? 'aprobar' : 'bloqueo', libres, unidadCambio: true, fila: { ...modal.fila, producto: actual } })
      return
    }
    const resultado = crearPrestamo({
      solicitud: s.codigo,
      correo: cuenta.correo,
      productoId: producto?.id ?? null,
      equipo: equipoDe(s) || producto?.nombre || '',
      unidad: unidadElegida,
      desde: desdeDe(s),
      hasta: hastaDe(s)
    })
    if (!resultado.ok) return
    const { prestamo } = resultado
    if (!guardarCambios(s.codigo, { estado: 'Aprobada', unidad: unidadElegida, prestamo: prestamo.codigo })) return
    cerrar()
    setAviso('Solicitud aprobada. Ya puedes registrar la entrega.')
    setFiltroEstado('Aprobada')
  }

  const confirmarRechazo = () => {
    const detalle = detalleRechazo.trim()
    const guardado = guardarCambios(modal.fila.s.codigo, {
      estado: 'Rechazada',
      motivoRechazo: detalle ? `${motivoRechazo}: ${detalle}` : motivoRechazo
    })
    if (!guardado) return
    cerrar()
    setAviso('Solicitud rechazada. El estudiante puede consultar el motivo.')
    setFiltroEstado('Rechazada')
  }

  // Posponer: propone un rango de 5 días y reprograma la solicitud
  const propuestaDe = (fila) => {
    const desde = desdeDe(fila.s)
    const liberacion = fila.producto?.proximaLiberacion
    const inicio = liberacion && liberacion > desde ? liberacion : sumarDias(desde || new Date().toISOString().slice(0, 10), 1)
    return { inicio, fin: sumarDias(inicio, DIAS_PROPUESTA) }
  }

  const confirmarPropuesta = () => {
    const { inicio, fin } = propuestaDe(modal.fila)
    const s = modal.fila.s
    if (!guardarCambios(s.codigo, {
      [claveDe(s, ['fechaInicio', 'desde', 'inicio'], 'fechaInicio')]: inicio,
      [claveDe(s, ['fechaFin', 'hasta', 'fin'], 'fechaFin')]: fin,
      reprogramada: true
    })) return
    cerrar()
  }

  const irARegistrarEntrega = (fila) => navigate(`/encargado/registro-entrega?codigo=${encodeURIComponent(fila.s.prestamo)}`)

  /* ----- Render ----- */

  return (
    <div className="ae-app">
      <HeaderEncargado />

      <div className="ae-body">
        <div className="ae-side">
          <Operacion />
        </div>

        <main className="ae-main">
          <div className="ae-head">
            <div>
              <h1>Bandeja de solicitudes</h1>
              <p className="ae-sub">{filas.length} solicitudes · Almacén H-102</p>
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
          <div className="ae-filtros">
            <label>Equipo:
              <select value={filtroEquipo} onChange={(e) => { setFiltroEquipo(e.target.value); setPagina(1) }}>
                <option value="todos">Todos</option>
                {PRODUCTOS.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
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
                {CATEGORIAS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
            <input
              type="search"
              placeholder="Buscar por estudiante, curso o equipo"
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value)
                setPagina(1)
              }}
            />
          </div>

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
                        <span className={`ae-chip ${s.estado.toLowerCase()}`}>{s.estado}</span>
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
                        {s.estado === 'Entregada' && <span className="ae-meta ae-mono">{s.prestamo || s.unidad}</span>}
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
        </main>
      </div>

      <FooterEncargado />

      {/* ---------- Modales ---------- */}
      {modal && <ModalSolicitud modal={modal} cerrar={cerrar} unidadElegida={unidadElegida} setUnidadElegida={setUnidadElegida} confirmarAprobacion={confirmarAprobacion} alRechazar={alRechazar} propuestaDe={propuestaDe} confirmarPropuesta={confirmarPropuesta} motivoRechazo={motivoRechazo} setMotivoRechazo={setMotivoRechazo} detalleRechazo={detalleRechazo} setDetalleRechazo={setDetalleRechazo} confirmarRechazo={confirmarRechazo} />}
    </div>
  )
}
