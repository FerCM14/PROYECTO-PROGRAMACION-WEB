import { createBrowserRouter, RouterProvider } from 'react-router-dom'

import RutaProtegida from './shared/components/RutaProtegida.jsx'
import Error403 from './shared/pages/403.jsx'
import NotFound from './shared/pages/404.jsx'

// INICIO
import Inicio from './modulos/inicio/pages/Inicio.jsx'
import ReglasPrestamo from './modulos/inicio/pages/ReglasPrestamo.jsx'

// CUENTAS
import LoginPage from './modulos/cuentas/pages/LoginPage.jsx'
import Register from './modulos/cuentas/pages/RegisterPage.jsx'
import RecuperarContrasena from './modulos/cuentas/pages/Recuperar.jsx'
import MiCuenta from './modulos/cuentas/pages/Cuenta.jsx'
import CuentaEncargado from './modulos/cuentas/pages/CuentaEncargado.jsx'
import RegistroEncargado from './modulos/cuentas/pages/RegistroEncargado.jsx'
import GestionUsuarios from './modulos/cuentas/pages/GestionUsuarios.jsx'

// CATÁLOGO
import Catalogo from './modulos/catalogo/pages/Catalogo.jsx'
import DetallesEquipo from './modulos/catalogo/pages/DetallesEquipo.jsx'
import FichaPublica from './modulos/catalogo/pages/FichaPublica.jsx'
import Inventario from './modulos/catalogo/pages/Inventario.jsx'
import EditarEquipo from './modulos/catalogo/pages/EditarEquipo.jsx'
import CondicionPrestamo from './modulos/catalogo/pages/CondicionPrestamo.jsx'

// SOLICITUDES
import FormularioSolicitud from './modulos/solicitudes/pages/FormularioSolicitud.jsx'
import Solicitudes from './modulos/solicitudes/pages/Solicitudes.jsx'
import ListaEspera from './modulos/solicitudes/pages/ListaEspera.jsx'

// RESERVAS
import ReservaAnticipada from './modulos/reservas/pages/ReservaAnticipada.jsx'
import Reservas from './modulos/reservas/pages/Reservas.jsx'
import Calendario from './modulos/reservas/pages/Calendario.jsx'
import ReservasEncargado from './modulos/reservas/pages/ReservasEncargado.jsx'

// APROBACIONES
import { AprobacionesProvider } from './modulos/aprobaciones/context/AprobacionesContext.jsx'
import AprobacionEntrega from './modulos/aprobaciones/pages/AprobacionEntrega.jsx'

// PRÉSTAMOS
import RegistroEntrega from './modulos/prestamos/pages/RegistroEntrega.jsx'
import PrestamosVigentes from './modulos/prestamos/pages/PrestamosVigentes.jsx'
import Devoluciones from './modulos/prestamos/pages/Devoluciones.jsx'
import Historial from './modulos/prestamos/pages/Historial.jsx'

// REPORTES
import Metricas from './modulos/reportes/pages/Metricas.jsx'
import Ranking from './modulos/reportes/pages/Ranking.jsx'

const router = createBrowserRouter([
  // GLOBAL
  { path: '/', element: <Inicio /> },
  { path: '/reglas-prestamo', element: <ReglasPrestamo /> },

  // VISITANTE (públicas)
  { path: '/inicio', element: <FichaPublica /> },
  { path: '/equipo/:id', element: <FichaPublica /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/recuperar', element: <RecuperarContrasena /> },
  { path: '/register', element: <Register /> },
  { path: 'visitante/cata/:id', element: <FichaPublica /> },
  { path: '/registroencargado', element: <RegistroEncargado /> },

  // CATÁLOGO (públicas: el visitante lo ve en modo lectura)
  { path: '/catalogo', element: <Catalogo /> },
  { path: '/catalogo/:id', element: <DetallesEquipo /> },

  // ESTUDIANTE (protegidas)
  {
    element: <RutaProtegida roles={['estudiante']} />,
    children: [
      { path: '/cuenta', element: <MiCuenta /> },
      { path: '/catalogo/:id/solicitar', element: <FormularioSolicitud /> },
      { path: '/reserva-anticipada', element: <ReservaAnticipada /> },
      { path: '/estudiante/mis-reservas', element: <Reservas /> },
      { path: '/estudiante/mis-solicitudes', element: <Solicitudes /> },
      { path: '/estudiante/calendario', element: <Calendario /> },
    ],
  },

  // ENCARGADO (protegidas)
  {
    element: <RutaProtegida roles={['encargado']} />,
    children: [
      {
        path: '/encargado/aprobacion-entrega',
        element: <AprobacionesProvider><AprobacionEntrega /></AprobacionesProvider>,
      },
      { path: '/encargado/condicion-prestamo', element: <CondicionPrestamo /> },
      { path: '/encargado/devoluciones', element: <Devoluciones /> },
      { path: '/encargado/editar-equipo', element: <EditarEquipo /> },
      { path: '/encargado/usuarios', element: <GestionUsuarios /> },
      { path: '/encargado/historial', element: <Historial /> },
      { path: '/encargado/inventario', element: <Inventario /> },
      { path: '/encargado/lista-espera', element: <ListaEspera /> },
      { path: '/encargado/metricas', element: <Metricas /> },
      { path: '/encargado/prestamos-vigentes', element: <PrestamosVigentes /> },
      { path: '/encargado/reservas', element: <ReservasEncargado /> },
      { path: '/encargado/ranking', element: <Ranking /> },
      { path: '/encargado/registro-entrega', element: <RegistroEntrega /> },
      { path: '/encargado/cuenta', element: <CuentaEncargado /> },
    ],
  },

  // COMÚN
  { path: '/403', element: <Error403 /> },
  { path: '*', element: <NotFound /> },
])

export default function App() {
  return <RouterProvider router={router} />
}
