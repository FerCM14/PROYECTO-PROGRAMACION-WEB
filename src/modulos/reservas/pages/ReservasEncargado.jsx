import HeaderEncargado from '../../../shared/layout/Header/Header-Encargado'
import FooterEncargado from '../../../shared/layout/Footer/Footer-Encargado'
import Operacion from '../../../shared/layout/Operacion'
import { useReservas } from '../hooks/useReservas'
import { useCatalogo } from '../../catalogo/hooks/useCatalogo'
import { useCuentas } from '../../cuentas/hooks/useCuentas'
import { useActualizacion } from '../../../shared/hooks/useActualizacion'
import '../../cuentas/pages/GestionUsuarios.css'
export default function ReservasEncargado() {
  const { obtenerTodasLasReservas, calcularEstados } = useReservas()
  const { obtenerProducto } = useCatalogo()
  const { obtenerCuenta } = useCuentas()
  useActualizacion()
  const reservas = obtenerTodasLasReservas(); const estados = calcularEstados(reservas)
  return <div className="gu-pagina"><HeaderEncargado /><div className="gu-cuerpo"><aside><Operacion activo="reservas" /></aside><main className="gu-main"><h1>Reservas de equipos</h1><p>{reservas.length} reservas registradas</p><div className="gu-tabla"><table><thead><tr>{['Reserva','Estudiante','Equipo','Desde','Hasta','Estado'].map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{reservas.map((r) => {const c = obtenerCuenta(r.correo);return <tr key={r.id}><td>{r.id}</td><td>{c ? `${c.nombres} ${c.apellidos}` : r.correo}</td><td>{obtenerProducto(r.productoId)?.nombre || r.productoId}</td><td>{r.desde}</td><td>{r.hasta}</td><td>{estados[r.id]?.estado}</td></tr>})}</tbody></table>{!reservas.length && <p>Sin reservas registradas.</p>}</div></main></div><FooterEncargado /></div>
}
