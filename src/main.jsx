import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import './index.css'
import App from './App.jsx'

import { DatosProvider } from './shared/context/DatosContext.jsx'
import { AuthProvider } from './modulos/cuentas/context/AuthContext.jsx'
import { CuentasProvider } from './modulos/cuentas/context/CuentasContext.jsx'
import { CatalogoProvider } from './modulos/catalogo/context/CatalogoContext.jsx'
import { SolicitudesProvider } from './modulos/solicitudes/context/SolicitudesContext.jsx'
import { ReservasProvider } from './modulos/reservas/context/ReservasContext.jsx'
import { PrestamosProvider } from './modulos/prestamos/context/PrestamosContext.jsx'

import { sembrarCuentasDemo } from './modulos/cuentas/services/cuentas.js'
import { sembrarEncargadosDemo } from './modulos/cuentas/services/Encargadosstorage.js'

sembrarCuentasDemo()
sembrarEncargadosDemo()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <DatosProvider>
        <CuentasProvider>
          <CatalogoProvider>
            <SolicitudesProvider>
              <ReservasProvider>
                <PrestamosProvider>
                  <App />
                </PrestamosProvider>
              </ReservasProvider>
            </SolicitudesProvider>
          </CatalogoProvider>
        </CuentasProvider>
      </DatosProvider>
    </AuthProvider>
  </StrictMode>,
)
