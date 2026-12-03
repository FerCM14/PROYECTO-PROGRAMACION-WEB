import { useLocation, useNavigate } from 'react-router-dom'
import { contarUnidades } from '../../modulos/catalogo/services/Inventario'
import { useSolicitudes } from '../../modulos/solicitudes/hooks/useSolicitudes'
import { usePrestamos } from '../../modulos/prestamos/hooks/usePrestamos'
import { useCuentas } from '../../modulos/cuentas/hooks/useCuentas'
import { useReservas } from '../../modulos/reservas/hooks/useReservas'
import { hoyISO } from '../services/fechas'
import { useActualizacion } from '../hooks/useActualizacion'
import './Operacion.css'
const grupos = [
  ['Operación', [
    ['inventario', 'Inventario', '/encargado/inventario'],
    ['solicitudes', 'Solicitudes', '/encargado/aprobacion-entrega'],
    ['prestamos', 'Préstamos vigentes', '/encargado/prestamos-vigentes'],
    ['vencidos', 'Vencidos', '/encargado/prestamos-vigentes?vencidos=1'],
    ['devoluciones', 'Devoluciones', '/encargado/devoluciones']]],
  ['Complementarios', [
    ['reservas', 'Reservas', '/encargado/reservas'],
    ['espera', 'Lista de espera', '/encargado/lista-espera'],
    ['tablero', 'Tablero', '/encargado/metricas'],
    ['usuarios', 'Usuarios', '/encargado/usuarios']]]]
export default function Operacion({ activo = 'inventario' }) {
  const { obtenerPrestamos } = usePrestamos()
  const { obtenerTodasLasReservas } = useReservas()
  const { obtenerTodasLasSolicitudes } = useSolicitudes()
  const { obtenerCuentas } = useCuentas()
  useActualizacion()
  const navigate = useNavigate()
  const location = useLocation()
  const solicitudes = obtenerTodasLasSolicitudes()
  const prestamos = obtenerPrestamos().filter((p) => p.estado === 'Entregado')
  const conteos = {
    inventario: contarUnidades(), solicitudes: solicitudes.filter((s) => s.estado === 'Enviada').length,
    prestamos: prestamos.length, vencidos: prestamos.filter((p) => p.hasta < hoyISO()).length,
    devoluciones: null, reservas: obtenerTodasLasReservas().length,
    espera: solicitudes.filter((s) => s.estado === 'Enviada').length,
    usuarios: obtenerCuentas().filter((c) => c.rol === 'estudiante').length }
  const rutaActiva = grupos.flatMap(([, enlaces]) => enlaces).find(([, , ruta]) => ruta.split('?')[0] === location.pathname)
  const seleccionado = location.search.includes('vencidos=1') ? 'vencidos' : rutaActiva?.[0] || activo
  return <nav className="ope-menu" aria-label="Panel del encargado">
    {grupos.map(([nombre, enlaces]) => <section key={nombre}>
      <p className="ope-menu__grupo">{nombre}</p>
      <ul className="ope-menu__lista">{enlaces.map(([id, etiqueta, ruta]) => <li key={id}>
        <button type="button" className={`ope-menu__item ${seleccionado === id ? 'is-activo' : ''}`} aria-current={seleccionado === id ? 'page' : undefined} onClick={() => navigate(ruta)}>
          <span>{etiqueta}</span>
          {id !== 'tablero' && <span className={`ope-menu__cant ope-menu__cant--${id}`}>{conteos[id] ?? '—'}</span>}
        </button>
      </li>)}</ul>
    </section>)}
  </nav>
}
