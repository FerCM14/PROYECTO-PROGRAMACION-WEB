// Cabecera y pie de las páginas públicas (Inicio, Reglas del préstamo).
// Muestran la versión del rol con sesión iniciada para que la portada
// "Almacén de Equipos" no aparente que la sesión se cerró.
import { useUsuario } from '../modulos/usuarios/hooks/useUsuario'
import HeaderVisitante from './Header/Header-Visitante'
import HeaderEstudiante from './Header/Header-Estudiante'
import HeaderEncargado from './Header/Header-Encargado'
import FooterVisitante from './Footer/Footer-Visitante'
import FooterEstudiante from './Footer/Footer-Estudiante'
import FooterEncargado from './Footer/Footer-Encargado'

// Se lee la sesión guardada en cada render (igual que HeaderEstudiante):
// si la cuenta fue bloqueada, obtenerSesion devuelve null y se ve como visitante.
function useRolDeSesion() {
  const { obtenerSesion } = useUsuario()
  return obtenerSesion()?.rol ?? 'visitante'
}

export function HeaderSegunSesion() {
  const rol = useRolDeSesion()
  if (rol === 'encargado') return <HeaderEncargado />
  if (rol === 'estudiante') return <HeaderEstudiante />
  return <HeaderVisitante />
}

export function FooterSegunSesion() {
  const rol = useRolDeSesion()
  if (rol === 'encargado') return <FooterEncargado />
  if (rol === 'estudiante') return <FooterEstudiante />
  return <FooterVisitante />
}
