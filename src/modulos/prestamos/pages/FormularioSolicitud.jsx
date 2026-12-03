import './FormularioSolicitud.css'
import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import HeaderEstudiante from '../../../layout/Header/Header-Estudiante'
import FooterEstudiante from '../../../layout/Footer/Footer-Estudiante'
import Error403 from '../../../layout/pages/403'
import { imagenEquipo, usarRespaldoImagen } from '../../../shared/utils/imagenes'
import {
  hoyISO,
  sumarDias,
  diferenciaDias,
  formatearFecha,
  formatearCorto
} from '../../../shared/utils/fechasCalendario'
import { useUsuario } from '../../usuarios/hooks/useUsuario'
import { useEquipo } from '../../equipos/hooks/useEquipo'
import { useProductoDetalle } from '../../equipos/hooks/useProductoDetalle'
import { usePrestamo } from '../hooks/usePrestamo'

// HU-3 · La solicitud se envía con POST /prestamos. El API valida curso, motivo (≥ 20 caracteres),
// fechas, duración máxima, deuda y que haya unidades libres en todo el rango (409 si no hay cupo).
const MIN_MOTIVO = 20
const HORA_DEVOLUCION = '19:00'
const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/

const CURSOS = [
  'IN324 Laboratorio de Circuitos Electrónicos · Ing. Elena Rivas',
  'IN251 Sistemas Digitales · Ing. Marco Paredes',
  'IN418 Instrumentación y Control · Ing. Lucía Salazar',
  'IN305 Redes de Computadoras · Ing. Jorge Valdivia',
  'IN132 Física Experimental · Ing. Patricia Núñez'
]

function formatearSoles(monto) {
  return `S/ ${monto.toFixed(2)}`
}

/* ---------- Estados implementados como funciones ---------- */

// Estado: duración excedida (mensaje rojo)
function AvisoDuracion({ dias, max, fechaMaxima }) {
  return (
    <div className="solicitud-aviso solicitud-aviso-rojo" role="alert">
      Duración excedida: {dias} días solicitados y el máximo es {max}. Ajusta la
      devolución al <strong>{formatearFecha(fechaMaxima)}</strong> o antes.
    </div>
  )
}

// Estado: sin unidades libres en las fechas pedidas (mensaje amarillo, respuesta 409 del API)
function AvisoSinDisponibilidad({ inicio, fin, mensaje }) {
  return (
    <div className="solicitud-aviso solicitud-aviso-amarillo" role="alert">
      Fechas no disponibles: no hay unidades libres entre el{' '}
      <strong>{formatearCorto(inicio)}</strong> y el{' '}
      <strong>{formatearCorto(fin)}</strong>.{' '}
      {mensaje && mensaje !== 'No hay unidades libres de este producto en las fechas solicitadas.' ? `${mensaje} ` : ''}
      Prueba con otras fechas o un rango más corto.
    </div>
  )
}

// Estado: el API rechazó o no recibió la solicitud
function EstadoErrorEnvio({ mensaje }) {
  return (
    <div className="solicitud-aviso solicitud-aviso-rojo" role="alert">
      {mensaje || 'No se pudo enviar la solicitud. Inténtalo de nuevo en unos minutos.'}
    </div>
  )
}

// Fechas que llegan desde el calendario (?inicio=&devolucion=); si no son válidas se usan las sugeridas.
function fechasIniciales(params, hoy) {
  const inicio = params.get('inicio')
  const devolucion = params.get('devolucion')
  if (FORMATO_FECHA.test(inicio || '') && FORMATO_FECHA.test(devolucion || '') && inicio >= hoy && devolucion > inicio) {
    return { inicio, devolucion }
  }
  return { inicio: sumarDias(hoy, 1), devolucion: sumarDias(hoy, 3) }
}

/* ---------- Página ---------- */

function FormularioSolicitud() {
  const { obtenerSesion, obtenerCuenta } = useUsuario()
  const { RECOJO, disponibilidadEquipo } = useEquipo()
  const { solicitar: registrarSolicitud } = usePrestamo()
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const hoy = hoyISO()
  // GET /productos/:id: duración máxima, condiciones y unidades actuales del equipo
  const detalle = useProductoDetalle(id)

  const [inicio, setInicio] = useState(() => fechasIniciales(params, hoy).inicio)
  const [devolucion, setDevolucion] = useState(() => fechasIniciales(params, hoy).devolucion)
  const [curso, setCurso] = useState('')
  const [motivo, setMotivo] = useState('')
  const [acepto, setAcepto] = useState(false)
  const [errores, setErrores] = useState({})
  const [errorEnvio, setErrorEnvio] = useState('')
  const [sinCupo, setSinCupo] = useState(null) // { inicio, fin, mensaje } de un 409 del API
  const [enviando, setEnviando] = useState(false)

  // Acceso: solo estudiantes con sesión iniciada
  const sesion = obtenerSesion()
  const cuenta = sesion ? obtenerCuenta(sesion.correo) : null

  if (!cuenta) {
    return <Navigate to="/login" replace />
  }

  if (cuenta.rol !== 'estudiante') {
    return <Error403 />
  }

  const producto = detalle.producto

  if (!producto) {
    if (!detalle.cargando && !detalle.error) return <Navigate to="/catalogo" replace />
    return (
      <>
        <HeaderEstudiante />
        <main className="solicitud-main">
          <h1>Solicitar préstamo</h1>
          {detalle.cargando
            ? <p role="status">Cargando equipo…</p>
            : <EstadoErrorEnvio mensaje={detalle.error} />}
          <Link to="/catalogo" className="solicitud-cancelar">Volver al catálogo</Link>
        </main>
        <FooterEstudiante />
      </>
    )
  }

  // Con deuda pendiente no se puede solicitar (el API también lo impide con un 409)
  if (cuenta.deuda?.monto > 0) {
    return <Navigate to={`/catalogo/${producto.id}`} replace />
  }

  /* ----- Cálculos de fechas ----- */

  const max = producto.duracionMax // null = sin límite
  const { activas, libres } = disponibilidadEquipo(producto)
  const fechasCompletas = Boolean(inicio && devolucion)

  // Duración = fecha de devolución - fecha de inicio (no editable)
  const dias = fechasCompletas ? diferenciaDias(inicio, devolucion) : null
  const ordenInvalido = dias !== null && dias < 1
  const duracionValida = dias !== null && !ordenInvalido
  const excedida = duracionValida && max !== null && dias > max

  // El aviso amarillo corresponde a las fechas que el API rechazó; al cambiarlas se vuelve a intentar.
  const sinDisponibilidad = Boolean(sinCupo && sinCupo.inicio === inicio && sinCupo.fin === devolucion)

  let textoDuracion = '—'
  if (duracionValida) {
    textoDuracion =
      max !== null
        ? `${dias} de ${max} días`
        : `${dias} ${dias === 1 ? 'día' : 'días'}`
  }

  /* ----- Manejadores ----- */

  const cambiarInicio = (e) => {
    const valor = e.target.value
    setInicio(valor)

    // Si la devolución queda antes del inicio, se mueve al día siguiente
    if (valor && devolucion && devolucion <= valor) {
      setDevolucion(sumarDias(valor, 1))
    }

    setErrores({ ...errores, fechas: undefined })
  }

  const cambiarDevolucion = (e) => {
    setDevolucion(e.target.value)
    setErrores({ ...errores, fechas: undefined })
  }

  const enviar = async (e) => {
    e.preventDefault()
    if (enviando) return
    setErrorEnvio('')

    const nuevos = {}

    if (!fechasCompletas) {
      nuevos.fechas = 'Selecciona la fecha de inicio y la de devolución.'
    } else if (ordenInvalido) {
      nuevos.fechas = 'La devolución debe ser posterior a la fecha de inicio.'
    }

    if (!curso) nuevos.curso = 'Selecciona el curso asociado.'

    if (motivo.trim().length < MIN_MOTIVO) {
      nuevos.motivo = `Escribe al menos ${MIN_MOTIVO} caracteres.`
    }

    if (!acepto) nuevos.acepto = 'Debes aceptar las condiciones del préstamo.'

    setErrores(nuevos)

    // Los avisos rojo y amarillo ya explican por qué no se puede enviar
    if (Object.keys(nuevos).length > 0 || excedida || sinDisponibilidad) return

    setEnviando(true)
    try {
      // POST /prestamos con el id numérico del producto; el encargado asigna la unidad al aprobar (HU-4).
      const resultado = await registrarSolicitud({
        productoId: producto.id,
        inicio,
        devolucion,
        curso,
        motivo: motivo.trim()
      })

      if (resultado.ok) {
        navigate('/estudiante/mis-solicitudes', { state: { solicitudEnviada: resultado.solicitud.codigo } })
        return
      }

      if (resultado.motivo === 'sin-cupo') {
        setSinCupo({ inicio, fin: devolucion, mensaje: resultado.mensaje })
      } else if (resultado.motivo === 'validacion' && Object.keys(resultado.errores).length) {
        // Errores por campo del API (curso, motivo, productoId...)
        setErrores({ ...resultado.errores })
      } else if (resultado.motivo === 'validacion') {
        // Fechas o duración: el API responde 400 con un mensaje sin campo
        setErrores({ fechas: resultado.mensaje })
      } else {
        setErrorEnvio(resultado.mensaje)
      }
    } catch (error) {
      console.error('Error al enviar la solicitud:', error)
      setErrorEnvio(error?.message || '')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <>
      <HeaderEstudiante />

      <main className="solicitud-main">
        <nav className="solicitud-ruta" aria-label="Ruta">
          <Link to="/catalogo">Catálogo</Link> /{' '}
          <Link to={`/catalogo/${producto.id}`}>{producto.nombre}</Link> /
          Solicitar préstamo
        </nav>

        <h1>Solicitar préstamo</h1>

        <div className="solicitud-layout">
          {/* ----- Formulario ----- */}
          <form className="solicitud-card" onSubmit={enviar} noValidate>
            <h2 className="solicitud-seccion">Fechas del préstamo</h2>

            <div className="solicitud-fila">
              <div className="solicitud-campo">
                <label htmlFor="inicio">Fecha de inicio</label>
                <input
                  id="inicio"
                  type="date"
                  value={inicio}
                  min={hoy}
                  onChange={cambiarInicio}
                />
              </div>

              <div className="solicitud-campo">
                <label htmlFor="devolucion">Fecha de devolución</label>
                <input
                  id="devolucion"
                  type="date"
                  value={devolucion}
                  min={inicio ? sumarDias(inicio, 1) : hoy}
                  onChange={cambiarDevolucion}
                />
              </div>

              <div className="solicitud-campo">
                <label htmlFor="duracion">Duración</label>
                <input
                  id="duracion"
                  type="text"
                  value={textoDuracion}
                  readOnly
                  tabIndex={-1}
                  className={
                    excedida
                      ? 'solicitud-duracion solicitud-duracion-excedida'
                      : 'solicitud-duracion'
                  }
                />
              </div>
            </div>

            <p className="solicitud-ayuda">
              {max !== null
                ? `La duración máxima de este equipo es de ${max} días calendario.`
                : 'Este equipo no tiene límite de duración.'}
            </p>

            {errores.fechas && <p className="solicitud-error">{errores.fechas}</p>}
            {ordenInvalido && !errores.fechas && (
              <p className="solicitud-error">
                La devolución debe ser posterior a la fecha de inicio.
              </p>
            )}

            {excedida && (
              <AvisoDuracion
                dias={dias}
                max={max}
                fechaMaxima={sumarDias(inicio, max)}
              />
            )}

            {sinDisponibilidad && (
              <AvisoSinDisponibilidad
                inicio={inicio}
                fin={devolucion}
                mensaje={sinCupo.mensaje}
              />
            )}

            <h2 className="solicitud-seccion">Justificación</h2>

            <div className="solicitud-campo solicitud-campo-bloque">
              <label htmlFor="curso">Curso asociado</label>
              <select
                id="curso"
                value={curso}
                onChange={(e) => {
                  setCurso(e.target.value)
                  setErrores({ ...errores, curso: undefined })
                }}
                className={errores.curso ? 'solicitud-input-error' : ''}
              >
                <option value="">Selecciona un curso</option>
                {CURSOS.map((opcion) => (
                  <option key={opcion} value={opcion}>
                    {opcion}
                  </option>
                ))}
              </select>
              {errores.curso && <p className="solicitud-error">{errores.curso}</p>}
            </div>

            <div className="solicitud-campo solicitud-campo-bloque">
              <label htmlFor="motivo">Motivo de la solicitud</label>
              <textarea
                id="motivo"
                rows={5}
                value={motivo}
                onChange={(e) => {
                  setMotivo(e.target.value)
                  setErrores({ ...errores, motivo: undefined })
                }}
                className={errores.motivo ? 'solicitud-input-error' : ''}
              />
              {errores.motivo ? (
                <p className="solicitud-error">{errores.motivo}</p>
              ) : (
                <p className="solicitud-ayuda">
                  Mínimo {MIN_MOTIVO} caracteres. El encargado lo verá al
                  evaluar tu solicitud.
                </p>
              )}
            </div>

            {errorEnvio !== '' && <EstadoErrorEnvio mensaje={errorEnvio} />}

            <div className="solicitud-acciones">
              <Link to={`/catalogo/${producto.id}`} className="solicitud-cancelar">
                Cancelar
              </Link>

              <button type="submit" className="solicitud-btn" disabled={enviando}>
                {enviando ? 'Enviando…' : 'Enviar solicitud'}
              </button>
            </div>
          </form>

          {/* ----- Resumen del equipo ----- */}
          <aside className="solicitud-lateral">
            <section className="solicitud-card solicitud-equipo">
              <div className="solicitud-equipo-cabecera">
                <div className="solicitud-miniatura">
                  <img src={imagenEquipo(producto)} alt={producto.nombre} onError={(e) => usarRespaldoImagen(e, producto.categoria)} />
                </div>
                  <strong>{producto.nombre}</strong>
                  <p>
                    {producto.marca} · {libres} de {activas.length}{' '}
                    unidades libres
                  </p>
                </div>
              

              <h3 className="solicitud-subtitulo">Condiciones que aceptas</h3>

              <p className="solicitud-condiciones">
                Devolución el{' '}
                <strong>
                  {devolucion ? formatearFecha(devolucion) : 'la fecha elegida'}
                </strong>{' '}
                antes de las {HORA_DEVOLUCION} en el {RECOJO.lugar} ·
                verificación de accesorios en la entrega y el retorno ·
                {Number.isFinite(producto.penalizacion)
                  ? `penalidad de ${formatearSoles(producto.penalizacion)} por día de retraso`
                  : 'penalidad diaria sin informar'} · {producto.renovable ? 'admite renovación' : 'sin renovación'} ·{' '}
                {producto.autorizacion ? 'requiere autorización del docente' : 'no requiere autorización del docente'}.
              </p>

              <label className="solicitud-check">
                <input
                  type="checkbox"
                  checked={acepto}
                  onChange={(e) => {
                    setAcepto(e.target.checked)
                    setErrores({ ...errores, acepto: undefined })
                  }}
                />
                <span>Acepto las condiciones del préstamo.</span>
              </label>

              {errores.acepto && <p className="solicitud-error">{errores.acepto}</p>}
            </section>
          </aside>
        </div>
      </main>

      <FooterEstudiante />
    </>
  )
}

export default FormularioSolicitud
