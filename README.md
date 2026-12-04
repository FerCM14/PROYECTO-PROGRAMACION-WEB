# Préstamos de equipos de almacén – Frontend

Aplicación web en React y Vite para la gestión de préstamos de equipos del almacén, con vistas para visitantes, estudiantes y encargados. Consume el API REST [PROYECTO-PROGRAMACION-WEB-API](https://github.com/Rowiilxz/PROYECTO-PROGRAMACION-WEB-API): todos los datos de HU-1 a HU-4 vienen del API y se guardan en PostgreSQL (Neon).

## Despliegue

| Pieza | URL |
| --- | --- |
| Aplicativo web (Vercel) | https://proyecto-programacion-web-xi.vercel.app |
| API REST (Render) | https://proyecto-programacion-web-api-02nz.onrender.com |
| Estado del API | https://proyecto-programacion-web-api-02nz.onrender.com/health |

El API usa el plan gratuito de Render: tras un periodo sin uso, la primera petición puede tardar unos 50 segundos.

En Vercel se configura:

- Variable de entorno `VITE_API_URL` con la URL del API, sin barra final. Se aplica al compilar, así que al cambiarla hay que volver a desplegar.
- Build Command `npm run build` y carpeta de salida `dist`.
- `vercel.json` redirige todas las rutas a `index.html`, para que recargar una ruta interna no dé 404.

En el API, la variable `CORS_ORIGINS` debe incluir el dominio de Vercel.

## Ejecución local

Requiere Node.js y el API en ejecución (por defecto en `http://localhost:3000`).

```sh
npm install
cp .env.example .env.local   # VITE_API_URL=http://localhost:3000
npm run dev
```

Luego abre `http://localhost:5173`.

- `npm run build` genera la aplicación en `dist`.
- `npm run lint` revisa el código con ESLint.
- `npm test` ejecuta las pruebas de `tests/` con un API simulado.

## Funcionalidades (HU-1 a HU-4)

| Historia | Qué incluye | Endpoints |
| --- | --- | --- |
| HU-1 Cuenta y acceso | Registro de estudiante y de encargado, inicio y cierre de sesión, rutas protegidas por rol (403), edición de cuenta, cambio y recuperación de contraseña, aprobación de encargados | `/auth`, `/usuarios` |
| HU-2 Inventario | Equipos (productos) con fotos y accesorios, unidades con código y ubicación, estados con motivo, condiciones de préstamo, filtros y ficha pública | `/productos`, `/equipos` |
| HU-3 Catálogo y solicitud | Catálogo paginado con filtros y orden, detalle con disponibilidad, solicitud de préstamo y "Mis solicitudes" con retiro | `/productos`, `/prestamos` |
| HU-4 Aprobación y entrega | Bandeja con filtros y contadores, aprobar con asignación de unidad, rechazar o reprogramar, registro de entrega, constancia para ambas partes, préstamos vigentes y vencidos | `/prestamos/bandeja`, `/prestamos/vigentes`, `/prestamos/:id/...` |

### Cuentas

- **Estudiante:** se registra en `/register` con su correo institucional y entra de inmediato.
- **Encargado:** se registra en `/registroencargado`. Su cuenta queda pendiente hasta que otro encargado activo la apruebe en *Usuarios* (`/encargado/usuarios`).

## Organización

La arquitectura es **VISTAS → CONTEXTOS (uno por entidad) → SERVICIOS → API REST**:

| Entidad | Contexto | Hook | Endpoints |
| --- | --- | --- | --- |
| Equipo | `EquipoContext` | `useEquipo` | `/productos`, `/equipos` |
| Usuario | `UsuarioContext` | `useUsuario` | `/auth`, `/usuarios` |
| Préstamo | `PrestamoContext` | `usePrestamo` | `/prestamos` |

- `src/shared/api.js`: cliente HTTP común (`apiGet`, `apiPost`, `apiPut`, `apiDelete`) con async/await; envía el token JWT y convierte los errores del API en `ErrorApi`.
- `src/shared/estados.js`: correspondencia entre los estados del API (`pendiente`, `aprobado`, `activo`, `devuelto`, `rechazado`) y los de las vistas (Enviada, Aprobada, Entregada, Devuelta, Rechazada).
- `src/App.jsx`: rutas públicas, de estudiante y de encargado.
- `src/layout/`: cabeceras, pies, menú lateral del encargado (`Operacion`) y páginas 403/404.
- `src/modulos/<entidad>/`: `context/`, `hooks/`, `services/`, `pages/` y `components/`.
- `public/`: favicon e imágenes de equipos y categorías.

Las páginas cargan y actualizan sus datos con `useState` y `useEffect` a través de los hooks; no importan los servicios directamente. En el navegador solo se guarda la sesión (token y usuario actual).

Las pantallas de reservas, calendario y tablero de métricas pertenecen a historias posteriores (HU-5 a HU-7), fuera del alcance de esta entrega, y no están conectadas al API.
