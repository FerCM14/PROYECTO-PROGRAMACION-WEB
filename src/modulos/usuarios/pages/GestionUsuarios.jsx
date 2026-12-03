import { useState } from 'react'
import { Link } from 'react-router-dom'
import HeaderEncargado from '../../../layout/Header/Header-Encargado'
import FooterEncargado from '../../../layout/Footer/Footer-Encargado'
import Operacion from '../../../layout/Operacion'
import { useActualizacion } from '../../../shared/hooks/useActualizacion'
import './GestionUsuarios.css'
import { useUsuario } from '../hooks/useUsuario'
import { useReportes } from '../../reportes/hooks/useReportes'

const POR_PAGINA = 9
const COLUMNAS = ['Usuario', 'Carrera', 'Préstamos', 'Retrasos', 'Deuda', 'Estado', 'Acción']
const ESTADOS = ['Habilitado', 'Con deuda', 'Bloqueado']
const MOTIVO_INICIAL = 'Penalidad sin regularizar'

function claseEstado(usuario) {
  if (usuario.bloqueada) return 'bloqueado'
  if (usuario.estado === 'Con deuda') return 'deuda'
  return 'habilitado'
}

export default function GestionUsuarios() {
  const { usuariosConResumen } = useReportes()
  const { bloquearCuenta, desbloquearCuenta, obtenerEncargadosPendientes, aprobarEncargado } = useUsuario()
  const [aprobando, setAprobando] = useState(null)
  useActualizacion()
  const [, actualizar] = useState(0)
  const [busqueda, setBusqueda] = useState('')
  const [carrera, setCarrera] = useState('')
  const [estado, setEstado] = useState('')
  const [pagina, setPagina] = useState(1)
  const [modal, setModal] = useState(null)
  const [motivo, setMotivo] = useState(MOTIVO_INICIAL)
  const [detalle, setDetalle] = useState('')
  const [mensaje, setMensaje] = useState(null)

  const usuarios = usuariosConResumen()
  const filtrados = usuarios.filter((u) =>
    (!carrera || u.carrera === carrera) &&
    (!estado || u.estado === estado) &&
    `${u.nombres} ${u.apellidos} ${u.correo}`.toLowerCase().includes(busqueda.toLowerCase())
  )
  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA))
  const actual = Math.min(pagina, paginas)
  const visibles = filtrados.slice((actual - 1) * POR_PAGINA, actual * POR_PAGINA)
  const carreras = [...new Set(usuarios.map((u) => u.carrera).filter(Boolean))]
  const pendientes = obtenerEncargadosPendientes()
  const NO_DISPONIBLE = 'El bloqueo de cuentas no está disponible en esta versión (fuera de HU-1 a HU-4).'

  // HU-1: PUT /usuarios/:id/aprobar
  async function aprobar(encargado) {
    setAprobando(encargado.id)
    try {
      const resultado = await aprobarEncargado(encargado.id)
      setMensaje(resultado.ok
        ? { texto: `Encargado ${encargado.nombres} ${encargado.apellidos} aprobado. Ya puede iniciar sesión.` }
        : { error: true, texto: resultado.mensaje || 'No se pudo aprobar al encargado.' })
    } catch (error) {
      setMensaje({ error: true, texto: error?.message || 'No se pudo aprobar al encargado.' })
    } finally {
      setAprobando(null)
    }
  }

  function bloquear(e) {
    e.preventDefault()
    const resultado = bloquearCuenta(modal.correo, motivo, detalle)
    if (!resultado.ok) {
      setMensaje({
        error: true,
        texto: resultado.motivo === 'prestamo-pendiente'
          ? 'No pudimos bloquear la cuenta: la estudiante tiene un préstamo entregado sin devolver. Registra primero la devolución.'
          : resultado.motivo === 'no-disponible' ? NO_DISPONIBLE : 'No se pudo bloquear la cuenta.'
      })
      setModal(null)
      return
    }
    setMensaje({ texto: 'Cuenta bloqueada. Se notificó a la estudiante y se registró el motivo en su historial.' })
    setModal(null)
    actualizar((v) => v + 1)
  }

  function desbloquear(u) {
    const resultado = desbloquearCuenta(u.correo)
    setMensaje({
      error: !resultado.ok,
      texto: resultado.ok ? 'Cuenta desbloqueada. Estado: Habilitado.' : resultado.motivo === 'no-disponible' ? NO_DISPONIBLE : 'No se pudo desbloquear la cuenta.'
    })
    actualizar((v) => v + 1)
  }

  function abrirBloqueo(u) {
    setModal(u)
    setDetalle('')
    setMotivo(MOTIVO_INICIAL)
  }

  return (
    <div className="gu-pagina">
      <HeaderEncargado />
      <div className="gu-cuerpo">
        <aside>
          <Operacion activo="usuarios" />
        </aside>

        <main className="gu-main">
          <h1>Gestión de usuarios</h1>
          <p>
            {usuarios.length} estudiantes · {usuarios.filter((u) => u.estado === 'Con deuda').length} con deuda ·{' '}
            {usuarios.filter((u) => u.bloqueada).length} bloqueados
          </p>

          <div className="gu-filtros">
            <select
              aria-label="Carrera"
              value={carrera}
              onChange={(e) => { setCarrera(e.target.value); setPagina(1) }}
            >
              <option value="">Carrera: todas</option>
              {carreras.map((c) => <option key={c}>{c}</option>)}
            </select>

            <select
              aria-label="Estado"
              value={estado}
              onChange={(e) => { setEstado(e.target.value); setPagina(1) }}
            >
              <option value="">Estado: todos</option>
              {ESTADOS.map((e) => <option key={e}>{e}</option>)}
            </select>

            <input
              aria-label="Buscar usuario"
              placeholder="Buscar por nombre, código o correo"
              value={busqueda}
              onChange={(e) => { setBusqueda(e.target.value); setPagina(1) }}
            />
          </div>

          {mensaje && (
            <p role={mensaje.error ? 'alert' : 'status'} className={`gu-aviso ${mensaje.error ? 'gu-error' : ''}`}>
              {mensaje.texto}
            </p>
          )}

          {pendientes.length > 0 && (
            <section className="gu-tabla" aria-labelledby="gu-pendientes">
              <h2 id="gu-pendientes">Encargados pendientes de aprobación ({pendientes.length})</h2>
              <table>
                <thead>
                  <tr>
                    <th>Encargado</th>
                    <th>Almacén</th>
                    <th>Anexo</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {pendientes.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <strong>{e.nombres} {e.apellidos}</strong>
                        <small>{e.correo}</small>
                      </td>
                      <td>{e.almacen || '—'}</td>
                      <td>{e.anexo || '—'}</td>
                      <td>
                        <div className="gu-acciones">
                          <button type="button" onClick={() => aprobar(e)} disabled={aprobando === e.id}>
                            {aprobando === e.id ? 'Aprobando...' : 'Aprobar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          <div className="gu-tabla">
            <table>
              <thead>
                <tr>
                  {COLUMNAS.map((c) => <th key={c}>{c}</th>)}
                </tr>
              </thead>
              <tbody>
                {visibles.map((u) => (
                  <tr key={u.correo} className={u.estado === 'Habilitado' ? '' : 'gu-observado'}>
                    <td>
                      <strong>{u.nombres} {u.apellidos}</strong>
                      <small>{u.codigo}</small>
                    </td>
                    <td>{u.carrera}</td>
                    <td>{u.prestamos}</td>
                    <td>{u.retrasos}</td>
                    <td>{u.estado === 'Habilitado' ? '—' : `S/ ${u.monto.toFixed(2)}`}</td>
                    <td>
                      <button
                        type="button"
                        className={`gu-estado gu-estado--${claseEstado(u)}`}
                        onClick={() => setEstado(u.estado)}
                      >
                        {u.estado}
                      </button>
                    </td>
                    <td>
                      <div className="gu-acciones">
                        <button type="button" onClick={() => abrirBloqueo(u)} disabled={u.bloqueada}>
                          Bloquear cuenta
                        </button>
                        <button type="button" onClick={() => desbloquear(u)} disabled={u.estado === 'Habilitado'}>
                          Desbloquear
                        </button>
                        <Link to={`/encargado/historial?correo=${encodeURIComponent(u.correo)}`}>Ver historial</Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {!filtrados.length && <p>No hay usuarios que coincidan.</p>}

            <div className="gu-paginacion">
              <span>
                {filtrados.length
                  ? `Mostrando ${(actual - 1) * POR_PAGINA + 1} a ${Math.min(actual * POR_PAGINA, filtrados.length)} de ${filtrados.length} usuarios`
                  : '0 usuarios'}
              </span>
              <button type="button" disabled={actual <= 1} onClick={() => setPagina(actual - 1)}>
                Anterior
              </button>
              <span>{actual} / {paginas}</span>
              <button type="button" disabled={actual >= paginas} onClick={() => setPagina(actual + 1)}>
                Siguiente
              </button>
            </div>
          </div>

          {modal && (
            <div className="gu-fondo" onKeyDown={(e) => e.key === 'Escape' && setModal(null)}>
              <form
                className="gu-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="gu-titulo"
                onSubmit={bloquear}
              >
                <h2 id="gu-titulo">Bloquear cuenta</h2>
                <p>{modal.nombres} {modal.apellidos} · {modal.codigo}</p>

                <label>
                  Motivo *
                  <select autoFocus required value={motivo} onChange={(e) => setMotivo(e.target.value)}>
                    <option>Penalidad sin regularizar</option>
                    <option>Incumplimiento de las normas</option>
                    <option>Otro motivo</option>
                  </select>
                </label>

                <label>
                  Detalle
                  <textarea value={detalle} onChange={(e) => setDetalle(e.target.value)} />
                </label>

                <p className="gu-aviso gu-error">
                  Al bloquear, la estudiante no podrá iniciar sesión, solicitar ni reservar equipos. Sus reservas activas
                  quedarán canceladas.
                </p>

                <div className="gu-acciones">
                  <button type="button" onClick={() => setModal(null)}>Cancelar</button>
                  <button className="gu-bloquear" type="submit">Bloquear cuenta</button>
                </div>
              </form>
            </div>
          )}
        </main>
      </div>
      <FooterEncargado />
    </div>
  )
}
