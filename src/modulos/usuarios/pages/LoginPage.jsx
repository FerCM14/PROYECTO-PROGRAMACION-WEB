import { guardarDato, eliminarDato } from '../../../shared/utils/almacenamiento'
import './LoginPage.css'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import HeaderVisitante from '../../../layout/Header/Header-Visitante'
import FooterEstudiante from '../../../layout/Footer/Footer-Estudiante'
import { useUsuario } from '../hooks/useUsuario'
import { useEquipo } from '../../equipos/hooks/useEquipo'

const DOMINIO = '@aloe.ulima.edu.pe o @ulima.edu.pe'
const REGEX_CORREO = /^[^\s@]+@(?:aloe\.)?ulima\.edu\.pe$/i
const CLAVE_CORREO_RECORDADO = 'correoRecordado'

function leerCorreoRecordado() {
  try {
    return localStorage.getItem(CLAVE_CORREO_RECORDADO) || ''
  } catch {
    return ''
  }
}

function validar(correo, contrasena) {
  const errores = {}

  if (!correo.trim()) {
    errores.correo = 'Ingresa tu correo institucional.'
  } else if (!REGEX_CORREO.test(correo.trim())) {
    errores.correo = `Debe terminar en ${DOMINIO}`
  }

  if (!contrasena) {
    errores.contrasena = 'Ingresa tu contraseña.'
  }

  return errores
}

/* ---------- Estados implementados como funciones ---------- */

// Estado: correo o contraseña incorrectos (cuenta no registrada)
function EstadoCredenciales({ onRegistro }) {
  return (
    <div className="login-alerta" role="alert">
      Correo o contraseña incorrectos. Si aún no tienes cuenta,{' '}
      <button type="button" className="login-enlace-alerta" onClick={onRegistro}>
        créala aquí
      </button>
      .
    </div>
  )
}

// Estado: sin conexión con el API o error del servidor
function EstadoError({ mensaje }) {
  return (
    <div className="login-alerta" role="alert">
      {mensaje || 'No se pudo iniciar sesión. Inténtalo de nuevo en unos minutos.'}
    </div>
  )
}

// Estado: cuenta bloqueada por deuda (puede entrar, pero no solicitar)
function EstadoDeuda({ deuda }) {
  return (
    <>
      <div className="login-alerta" role="alert">
        Cuenta bloqueada: penalidad pendiente de{' '}
        <strong>S/ {Number(deuda.monto).toFixed(2)}</strong> por el préstamo{' '}
        <strong>{deuda.prestamo}</strong>.
      </div>
      <p className="login-nota">
        Puedes ingresar para ver tu historial, pero no solicitarás equipos
        hasta regularizar en Tesorería.
      </p>
    </>
  )
}

/* ---------- Página ---------- */

function destinoTrasLogin(rol, desde, obtenerProducto) {
  if (rol === 'encargado') return '/encargado/inventario'
  if (rol !== 'estudiante' || typeof desde !== 'string') return '/cuenta'

  const coincidencia = /^\/(?:equipo|visitante\/cata|catalogo)\/([0-9]+)$/.exec(desde)
  const producto = coincidencia && obtenerProducto(coincidencia[1])
  return producto ? `/catalogo/${producto.id}` : '/cuenta'
}

function LoginPage() {
  const { obtenerProducto } = useEquipo()
  const { iniciarSesion } = useUsuario()
  const navigate = useNavigate()
  const { state } = useLocation()

  const [correo, setCorreo] = useState(leerCorreoRecordado)
  const [contrasena, setContrasena] = useState('')
  const [recordar, setRecordar] = useState(() => leerCorreoRecordado() !== '')
  const [errores, setErrores] = useState({})
  const [estado, setEstado] = useState(null) // null | 'credenciales' | 'error' | 'deuda'
  const [cargando, setCargando] = useState(false)
  const [deuda, setDeuda] = useState(null)
  const [bloqueo, setBloqueo] = useState(null)
  const [mensajeError, setMensajeError] = useState('')

  const manejarCorreo = (e) => {
    setCorreo(e.target.value)
    setEstado(null)
    if (errores.correo) setErrores({ ...errores, correo: undefined })
  }

  const manejarContrasena = (e) => {
    setContrasena(e.target.value)
    setEstado(null)
    if (errores.contrasena) setErrores({ ...errores, contrasena: undefined })
  }

  const manejarSubmit = async (e) => {
    e.preventDefault()
    if (cargando) return
    setEstado(null)

    const nuevosErrores = validar(correo, contrasena)
    setErrores(nuevosErrores)

    if (Object.keys(nuevosErrores).length > 0) return

    setCargando(true)

    {
      try {
        const respuesta = await iniciarSesion(correo, contrasena) // POST /auth/login

        if (!respuesta.ok) {
          setCargando(false)
          if (respuesta.motivo === 'bloqueada') { setBloqueo(respuesta); setEstado('bloqueada') }
          else if (respuesta.motivo === 'pendiente') setEstado('pendiente')
          else setEstado('credenciales')
          return
        }

        try {
          if (recordar) {
            guardarDato(CLAVE_CORREO_RECORDADO, correo.trim().toLowerCase())
          } else {
            eliminarDato(CLAVE_CORREO_RECORDADO)
          }
        } catch {
          // sin almacenamiento: se ignora
        }

        if (respuesta.cuenta.deuda) {
          setDeuda(respuesta.cuenta.deuda)
          setCargando(false)
          setEstado('deuda')
          return
        }

        navigate(destinoTrasLogin(respuesta.cuenta.rol, state?.desde, obtenerProducto), { replace: true })
      } catch (error) {
        console.error('Error al iniciar sesión:', error)
        setCargando(false)
        setMensajeError(error?.message || '')
        setEstado('error')
      }
    }
  }

  return (
    <>
      <HeaderVisitante />

      <main className="login-main">
        <form className="login-card" onSubmit={manejarSubmit} noValidate>
          <h1>Inicia sesión</h1>
          <button type="button" className="login-registro-encargado" onClick={() => navigate('/registroencargado')}>Registrar encargado</button>
          <p className="login-subtitulo">
            Usa tu correo institucional para solicitar y seguir tus préstamos.
          </p>
          
          {estado === 'credenciales' && (
            <EstadoCredenciales onRegistro={() => navigate('/register')} />
          )}

          {estado === 'error' && <EstadoError mensaje={mensajeError} />}
          {estado === 'bloqueada' && <div className="login-alerta" role="alert"><strong>Cuenta bloqueada.</strong><p>Motivo: {bloqueo?.razon}</p>{bloqueo?.detalle && <p>{bloqueo.detalle}</p>}</div>}
          {estado === 'pendiente' && (
              <div className="login-alerta" role="alert">
              <strong>Cuenta pendiente de aprobación.</strong>
                <p>
                Tu cuenta de encargado aún no ha sido aprobada por el jefe de laboratorio.
                Podrás ingresar cuando sea aprobada.
                </p>
              </div>
          )}
          {estado === 'deuda' && <EstadoDeuda deuda={deuda} />}

          <div className="login-campo">
            <label htmlFor="correo">Correo institucional</label>
            <input
              id="correo"
              name="correo"
              type="email"
              autoComplete="username"
              placeholder={`tucorreo${DOMINIO}`}
              value={correo}
              onChange={manejarCorreo}
              disabled={cargando}
              className={errores.correo ? 'login-input-error' : ''}
            />
            {errores.correo && <p className="login-error">{errores.correo}</p>}
          </div>

          <div className="login-campo">
            <label htmlFor="contrasena">Contraseña</label>
            <input
              id="contrasena"
              name="contrasena"
              type="password"
              autoComplete="current-password"
              value={contrasena}
              onChange={manejarContrasena}
              disabled={cargando}
              className={errores.contrasena ? 'login-input-error' : ''}
            />
            {errores.contrasena && (
              <p className="login-error">{errores.contrasena}</p>
            )}
          </div>

          <div className="login-extra">
            <label className="login-check">
              <input
                type="checkbox"
                checked={recordar}
                onChange={(e) => setRecordar(e.target.checked)}
                disabled={cargando}
              />
              <span>Recordarme</span>
            </label>

            <button
              type="button"
              className="login-enlace"
              onClick={() => navigate('/recuperar')}
              disabled={cargando}
            >
              ¿Olvidaste tu contraseña?
            </button>
          </div>

          {estado === 'deuda' ? (
            <button
              type="button"
              className="login-btn"
              onClick={() => navigate('/cuenta')}
            >
              Continuar a mi cuenta
            </button>
          ) : (
            <button type="submit" className="login-btn" disabled={cargando}>
              {cargando ? 'Ingresando...' : 'Ingresar'}
            </button>
          )}

          <p className="login-pie">
            ¿No tienes cuenta?{' '}
            <button
              type="button"
              className="login-enlace"
              onClick={() => navigate('/register')}
              disabled={cargando}
            >
              Crear cuenta
            </button>
          </p>
        </form>
      </main>

      <FooterEstudiante />
    </>
  )
}

export default LoginPage
