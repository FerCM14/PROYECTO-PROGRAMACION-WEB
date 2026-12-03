import { createBrowserRouter, RouterProvider } from 'react-router-dom'

import RutaProtegida from './modulos/usuarios/components/RutaProtegida.jsx'
import Error403 from './layout/pages/403.jsx'
import NotFound from './layout/pages/404.jsx'

// INICIO
import Inicio from './modulos/inicio/pages/Inicio.jsx'
import ReglasPrestamo from './modulos/inicio/pages/ReglasPrestamo.jsx'

// USUARIOS
import LoginPage from './modulos/usuarios/pages/LoginPage.jsx'
import Register from './modulos/usuarios/pages/RegisterPage.jsx'
import RecuperarContrasena from './modulos/usuarios/pages/Recuperar.jsx'
import MiCuenta from './modulos/usuarios/pages/Cuenta.jsx'
import CuentaEncargado from './modulos/usuarios/pages/CuentaEncargado.jsx'
import RegistroEncargado from './modulos/usuarios/pages/RegistroEncargado.jsx'
import GestionUsuarios from './modulos/usuarios/pages/GestionUsuarios.jsx'

// EQUIPOS
import Catalogo from './modulos/equipos/pages/Catalogo.jsx'
import DetallesEquipo from './modulos/equipos/pages/DetallesEquipo.jsx'
import FichaPublica from './modulos/equipos/pages/FichaPublica.jsx'
import Inventario from './modulos/equipos/pages/Inventario.jsx'
import EditarEquipo from './modulos/equipos/pages/EditarEquipo.jsx'
import CondicionPrestamo from './modulos/equipos/pages/CondicionPrestamo.jsx'

// PRÉSTAMOS (solicitud, aprobación, entrega y devolución)
import FormularioSolicitud from './modulos/prestamos/pages/FormularioSolicitud.jsx'
import Solicitudes from './modulos/prestamos/pages/Solicitudes.jsx'
import ListaEspera from './modulos/prestamos/pages/ListaEspera.jsx'

// RESERVAS
import ReservaAnticipada from './modulos/reservas/pages/ReservaAnticipada.jsx'
import Reservas from './modulos/reservas/pages/Reservas.jsx'
import Calendario from './modulos/reservas/pages/Calendario.jsx'
import ReservasEncargado from './modulos/reservas/pages/ReservasEncargado.jsx'

import AprobacionEntrega from './modulos/prestamos/pages/AprobacionEntrega.jsx'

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
      { path: '/encargado/aprobacion-entrega', element: <AprobacionEntrega /> },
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
