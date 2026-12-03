import { guardarDato, eliminarDato } from '../../../shared/utils/almacenamiento'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import HeaderEncargado from '../../../layout/Header/Header-Encargado'
import FooterEncargado from '../../../layout/Footer/Footer-Encargado'
import Operacion from '../../../layout/Operacion'

import './EditarEquipo.css'
import { useEquipo } from '../hooks/useEquipo'
import { useProductoDetalle } from '../hooks/useProductoDetalle'
import { validarUrlImagen, esUrlImagenValida, imagenCategoria } from '../../../shared/utils/imagenes'

const RUTA_INVENTARIO = '/encargado/inventario'
const CLAVE_BORRADOR = 'equipo-borrador'
const MAX_DESCRIPCION = 400
const MAX_FOTOS = 4
const ETIQUETAS_CAMPOS = {
  nombre: 'Nombre del equipo',
  categoria: 'Categoría',
  marca: 'Marca',
  modelo: 'Modelo',
  descripcion: 'Descripción'
}

const VACIO = {
  nombre: '',
  categoria: '',
  marca: '',
  modelo: '',
  descripcion: '',
  accesorios: [],
  fotos: []
}

function normalizarFormulario(form) {
  return {
    ...form,
    nombre: form.nombre.trim(),
    categoria: form.categoria.trim(),
    marca: form.marca.trim(),
    modelo: form.modelo.trim()
  }
}

function leerBorrador(clave) {
  try {
    const datos = JSON.parse(localStorage.getItem(clave))
    if (!datos || typeof datos !== 'object' || Array.isArray(datos)) return null

    return Object.fromEntries(Object.entries(VACIO).map(([campo, defecto]) => [
      campo,
      Array.isArray(defecto)
        ? (Array.isArray(datos[campo])
            ? datos[campo].filter((valor) => typeof valor === 'string' && (campo !== 'fotos' || esUrlImagenValida(valor)))
            : defecto)
        : (typeof datos[campo] === 'string' ? datos[campo] : defecto)
    ]))
  } catch {
    return null
  }
}

// Fotos del equipo: el API guarda direcciones (URL http/https o ruta "/imagenes/..."), no archivos.
// Un equipo del catálogo sin fotos propias usa su imagen principal como primera foto del formulario.
function fotosIniciales(existente) {
  const fotos = (existente?.fotos || []).filter(esUrlImagenValida)
  if (fotos.length) return fotos.slice(0, MAX_FOTOS)
  return esUrlImagenValida(existente?.imagen) ? [existente.imagen] : []
}

// Vista previa: si la dirección no carga, muestra la ilustración de la categoría y avisa.
function VistaPrevia({ src, alt, categoria }) {
  const [fallo, setFallo] = useState(false)
  return (
    <>
      <img
        src={fallo ? imagenCategoria(categoria) : src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFallo(true)}
      />
      {fallo && <span className="eq-slot__principal eq-slot__aviso" role="status">No se pudo cargar</span>}
    </>
  )
}

export default function EditarEquipo() {
  const [params] = useSearchParams()
  const idEditar = params.get('id')
  // GET /productos/:id al editar: el formulario parte de los datos actuales del API.
  const detalle = useProductoDetalle(idEditar)
  const existente = idEditar === null ? null : detalle.producto

  if (idEditar !== null && !existente) {
    return (
      <div className="eq-pagina">
        <HeaderEncargado />
        <main className="eq-contenido">
          <h1 className="eq-titulo">{detalle.cargando ? 'Cargando equipo…' : detalle.error ? 'No se pudo cargar el equipo' : 'Equipo no encontrado'}</h1>
          {detalle.error && <p className="eq-banner" role="alert">{detalle.error}</p>}
          <Link to={RUTA_INVENTARIO}>Volver al inventario</Link>
        </main>
        <FooterEncargado />
      </div>
    )
  }

  return <FormularioEquipo key={existente?.id ?? 'nuevo'} existente={existente} />
}

function FormularioEquipo({ existente }) {
  const { MENSAJE_EQUIPO_DUPLICADO, CATEGORIAS, existeEquipo, registrarEquipo: agregarProducto, actualizarEquipo: actualizarProducto } = useEquipo()
  const navigate = useNavigate()
  const idEditar = existente?.id
  const editando = Boolean(existente)
  const claveBorrador = editando ? `${CLAVE_BORRADOR}-${idEditar}` : CLAVE_BORRADOR

  const [borradorInicial] = useState(() => leerBorrador(claveBorrador))
  const [form, setForm] = useState(() => borradorInicial || (
    existente
      ? {
          nombre: existente.nombre,
          categoria: existente.categoria,
          marca: existente.marca,
          modelo: existente.modelo,
          descripcion: existente.descripcion || '',
          accesorios: [...(existente.accesorios || [])],
          fotos: fotosIniciales(existente)
        }
      : VACIO
  ))
  const [formGuardado, setFormGuardado] = useState(form)
  const [errores, setErrores] = useState({})
  const [mensajeFotos, setMensajeFotos] = useState('')
  const [avisoBorrador, setAvisoBorrador] = useState(() =>
    borradorInicial ? { texto: 'Se recuperó el borrador de este formulario.' } : null
  )
  const [nuevoAccesorio, setNuevoAccesorio] = useState('')
  const [errorAccesorio, setErrorAccesorio] = useState('')
  const [nuevaFoto, setNuevaFoto] = useState('')
  const [guardando, setGuardando] = useState(false)

  const camposConError = Object.keys(ETIQUETAS_CAMPOS).filter((campo) => errores[campo])
  const cantErrores = camposConError.length
  const cambiosSinGuardar = JSON.stringify(form) !== JSON.stringify(formGuardado) || Boolean(nuevoAccesorio.trim()) || Boolean(nuevaFoto.trim())

  function cambiar(campo, valor) {
    const siguiente = { ...form, [campo]: valor }
    setForm(siguiente)
    if (errores[campo] || (campo === 'marca' && errores.modelo)) {
      const revisados = validar(normalizarFormulario(siguiente))
      const activos = { ...errores }
      for (const nombre of campo === 'marca' ? ['marca', 'modelo'] : [campo]) {
        if (!activos[nombre]) continue
        if (revisados[nombre]) activos[nombre] = revisados[nombre]
        else delete activos[nombre]
      }
      setErrores(activos)
    }
    setAvisoBorrador(null)
  }

  function cancelar(evento) {
    if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return
    if (cambiosSinGuardar && !window.confirm('Hay cambios sin guardar. ¿Deseas salir del formulario?')) {
      evento.preventDefault()
    }
  }

  /* ---------- Accesorios ---------- */

  function agregarAccesorio() {
    const texto = nuevoAccesorio.trim().replace(/\s+/g, ' ')
    if (!texto) {
      setErrorAccesorio('Escribe el nombre del accesorio.')
      return
    }
    if (form.accesorios.some((a) => a.trim().replace(/\s+/g, ' ').toLowerCase() === texto.toLowerCase())) {
      setErrorAccesorio('Ese accesorio ya está en la lista.')
      return
    }
    setForm((f) => ({ ...f, accesorios: [...f.accesorios, texto] }))
    setNuevoAccesorio('')
    setErrorAccesorio('')
  }

  function quitarAccesorio(indice) {
    setForm((f) => ({ ...f, accesorios: f.accesorios.filter((_, i) => i !== indice) }))
    setErrorAccesorio('')
  }

  /* ---------- Fotografías (por dirección) ---------- */

  function agregarFoto() {
    const resultado = validarUrlImagen(nuevaFoto)
    if (!resultado.ok) {
      setMensajeFotos(resultado.error)
      return
    }
    if (form.fotos.length >= MAX_FOTOS) {
      setMensajeFotos(`Máximo ${MAX_FOTOS} fotografías por equipo.`)
      return
    }
    if (form.fotos.includes(resultado.valor)) {
      setMensajeFotos('Esa fotografía ya está en la lista.')
      return
    }
    setForm((f) => ({ ...f, fotos: [...f.fotos, resultado.valor] }))
    setNuevaFoto('')
    setMensajeFotos('')
  }

  function quitarFoto(indice) {
    setForm((f) => ({ ...f, fotos: f.fotos.filter((_, i) => i !== indice) }))
    setMensajeFotos('')
  }

  function elegirPrincipal(indice) {
    setForm((f) => ({
      ...f,
      fotos: [f.fotos[indice], ...f.fotos.filter((_, i) => i !== indice)]
    }))
  }

  /* ---------- Guardar ---------- */

  function validar(datos) {
    const e = {}
    if (!datos.nombre) e.nombre = 'El nombre es obligatorio.'
    if (!CATEGORIAS.some((c) => c.id === datos.categoria)) e.categoria = 'Elige una categoría de la lista.'
    if (!datos.marca) e.marca = 'La marca es obligatoria.'
    if (!datos.modelo) e.modelo = 'El modelo es obligatorio.'
    if (datos.descripcion.length > MAX_DESCRIPCION) {
      e.descripcion = `La descripción debe tener como máximo ${MAX_DESCRIPCION} caracteres.`
    }
    if (datos.marca && datos.modelo && existeEquipo(datos.marca, datos.modelo, idEditar)) {
      e.modelo = MENSAJE_EQUIPO_DUPLICADO
    }
    return e
  }

  async function guardarEquipo(evento) {
    evento.preventDefault()
    if (guardando) return

    const datos = normalizarFormulario(form)
    const e = validar(datos)
    if (Object.keys(e).length) {
      setErrores(e)
      return
    }

    // POST /productos o PUT /productos/:id
    let resultado
    setGuardando(true)
    try {
      resultado = editando ? await actualizarProducto(idEditar, datos) : await agregarProducto(datos)
    } catch (error) {
      setErrores({ general: error?.message || 'No se pudo guardar el equipo. Inténtalo de nuevo.' })
      return
    } finally {
      setGuardando(false)
    }

    if (!resultado.ok) {
      const { fotos: errorFotos, imagen: errorImagen, ...resto } = resultado.errores || {}
      if (errorFotos || errorImagen) setMensajeFotos(errorFotos || errorImagen)
      setErrores(resto)
      return
    }

    let avisoEquipo = editando ? 'Cambios del equipo guardados.' : 'Equipo registrado correctamente.'
    try {
      eliminarDato(claveBorrador)
    } catch {
      avisoEquipo += ' No se pudo quitar el borrador guardado.'
    }
    navigate(RUTA_INVENTARIO, { state: { avisoEquipo } })
  }

  function guardarBorrador() {
    try {
      guardarDato(claveBorrador, JSON.stringify(form))
      setFormGuardado(form)
      setAvisoBorrador({ texto: 'Borrador guardado en este navegador.' })
    } catch {
      setAvisoBorrador({ error: true, texto: 'No se pudo guardar el borrador en este navegador.' })
    }
  }

  const campoClase = (campo) => `eq-input ${errores[campo] ? 'eq-input--error' : ''}`

  return (
    <div className="eq-pagina">
      <HeaderEncargado />

      <div className="eq-cuerpo">
        <aside className="eq-lateral">
          <Operacion activo="inventario" />
        </aside>

        <main className="eq-contenido">
          <p className="eq-migas">
            <Link to={RUTA_INVENTARIO} onClick={cancelar}>Inventario</Link> / {editando ? 'Editar equipo' : 'Nuevo equipo'}
          </p>
          <h1 className="eq-titulo">{editando ? 'Editar equipo' : 'Nuevo equipo'}</h1>

          <form className="eq-form" onSubmit={guardarEquipo} noValidate>
            <div className="eq-columna">
              {/* ---------- Identificación ---------- */}
              <section className="eq-tarjeta">
                <h2 className="eq-seccion">Identificación</h2>

                <div className="eq-fila eq-fila--nombre">
                  <div className="eq-campo">
                    <label className="eq-label" htmlFor="eq-nombre">Nombre del equipo</label>
                    <input
                      id="eq-nombre"
                      className={campoClase('nombre')}
                      value={form.nombre}
                      onChange={(e) => cambiar('nombre', e.target.value)}
                      aria-invalid={Boolean(errores.nombre)}
                      aria-describedby={errores.nombre ? 'eq-error-nombre' : undefined}
                      required
                    />
                    {errores.nombre && <p id="eq-error-nombre" className="eq-error">{errores.nombre}</p>}
                  </div>

                  <div className="eq-campo">
                    <label className="eq-label" htmlFor="eq-categoria">Categoría</label>
                    <select
                      id="eq-categoria"
                      className={campoClase('categoria')}
                      value={form.categoria}
                      onChange={(e) => cambiar('categoria', e.target.value)}
                      aria-invalid={Boolean(errores.categoria)}
                      aria-describedby={errores.categoria ? 'eq-error-categoria' : undefined}
                      required
                    >
                      <option value="" disabled>Selecciona…</option>
                      {CATEGORIAS.map((c) => (
                        <option key={c.id} value={c.id}>{c.nombre}</option>
                      ))}
                    </select>
                    {errores.categoria && <p id="eq-error-categoria" className="eq-error">{errores.categoria}</p>}
                  </div>
                </div>

                <div className="eq-fila">
                  <div className="eq-campo">
                    <label className="eq-label" htmlFor="eq-marca">Marca</label>
                    <input
                      id="eq-marca"
                      className={campoClase('marca')}
                      value={form.marca}
                      onChange={(e) => cambiar('marca', e.target.value)}
                      aria-invalid={Boolean(errores.marca)}
                      aria-describedby={errores.marca ? 'eq-error-marca' : undefined}
                      required
                    />
                    {errores.marca && <p id="eq-error-marca" className="eq-error">{errores.marca}</p>}
                  </div>

                  <div className="eq-campo">
                    <label className="eq-label" htmlFor="eq-modelo">Modelo</label>
                    <input
                      id="eq-modelo"
                      className={`${campoClase('modelo')} eq-input--mono`}
                      value={form.modelo}
                      onChange={(e) => cambiar('modelo', e.target.value)}
                      aria-invalid={Boolean(errores.modelo)}
                      aria-describedby={errores.modelo ? 'eq-error-modelo' : undefined}
                      required
                    />
                    {errores.modelo && <p id="eq-error-modelo" className="eq-error">{errores.modelo}</p>}
                  </div>
                </div>

                {/* ---------- Descripción ---------- */}
                <h2 className="eq-seccion eq-seccion--sep"><label htmlFor="eq-descripcion">Descripción</label></h2>
                <textarea
                  id="eq-descripcion"
                  className={`${campoClase('descripcion')} eq-textarea`}
                  rows={4}
                  maxLength={MAX_DESCRIPCION}
                  value={form.descripcion}
                  onChange={(e) => cambiar('descripcion', e.target.value)}
                  aria-invalid={Boolean(errores.descripcion)}
                  aria-describedby={errores.descripcion ? 'eq-ayuda-descripcion eq-error-descripcion' : 'eq-ayuda-descripcion'}
                />
                <p className="eq-ayuda eq-ayuda--descripcion" id="eq-ayuda-descripcion">
                  Máximo {MAX_DESCRIPCION} caracteres. Se muestra en la ficha pública del catálogo.
                  <span className={`eq-contador ${form.descripcion.length > MAX_DESCRIPCION ? 'eq-contador--exceso' : ''}`}>{form.descripcion.length}/{MAX_DESCRIPCION}</span>
                </p>
                {errores.descripcion && <p id="eq-error-descripcion" className="eq-error">{errores.descripcion}</p>}

                {/* ---------- Accesorios ---------- */}
                <h2 className="eq-seccion eq-seccion--sep">Accesorios incluidos</h2>
                {!form.accesorios.length && <p className="eq-ayuda">Sin accesorios registrados.</p>}
                <ul className="eq-accesorios">
                  {form.accesorios.map((a, i) => (
                    <li key={`${a}-${i}`} className="eq-accesorio">
                      <span>{a}</span>
                      <button type="button" className="eq-quitar" aria-label={`Quitar ${a}`} onClick={() => quitarAccesorio(i)}>
                        Quitar
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="eq-agregar">
                  <input
                    className="eq-input"
                    placeholder="Nombre del accesorio"
                    value={nuevoAccesorio}
                    onChange={(e) => {
                      setNuevoAccesorio(e.target.value)
                      setErrorAccesorio('')
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        agregarAccesorio()
                      }
                    }}
                    aria-label="Nombre del accesorio"
                    aria-invalid={Boolean(errorAccesorio)}
                    aria-describedby={errorAccesorio ? 'eq-error-accesorio' : undefined}
                  />
                  <button type="button" className="eq-btn eq-btn--sec" onClick={agregarAccesorio}>
                    Agregar
                  </button>
                </div>
                {errorAccesorio && <p id="eq-error-accesorio" className="eq-error">{errorAccesorio}</p>}
              </section>
            </div>

            <div className="eq-columna">
              {/* ---------- Fotografías ---------- */}
              <section className="eq-tarjeta">
                <h2 className="eq-seccion">Fotografías</h2>

                <div className="eq-fotos">
                  <div className="eq-fotos__slots">
                    {Array.from({ length: Math.max(2, Math.min(MAX_FOTOS, form.fotos.length + 1)) }, (_, i) => {
                      const foto = form.fotos[i]
                      return foto ? (
                        <div key={i} className="eq-slot eq-slot--llena">
                          <VistaPrevia key={foto} src={foto} alt={`Fotografía ${i + 1} del equipo`} categoria={form.categoria} />
                          {i === 0 ? (
                            <span className="eq-slot__principal">Principal</span>
                          ) : (
                            <button
                              type="button"
                              className="eq-slot__principal eq-slot__elegir"
                              onClick={() => elegirPrincipal(i)}
                              aria-label={`Usar fotografía ${i + 1} como principal`}
                            >
                              Hacer principal
                            </button>
                          )}
                          <button
                            type="button"
                            className="eq-slot__quitar"
                            onClick={() => quitarFoto(i)}
                            aria-label={`Quitar fotografía ${i + 1}`}
                          >
                            ×
                          </button>
                        </div>
                      ) : (
                        <button
                          key={i}
                          type="button"
                          className="eq-slot eq-slot--vacia"
                          onClick={() => document.getElementById('eq-nueva-foto')?.focus()}
                          aria-label="Agregar fotografía"
                        >
                          <span aria-hidden="true">+</span>
                        </button>
                      )
                    })}
                  </div>

                  <div className="eq-soltar">
                    <label className="eq-label" htmlFor="eq-nueva-foto">Dirección de la fotografía</label>
                    <div className="eq-agregar">
                      <input
                        id="eq-nueva-foto"
                        className={`eq-input ${mensajeFotos ? 'eq-input--error' : ''}`}
                        type="url"
                        inputMode="url"
                        placeholder="https://… o /imagenes/equipos/foto.jpg"
                        value={nuevaFoto}
                        maxLength={2048}
                        onChange={(e) => { setNuevaFoto(e.target.value); setMensajeFotos('') }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            agregarFoto()
                          }
                        }}
                        aria-invalid={Boolean(mensajeFotos)}
                        aria-describedby={mensajeFotos ? 'eq-ayuda-fotos eq-error-fotos' : 'eq-ayuda-fotos'}
                        disabled={form.fotos.length >= MAX_FOTOS}
                      />
                      <button
                        type="button"
                        className="eq-btn eq-btn--sec"
                        onClick={agregarFoto}
                        disabled={form.fotos.length >= MAX_FOTOS}
                      >
                        Agregar
                      </button>
                    </div>
                    <p className="eq-soltar__sub" id="eq-ayuda-fotos">
                      URL http(s) o ruta del sitio que empiece con / · hasta {MAX_FOTOS} fotos · no se suben archivos
                    </p>
                  </div>
                </div>

                {!form.fotos.length && (
                  <p className="eq-ayuda">Sin fotografías: el catálogo mostrará la ilustración de la categoría. La primera foto será la principal.</p>
                )}

                {mensajeFotos && <p id="eq-error-fotos" className="eq-error" role="alert">{mensajeFotos}</p>}
              </section>

              {cantErrores > 0 && (
                <section className="eq-tarjeta eq-tarjeta--errores" aria-labelledby="eq-titulo-errores">
                  <h2 id="eq-titulo-errores" className="eq-seccion">Estado del formulario · con errores</h2>
                  <p className="eq-banner" role="alert">
                    No se pudo guardar. Revisa {cantErrores} {cantErrores === 1 ? 'campo marcado' : 'campos marcados'}.
                  </p>
                  <ul className="eq-resumen-errores">
                    {camposConError.map((campo) => (
                      <li key={campo}>
                        <a className="eq-label" href={`#eq-${campo}`} onClick={(evento) => {
                          evento.preventDefault()
                          document.getElementById(`eq-${campo}`)?.focus()
                        }}>
                          {ETIQUETAS_CAMPOS[campo]}
                        </a>
                        <p className={`eq-resumen-errores__valor ${campo === 'modelo' ? 'eq-input--mono' : ''}`}>
                          {campo === 'categoria' ? CATEGORIAS.find((c) => c.id === form.categoria)?.nombre : form[campo]}
                        </p>
                        <p className="eq-error">{errores[campo]}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {errores.general && <p className="eq-banner" role="alert">{errores.general}</p>}
              <div className="eq-acciones">
                <Link to={RUTA_INVENTARIO} className="eq-cancelar" onClick={cancelar}>Cancelar</Link>
                <button
                  type="button"
                  className="eq-btn eq-btn--sec"
                  onClick={guardarBorrador}
                  disabled={guardando || (Boolean(avisoBorrador) && !avisoBorrador.error && form === formGuardado)}
                >
                  Guardar borrador
                </button>
                <button type="submit" className="eq-btn eq-btn--pri" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar equipo'}</button>
              </div>
              {avisoBorrador && (avisoBorrador.error || form === formGuardado) && (
                <p className={avisoBorrador.error ? 'eq-banner' : 'eq-aviso'} role={avisoBorrador.error ? 'alert' : 'status'}>
                  {avisoBorrador.texto}
                </p>
              )}
            </div>
          </form>
        </main>
      </div>

      <FooterEncargado />
    </div>
  )
}
