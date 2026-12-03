import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import './index.css'
import App from './App.jsx'

// Un contexto por entidad (VISTAS -> CONTEXTOS -> API)
import { UsuarioProvider } from './modulos/usuarios/context/UsuarioContext.jsx'
import { EquipoProvider } from './modulos/equipos/context/EquipoContext.jsx'
import { PrestamoProvider } from './modulos/prestamos/context/PrestamoContext.jsx'
import { ReservasProvider } from './modulos/reservas/context/ReservasContext.jsx'
import { ReportesProvider } from './modulos/reportes/context/ReportesContext.jsx'

import { sembrarCuentasDemo } from './modulos/usuarios/services/cuentas.js'
import { sembrarEncargadosDemo } from './modulos/usuarios/services/Encargadosstorage.js'

sembrarCuentasDemo()
sembrarEncargadosDemo()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <UsuarioProvider>
      <EquipoProvider>
        <PrestamoProvider>
          <ReservasProvider>
            <ReportesProvider>
              <App />
            </ReportesProvider>
          </ReservasProvider>
        </PrestamoProvider>
      </EquipoProvider>
    </UsuarioProvider>
  </StrictMode>,
)
