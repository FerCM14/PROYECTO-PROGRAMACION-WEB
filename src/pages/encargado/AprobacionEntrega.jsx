import { AprobacionesProvider } from '../../context/aprobaciones/AprobacionesContext'
import VistaAprobacionEntrega from '../../components/encargado/AprobacionEntrega.jsx'

export default function VistaAprobacionEntregaPage() {
  return <AprobacionesProvider><VistaAprobacionEntrega /></AprobacionesProvider>
}
