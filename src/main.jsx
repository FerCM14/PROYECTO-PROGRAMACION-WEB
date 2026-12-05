import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import './index.css'
import App from './App.jsx'

// Un contexto por entidad (VISTAS -> CONTEXTOS -> API)
import { CatalogosProvider } from './shared/context/CatalogosContext.jsx'
import { UsuarioProvider } from './modulos/usuarios/context/UsuarioContext.jsx'
import { EquipoProvider } from './modulos/equipos/context/EquipoContext.jsx'
import { PrestamoProvider } from './modulos/prestamos/context/PrestamoContext.jsx'
import { ReservasProvider } from './modulos/reservas/context/ReservasContext.jsx'
import { ReportesProvider } from './modulos/reportes/context/ReportesContext.jsx'

// Los datos vienen del API REST (VITE_API_URL); ya no se siembran cuentas demo en el navegador.

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* Listas fijas del API (GET /catalogos): las usan el resto de contextos */}
    <CatalogosProvider>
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
    </CatalogosProvider>
  </StrictMode>,
)
