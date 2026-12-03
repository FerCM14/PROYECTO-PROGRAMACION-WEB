# Préstamos de equipos de laboratorio

Aplicación React con Vite para visitantes, estudiantes y encargados.

## Ejecución

```sh
npm install
npm run dev
```

Luego abre `http://localhost:5173` (o la dirección que aparezca en la terminal).

- `npm run build` genera la aplicación en `dist`.
- `npm run lint` revisa el código con ESLint.
- `npm test` ejecuta las pruebas de `tests/` (equivale a `node --test`).

## Cuentas de prueba

Las cuentas se crean solas al abrir la aplicación; no hace falta registrarse.

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Estudiante | `estudiante@aloe.ulima.edu.pe` | Prueba123 |
| Encargado (aprobado) | `encargado@ulima.edu.pe` | Prueba123 |
| Encargado (pendiente) | `pendiente@ulima.edu.pe` | Prueba123 |

### Qué probar

- Estudiante: entra a `/cuenta`. Si abre una ruta de encargado, ve el error 403.
- Encargado aprobado: entra al panel `/encargado/inventario` y puede editar su cuenta en `/encargado/cuenta`. Si abre una ruta de estudiante, ve el error 403.
- Encargado pendiente: no puede iniciar sesión; el sistema avisa que su cuenta está pendiente de aprobación.
- Sin sesión: si abre una ruta protegida, es enviado a `/login`.

### Restablecer los datos

Si algo quedó modificado: F12 → Application → Local Storage → Clear All y recarga la página.

## Organización

La arquitectura es **VISTAS → CONTEXTOS (uno por entidad) → servicios / API**:

| Entidad | Contexto | Hook | Endpoints previstos |
| --- | --- | --- | --- |
| Equipo | `EquipoContext` | `useEquipo` | `/productos`, `/equipos` |
| Usuario | `UsuarioContext` | `useUsuario` | `/auth`, `/usuarios` |
| Préstamo | `PrestamoContext` | `usePrestamo` | `/prestamos` |
| Reserva (aparte) | `ReservasContext` | `useReservas` | `/reservas` |
| Reportes (aparte) | `ReportesContext` | `useReportes` | `/reportes` |

- `src/main.jsx`: proveedores globales y datos de demostración.
- `src/App.jsx`: rutas públicas, de estudiante y de encargado.
- `src/layout/`: cabeceras, pies (`SegunSesion` elige los del rol con sesión en las páginas públicas), menú lateral del encargado (`Operacion`) y páginas 403/404.
- `src/modulos/<entidad>/`: `context/`, `hooks/`, `services/`, `pages/` y `components/`.
- `src/shared/`: piezas sin entidad (`useActualizacion`, `ConstanciaEntrega` y `utils/`: almacenamiento, fechas, PDF, imágenes, sincronización).
- `public/`: favicon e imágenes de equipos y categorías.

Las páginas y componentes no importan `services/`: solo usan hooks. La persistencia sigue en localStorage; no hay servidor ni base de datos compartida entre usuarios. El detalle está en `src/modulos/README.md`.

## Revisión del frontend de HU-4

La bandeja de aprobación usa `usePrestamo` (aprobar, rechazar, reprogramar) y `ModalSolicitud` para los diálogos. Las reglas viven en `src/modulos/prestamos/services/Aprobaciones.js`. Se agregaron filtros por equipo y rango de fechas, se corrigieron las rutas de retorno y la selección de navegación, y se usa la penalidad configurada del equipo en la constancia.

Estas correcciones preparan el frontend de HU-4; no equivalen a completar los servicios REST ni la base de datos de la entrega final. La disponibilidad por unidad y las situaciones de concurrencia necesitan pruebas específicas antes de esa integración.
