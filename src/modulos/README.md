# Organización del frontend por entidades

Arquitectura: **VISTAS → CONTEXTOS (uno por entidad) → servicios / API**.

```
src/
├── main.jsx          Monta los proveedores y siembra los datos de demostración
├── App.jsx           Define las 33 rutas (públicas, de estudiante y de encargado)
├── layout/           Estructura de la aplicación
│   ├── Header/       Cabeceras (visitante, estudiante, encargado) y MenuCuenta
│   ├── Footer/       Pies de página
│   ├── Operacion.jsx Menú lateral del encargado (lee datos con hooks)
│   ├── SegunSesion.jsx Cabecera y pie según el rol con sesión (Inicio, Reglas)
│   └── pages/        403 y 404
├── shared/           Piezas sin entidad
│   ├── components/   ConstanciaEntrega (+ su .css)
│   ├── hooks/        useActualizacion, useUltimaSincronizacion
│   └── utils/        almacenamiento, fechas, fechasCalendario, generarPdf,
│                     imagenes, OperacionHu4, sincronizacion
└── modulos/<entidad>/
    ├── context/      Contexto y proveedor (XContext.jsx)
    ├── hooks/        Hook que consume el contexto (useX.js)
    ├── services/     Reglas de negocio y persistencia en localStorage
    ├── pages/        Pantallas enlazadas a una ruta, con su .css al lado
    └── components/   Piezas reutilizables dentro del módulo
```

## Entidades y contextos

| Módulo | Contexto / hook | Endpoints previstos | Pantallas |
| --- | --- | --- | --- |
| equipos | `EquipoContext` / `useEquipo` | `/productos`, `/equipos` | Catalogo, DetallesEquipo, FichaPublica, Inventario, EditarEquipo, CondicionPrestamo |
| usuarios | `UsuarioContext` / `useUsuario` | `/auth`, `/usuarios` | LoginPage, RegisterPage, Recuperar, Cuenta, CuentaEncargado, RegistroEncargado, GestionUsuarios (+ `RutaProtegida`) |
| prestamos | `PrestamoContext` / `usePrestamo` | `/prestamos` | FormularioSolicitud, Solicitudes, ListaEspera, AprobacionEntrega, RegistroEntrega, PrestamosVigentes, Devoluciones, Historial |
| reservas | `ReservasContext` / `useReservas` | `/reservas` | ReservaAnticipada, Reservas, Calendario, ReservasEncargado |
| reportes | `ReportesContext` / `useReportes` | `/reportes` | Metricas, Ranking |
| inicio | — (contenido estático en `contenido/`) | — | Inicio, ReglasPrestamo |

Reservas y reportes se mantienen aparte: no se mezclan con Equipo, Usuario ni Préstamo.

Cada contexto expone operaciones con nombre de dominio que corresponden a un endpoint, por ejemplo:

- `usePrestamo`: `solicitar`, `retirar`, `aprobar`, `rechazar`, `reprogramar`, `registrarEntrega`, `renovar`, `registrarDevolucion`.
- `useEquipo`: `registrarEquipo`, `actualizarEquipo`, `eliminarEquipo`, `guardarCondiciones`, `registrarUnidad`, `cambiarEstadoUnidad`.
- `useUsuario`: `iniciarSesion`, `cerrarSesion`, `registrarCuenta`, `actualizarPerfil`, `cambiarContrasena`, `restablecerContrasena`, `bloquearCuenta`, `registrarEncargado`.

## Historias de usuario

| HU | Tema | Módulos |
| --- | --- | --- |
| HU-1 | Cuenta y acceso | usuarios |
| HU-2 | Inventario | equipos |
| HU-3 | Catálogo y solicitud | equipos, prestamos |
| HU-4 | Aprobación y entrega | prestamos |
| HU-5 | Devoluciones | prestamos |
| HU-6 | Reservas | reservas |
| HU-7 | Métricas y usuarios | reportes, usuarios |

## Reglas de dependencia

- Las páginas y componentes de `modulos/`, `layout/` y `shared/` **no importan `services/`**: solo hooks. Una vista que necesita dos entidades usa dos hooks (por ejemplo `useEquipo()` y `usePrestamo()`).
- Un contexto solo importa los servicios de su propia entidad.
- `shared/` no importa nada de `modulos/` ni de `layout/`.
- Los servicios no importan React. Cuando una regla cruza entidades (por ejemplo, el cupo de un equipo depende de los préstamos activos), el import lleva un comentario `TODO(API)`: esa regla pasará al servidor cuando exista la API.

## Notas

Los proveedores se montan en `main.jsx` (Usuario → Equipo → Préstamo → Reservas → Reportes). No hay un contexto genérico de "datos": cada contexto de entidad llama a `useActualizacion()` y se vuelve a pintar (junto con sus consumidores) cuando cambian los datos guardados.

`useActualizacion` (en `shared/hooks`) es infraestructura, no una entidad. Escucha notificaciones de escritura (`datos-actualizados`), cambios de otra pestaña y el retorno del foco; no revisa localStorage con temporizadores. Las escrituras se centralizan en `shared/utils/almacenamiento.js`.
