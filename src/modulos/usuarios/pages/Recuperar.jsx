import './Recuperar.css'
import { Fragment, useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import HeaderVisitante from '../../../layout/Header/Header-Visitante'
import FooterEstudiante from '../../../layout/Footer/Footer-Estudiante'
import { useUsuario } from '../hooks/useUsuario'

// HU-1 · Recuperación con código temporal del API:
// 1) POST /auth/recuperar → 2) ingresar el código de 6 dígitos → 3) POST /auth/recuperar/confirmar.
// El API responde igual exista o no la cuenta (no revela qué correos están registrados).
// Sin servicio de correo, en desarrollo el API devuelve el código (codigoDesarrollo) y se muestra aquí.

const DOMINIO = '@aloe.ulima.edu.pe'
const REGEX_CORREO = /^[^\s@]+@(?:aloe\.)?ulima\.edu\.pe$/i
const REGEX_CODIGO = /^\d{6}$/

// Segundos que el usuario debe esperar para poder pedir otro código
const ESPERA_REENVIO = 45

const PASOS = [1, 2, 3]

function formatearTiempo(total) {
  const minutos = String(Math.floor(total / 60)).padStart(2, '0')
  const segundos = String(total % 60).padStart(2, '0')
  return `${minutos}:${segundos}`
}

function cumpleRequisitos(clave) {
  return clave.length >= 8 && /[A-Z]/.test(clave) && /[0-9]/.test(clave)
}

function evaluarSeguridad(clave) {
  if (!clave) return { nivel: 'vacio', etiqueta: '', porcentaje: 0 }

  const puntos = [
    clave.length >= 8,
    clave.length >= 12,
    /[A-Z]/.test(clave),
    /[a-z]/.test(clave),
    /[0-9]/.test(clave),
    /[^A-Za-z0-9]/.test(clave)
  ].filter(Boolean).length

  if (puntos <= 2) return { nivel: 'debil', etiqueta: 'Débil', porcentaje: 33 }
  if (puntos <= 4) return { nivel: 'media', etiqueta: 'Media', porcentaje: 66 }
  return { nivel: 'segura', etiqueta: 'Segura', porcentaje: 100 }
}

/* ---------- Indicador de pasos (solo decoración, no son botones) ---------- */

function Pasos({ actual }) {
  return (
    <div className="recuperar-pasos" aria-label={`Paso ${actual} de 3`}>
      {PASOS.map((numero, indice) => {
        const clasePaso =
          numero === actual
            ? 'recuperar-paso recuperar-paso-activo'
            : numero < actual
              ? 'recuperar-paso recuperar-paso-hecho'
              : 'recuperar-paso'

        return (
          <Fragment key={numero}>
            <span className={clasePaso}>{numero}</span>
            {indice < PASOS.length - 1 && (
              <span
                className={
                  numero < actual
                    ? 'recuperar-linea recuperar-linea-hecha'
                    : 'recuperar-linea'
                }
              />
            )}
          </Fragment>
        )
      })}
    </div>
  )
}

/* ---------- Estados implementados como funciones ---------- */

function EstadoAlerta({ mensaje }) {
  return (
    <div className="recuperar-alerta" role="alert">
      {mensaje}
    </div>
  )
}

// Paso 2: aviso de envío + reenvío con cuenta regresiva
function EstadoEnvio({ correo, segundos, onReenviar, enviando }) {
  return (
    <div className="recuperar-envio">
      <div className="recuperar-envio-icono">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M3 7l9 6 9-6" />
        </svg>
      </div>

      <h2>Ingresa tu código</h2>

      <p>
        Si <span className="recuperar-mono">{correo}</span> está registrado, se generó un
        código de 6 dígitos válido por 15 minutos.{' '}
        {segundos > 0 ? (
          <>
            Podrás pedir otro en{' '}
            <span className="recuperar-mono">{formatearTiempo(segundos)}</span>.
          </>
        ) : (
          <button type="button" className="recuperar-enlace" onClick={onReenviar} disabled={enviando}>
            Pedir otro código
          </button>
        )}
      </p>
    </div>
  )
}

// Paso 3: barra de seguridad que cambia según los caracteres
function EstadoSeguridad({ contrasena }) {
  const { nivel, etiqueta, porcentaje } = evaluarSeguridad(contrasena)

  return (
    <div className="recuperar-seguridad" aria-live="polite">
      <div className="recuperar-barra">
        <div
          className={`recuperar-barra-relleno recuperar-nivel-${nivel}`}
          style={{ width: `${porcentaje}%` }}
        />
      </div>
      <span className={`recuperar-etiqueta recuperar-texto-${nivel}`}>
        {etiqueta}
      </span>
    </div>
  )
}

// Paso 3: contraseña actualizada
function EstadoGuardada({ onLogin }) {
  return (
    <div className="recuperar-envio">
      <div className="recuperar-envio-icono recuperar-icono-exito">✓</div>
      <h2>Contraseña actualizada</h2>
      <p>
        Ya puedes iniciar sesión con tu nueva contraseña. Te llevaremos al
        inicio de sesión en unos segundos.
      </p>
      <button type="button" className="recuperar-btn" onClick={onLogin}>
        Ir a iniciar sesión
      </button>
    </div>
  )
}

/* ---------- Página ---------- */

function RecuperarContrasena() {
  const { solicitarRecuperacion, confirmarRecuperacion } = useUsuario()
  const navigate = useNavigate()

  const [paso, setPaso] = useState(1)
  const [correo, setCorreo] = useState('')
  const [errorCorreo, setErrorCorreo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [alerta, setAlerta] = useState('')

  const [segundos, setSegundos] = useState(ESPERA_REENVIO)
  const [envios, setEnvios] = useState(0)
  const [codigoDesarrollo, setCodigoDesarrollo] = useState('')

  const [codigo, setCodigo] = useState('')
  const [errorCodigo, setErrorCodigo] = useState('')

  const [contrasena, setContrasena] = useState('')
  const [errorContrasena, setErrorContrasena] = useState('')
  const [guardada, setGuardada] = useState(false)

  // Paso 2: cuenta regresiva para poder pedir otro código
  useEffect(() => {
    if (paso !== 2) return

    const intervalo = setInterval(
      () => setSegundos((s) => Math.max(s - 1, 0)),
      1000
    )
    return () => clearInterval(intervalo)
  }, [paso, envios])

  // Paso 3: tras guardar, lleva al login
  useEffect(() => {
    if (!guardada) return

    const temporizador = setTimeout(() => navigate('/login'), 3000)
    return () => clearTimeout(temporizador)
  }, [guardada, navigate])

  // POST /auth/recuperar (también para "Pedir otro código")
  const pedirCodigo = async (destino) => {
    setEnviando(true)
    setAlerta('')
    try {
      const respuesta = await solicitarRecuperacion(destino)
      setCodigoDesarrollo(respuesta.codigoDesarrollo)
      setCodigo('')
      setErrorCodigo('')
      setSegundos(ESPERA_REENVIO)
      setEnvios((n) => n + 1)
      setPaso(2)
    } catch (error) {
      setAlerta(error?.errores?.correo || error?.message || 'No se pudo generar el código. Inténtalo de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  const manejarCorreo = (e) => {
    setCorreo(e.target.value)
    setErrorCorreo('')
    setAlerta('')
  }

  const enviarCorreo = (e) => {
    e.preventDefault()
    if (enviando) return

    const limpio = correo.trim().toLowerCase()

    if (!limpio) {
      setErrorCorreo('Ingresa tu correo institucional.')
      return
    }

    if (!REGEX_CORREO.test(limpio)) {
      setErrorCorreo('Usa tu correo institucional (@aloe.ulima.edu.pe o @ulima.edu.pe)')
      return
    }

    setCorreo(limpio)
    pedirCodigo(limpio)
  }

  const continuarConCodigo = (e) => {
    e.preventDefault()
    if (!REGEX_CODIGO.test(codigo.trim())) {
      setErrorCodigo('El código tiene 6 dígitos.')
      return
    }
    setAlerta('')
    setPaso(3)
  }

  const manejarContrasena = (e) => {
    setContrasena(e.target.value)
    setErrorContrasena('')
    setAlerta('')
  }

  // POST /auth/recuperar/confirmar
  const guardarContrasena = async (e) => {
    e.preventDefault()
    if (enviando) return

    if (!cumpleRequisitos(contrasena)) {
      setErrorContrasena('Mínimo 8 caracteres, una mayúscula y un número.')
      return
    }

    setEnviando(true)
    try {
      const respuesta = await confirmarRecuperacion(correo, codigo, contrasena)

      if (respuesta.ok) {
        setGuardada(true)
      } else if (respuesta.errores?.codigo) {
        // Código inválido, vencido o sin intentos: se vuelve a pedir el código.
        setErrorCodigo(respuesta.errores.codigo)
        setPaso(2)
      } else if (respuesta.errores?.nueva) {
        setErrorContrasena(respuesta.errores.nueva)
      } else {
        setAlerta(respuesta.mensaje || 'No se pudo actualizar la contraseña. Inténtalo de nuevo.')
      }
    } catch (error) {
      console.error('Error al guardar la contraseña:', error)
      setAlerta(error?.message || 'No se pudo actualizar la contraseña. Inténtalo de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <>
      <HeaderVisitante />

      <main className="recuperar-main">
        <div className="recuperar-card">
          <Pasos actual={paso} />

          {paso === 1 && (
            <form onSubmit={enviarCorreo} noValidate>
              <h1>Recupera tu acceso</h1>
              <p className="recuperar-subtitulo">
                Te daremos un código de 6 dígitos para crear una contraseña nueva.
                El código expira en 15 minutos.
              </p>

              {alerta && <EstadoAlerta mensaje={alerta} />}

              <div className="recuperar-campo">
                <label htmlFor="correo">Correo institucional</label>
                <input
                  id="correo"
                  name="correo"
                  type="email"
                  autoComplete="username"
                  placeholder={`nombre${DOMINIO}`}
                  value={correo}
                  onChange={manejarCorreo}
                  disabled={enviando}
                  className={errorCorreo ? 'recuperar-input-error' : ''}
                />
                {errorCorreo && <p className="recuperar-error">{errorCorreo}</p>}
              </div>

              <button type="submit" className="recuperar-btn" disabled={enviando}>
                {enviando ? 'Enviando...' : 'Pedir código'}
              </button>

              <p className="recuperar-pie">
                <button
                  type="button"
                  className="recuperar-enlace"
                  onClick={() => navigate('/login')}
                >
                  Volver al inicio de sesión
                </button>
              </p>
            </form>
          )}

          {paso === 2 && (
            <form onSubmit={continuarConCodigo} noValidate>
              <EstadoEnvio
                correo={correo}
                segundos={segundos}
                enviando={enviando}
                onReenviar={() => pedirCodigo(correo)}
              />

              {alerta && <EstadoAlerta mensaje={alerta} />}

              {codigoDesarrollo && (
                <p className="recuperar-ayuda" role="note">
                  Modo desarrollo (sin servicio de correo): tu código es{' '}
                  <span className="recuperar-mono">{codigoDesarrollo}</span>
                </p>
              )}

              <div className="recuperar-campo">
                <label htmlFor="codigo">Código de verificación</label>
                <input
                  id="codigo"
                  name="codigo"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={codigo}
                  onChange={(e) => { setCodigo(e.target.value.replace(/\D/g, '')); setErrorCodigo('') }}
                  className={errorCodigo ? 'recuperar-input-error' : ''}
                />
                {errorCodigo && <p className="recuperar-error">{errorCodigo}</p>}
              </div>

              <button type="submit" className="recuperar-btn">
                Continuar
              </button>
            </form>
          )}

          {paso === 3 && !guardada && (
            <form onSubmit={guardarContrasena} noValidate>
              <h1>Crea tu nueva contraseña</h1>
              <p className="recuperar-subtitulo">
                Elige una contraseña segura para tu cuenta.
              </p>

              {alerta && <EstadoAlerta mensaje={alerta} />}

              <div className="recuperar-campo">
                <label htmlFor="contrasena">Nueva contraseña</label>
                <input
                  id="contrasena"
                  name="contrasena"
                  type="password"
                  autoComplete="new-password"
                  value={contrasena}
                  onChange={manejarContrasena}
                  disabled={enviando}
                  className={errorContrasena ? 'recuperar-input-error' : ''}
                />

                <EstadoSeguridad contrasena={contrasena} />

                {errorContrasena ? (
                  <p className="recuperar-error">{errorContrasena}</p>
                ) : (
                  <p className="recuperar-ayuda">
                    Mínimo 8 caracteres, una mayúscula y un número.
                  </p>
                )}
              </div>

              <button type="submit" className="recuperar-btn" disabled={enviando}>
                {enviando ? 'Guardando...' : 'Guardar contraseña'}
              </button>
            </form>
          )}

          {paso === 3 && guardada && (
            <EstadoGuardada onLogin={() => navigate('/login')} />
          )}
        </div>
      </main>

      <FooterEstudiante />
    </>
  )
}

export default RecuperarContrasena
