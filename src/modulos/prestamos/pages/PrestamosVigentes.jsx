import { useEffect, useState } from 'react'
import { useActualizacion } from '../../../shared/hooks/useActualizacion'
// src/modulos/prestamos/pages/PrestamosVigentes.jsx
import { useNavigate, useSearchParams } from 'react-router-dom'
import HeaderEncargado from '../../../layout/Header/Header-Encargado'
import FooterEncargado from '../../../layout/Footer/Footer-Encargado'
import Operacion from '../../../layout/Operacion'
import './PrestamosVigentes.css'
import { usePrestamo } from '../hooks/usePrestamo'

const MS_DIA = 1000 * 60 * 60 * 24

// Ajusta estas rutas a las de tu proyecto
const RUTAS = {
  inventario: '/encargado/inventario',
  solicitudes: '/encargado/aprobacion-entrega',
  prestamos: '/encargado/prestamos-vigentes',
  vencidos: '/encargado/prestamos-vigentes?vencidos=1',
  devoluciones: '/encargado/devoluciones'
}

// 'AAAA-MM-DD' -> Date local (evita desfases de zona horaria)
function parsearFecha(texto) {
  const [anio, mes, dia] = String(texto).split('-').map(Number)
  return new Date(anio, mes - 1, dia)
}

function formatearFecha(texto) {
  const [anio, mes, dia] = String(texto).split('-')
  return `${dia}/${mes}/${anio}`
}

// Préstamos de GET /prestamos/vigentes: el API ya los clasifica (vencido | vence_hoy | en_curso)
// con la fecha de Lima y los ordena por devolución pactada.
function clasificar(prestamos) {
  const ahora = new Date()
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())
  const filas = prestamos.map((p) => ({
    id: p.id,
    codigo: p.prestamo || p.codigo,
    unidad: p.unidad,
    vencimiento: p.hasta,
    estudiante: p.solicitante?.nombres || p.correo,
    tipo: p.vencimiento,
    dias: Math.round((parsearFecha(p.hasta) - hoy) / MS_DIA)
  }))
  return {
    vencidos: filas.filter((p) => p.tipo === 'vencido'),
    hoy: filas.filter((p) => p.tipo === 'vence_hoy'),
    enCurso: filas.filter((p) => p.tipo === 'en_curso' || p.tipo === 'sin_fecha'),
    total: filas.length
  }
}

function PrestamosVigentes() {
  const { obtenerVigentes, estadoPrestamos } = usePrestamo()
  const navigate = useNavigate()
  const [busqueda, setBusqueda] = useState('')
  const [parametros] = useSearchParams()
  const soloVencidos = parametros.get('vencidos') === '1'
  useActualizacion()
  // Se vuelve a consultar al buscar y cuando cambia la caché de préstamos (p. ej., tras una devolución).
  const version = estadoPrestamos().version
  const clave = `${busqueda.trim()}|${version}`
  const [datos, setDatos] = useState({ clave: null, prestamos: [], error: '' })

  useEffect(() => {
    let vigente = true
    obtenerVigentes({ q: clave.split('|')[0] })
      .then((r) => { if (vigente) setDatos({ clave, prestamos: r.prestamos, error: '' }) })
      .catch((e) => { if (vigente) setDatos({ clave, prestamos: [], error: e.message || 'No se pudieron cargar los préstamos vigentes.' }) })
    return () => { vigente = false }
  }, [clave, obtenerVigentes])

  const cargando = datos.clave !== clave
  const { vencidos, hoy, enCurso, total } = clasificar(datos.prestamos)

  const registrarDevolucion = (codigo) =>
    navigate(`${RUTAS.devoluciones}?prestamo=${codigo}`)

  return (
    <div className="pv-pagina">
      <HeaderEncargado onBuscar={setBusqueda} />

      <div className="pv-cuerpo">
        <aside className="pv-lateral">
          <Operacion activo="prestamos" onCambiar={(id) => navigate(RUTAS[id])} />
        </aside>

        <main className="pv-main">
          <h1 className="pv-titulo">{soloVencidos ? 'Préstamos vencidos' : 'Préstamos vigentes'}</h1>
          <p className="pv-subtitulo">
            {total} {total === 1 ? 'préstamo activo' : 'préstamos activos'} · {hoy.length} vence
            hoy · {vencidos.length} {vencidos.length === 1 ? 'vencido' : 'vencidos'}
          </p>

          {cargando && <p role="status">Cargando préstamos vigentes…</p>}
          {!cargando && datos.error && <p role="alert" className="pv-vacio">{datos.error}</p>}
          {!cargando && !datos.error && soloVencidos && vencidos.length === 0 && <p className="pv-vacio">No hay préstamos vencidos.</p>}
          {!cargando && !datos.error && !soloVencidos && total === 0 && <p className="pv-vacio">No hay préstamos vigentes por ahora.</p>}

          {vencidos.length > 0 && (
            <section className="pv-seccion">
              <h2 className="pv-etiqueta pv-etiqueta--rojo">VENCIDOS · {vencidos.length}</h2>
              <div className="pv-tabla pv-tabla--vencidos">
                <div className="pv-fila pv-fila--cabecera">
                  <span>Préstamo</span>
                  <span>Unidad</span>
                  <span>Estudiante</span>
                  <span>Vencimiento</span>
                  <span>Retraso</span>
                  <span>Acción</span>
                </div>
                {vencidos.map((p) => (
                  <div className="pv-fila" key={p.id}>
                    <span className="pv-codigo">{p.codigo}</span>
                    <span className="pv-mono">{p.unidad}</span>
                    <span>{p.estudiante}</span>
                    <span className="pv-mono">{formatearFecha(p.vencimiento)}</span>
                    <span>
                      <span className="pv-chip pv-chip--retraso">{Math.abs(p.dias)} d de retraso</span>
                    </span>
                    <span>
                      <button className="pv-accion" onClick={() => registrarDevolucion(p.codigo)}>
                        Registrar devolución
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {!soloVencidos && hoy.length > 0 && (
            <section className="pv-seccion">
              <h2 className="pv-etiqueta pv-etiqueta--ambar">VENCEN HOY · {hoy.length}</h2>
              <div className="pv-tabla pv-tabla--hoy">
                {hoy.map((p) => (
                  <div className="pv-fila" key={p.id}>
                    <span className="pv-codigo">{p.codigo}</span>
                    <span className="pv-mono">{p.unidad}</span>
                    <span>{p.estudiante}</span>
                    <span className="pv-mono">{formatearFecha(p.vencimiento)}</span>
                    <span>
                      <span className="pv-chip pv-chip--hoy">vence hoy</span>
                    </span>
                    <span>
                      <button className="pv-accion" onClick={() => registrarDevolucion(p.codigo)}>
                        Registrar devolución
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {!soloVencidos && enCurso.length > 0 && (
            <section className="pv-seccion">
              <h2 className="pv-etiqueta">EN CURSO · {enCurso.length}</h2>
              <div className="pv-tabla">
                <div className="pv-fila pv-fila--cabecera">
                  <span>Préstamo</span>
                  <span>Unidad</span>
                  <span>Estudiante</span>
                  <span>Vencimiento</span>
                  <span>Días restantes</span>
                  <span>Acción</span>
                </div>
                {enCurso.map((p) => (
                  <div className="pv-fila" key={p.id}>
                    <span className="pv-codigo">{p.codigo}</span>
                    <span className="pv-mono">{p.unidad}</span>
                    <span>{p.estudiante}</span>
                    <span className="pv-mono">{formatearFecha(p.vencimiento)}</span>
                    <span>
                      <span className="pv-chip pv-chip--curso">vence en {p.dias} d</span>
                    </span>
                    <span className="pv-acciones">
                      <button className="pv-accion" onClick={() => registrarDevolucion(p.codigo)}>
                        Devolución
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>

      <FooterEncargado />
    </div>
  )
}

export default PrestamosVigentes