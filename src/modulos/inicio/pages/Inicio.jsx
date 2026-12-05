import { imagenEquipo } from '../../../shared/utils/imagenes'
import { useActualizacion } from '../../../shared/hooks/useActualizacion'
import '../../../App.css'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { HeaderSegunSesion, FooterSegunSesion } from '../../../layout/SegunSesion'
import { useEquipo } from '../../equipos/hooks/useEquipo'

function Inicio() {
  const { PRODUCTOS, obtenerCategoria } = useEquipo()
  const navigate = useNavigate()
  const [termino, setTermino] = useState('')
  useActualizacion()

  // El término viaja al catálogo como ?q=..., que es lo que lee su buscador.
  const buscar = (e) => {
    e.preventDefault()
    const texto = termino.trim()
    navigate(texto ? `/catalogo?q=${encodeURIComponent(texto)}` : '/catalogo')
  }
  // Destacados: los 4 equipos del catálogo del API con más unidades libres.
  const equiposDestacados = [...PRODUCTOS]
    .sort((a, b) => (b.libres ?? 0) - (a.libres ?? 0) || a.id - b.id)
    .slice(0, 4)

  return (
    <>
      <HeaderSegunSesion />

      <main>
        <section className="Grande">
          <div className="Grande-content">
            <div className="Grande-text">
              <h1>
                Reserva el equipo del laboratorio antes de tu práctica
              </h1>

              <p>
                Busca por equipo o categoría, revisa cuántas unidades hay
                libres y solicita el préstamo con tus fechas. Recojo en el
                Almacén H-102.
              </p>

              <form className="search-box" role="search" onSubmit={buscar}>
                <input
                  type="text"
                  placeholder="Busca un equipo: «osciloscopio» o «robótica»"
                  aria-label="Buscar equipo"
                  value={termino}
                  onChange={(e) => setTermino(e.target.value)}
                />

                <button type="submit">
                  Buscar
                </button>
              </form>
            </div>

            <div className="Grande-image">
              <img src="/imagenes/almacen.svg" alt="Ilustración del almacén de equipos" />
            </div>
          </div>
        </section>

        <section className="Equipos_des">
          <h2>Equipos destacados</h2>

          <button
            className="ver-catalogo"
            onClick={() => navigate('/catalogo')}
          >
            Ver todo el catálogo →
          </button>

          {equiposDestacados.map((equipo) => (
            <article
              className="Equipos"
              key={equipo.id}
              onClick={() => navigate(`/equipo/${equipo.id}`)}
            >
              <div className="Equipos-img-placeholder">
                {imagenEquipo(equipo) && (
                  <img
                    src={imagenEquipo(equipo)}
                    alt={equipo.nombre}
                  />
                )}
              </div>

              <div className="Equipos-info">
                <h3>{equipo.nombre}</h3>

                <p className="sub">
                  {equipo.marca} · {obtenerCategoria(equipo.categoria)?.nombre}
                </p>

                {/* Contadores del API: también llegan sin sesión (las unidades solo se listan con sesión). */}
                <p className={`status ${equipo.libres > 0 ? 'green' : 'orange'}`}>
                  {equipo.libres} / {equipo.activas} libres
                </p>
              </div>
            </article>
          ))}
        </section>

        <section className="Pasos">
          <article className="Instrucciones">
            <span className="step-num">1</span>
            <div className="step-content">
              <h6>Solicita con anticipación</h6>
              <p>El encargado responde en un máximo de 24 horas hábiles.</p>
            </div>
          </article>

          <article className="Instrucciones">
            <span className="step-num">2</span>
            <div className="step-content">
              <h6>Recoge con tu carné</h6>
              <p>Verifica los accesorios en la entrega y firma la constancia.</p>
            </div>
          </article>

          <article className="Instrucciones">
            <span className="step-num">3</span>
            <div className="step-content">
              <h6>Devuelve a tiempo</h6>
              <p>Cada día de retraso genera penalidad y bloquea nuevos préstamos.</p>
            </div>
          </article>
        </section>
      <br />
      <br />
      <br />
      <br />
      <br />
      <br />
      <br />
      <br />
      </main>

      <FooterSegunSesion />
    </>
  )
}

export default Inicio