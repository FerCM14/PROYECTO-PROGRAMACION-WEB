# Organización del frontend por contextos

El código de `src/` se agrupa por flujo funcional (contexto). Como no se recibieron códigos oficiales de historias de usuario, cada módulo reúne las historias de un mismo flujo.

```
src/
├── main.jsx          Monta los proveedores globales y siembra los datos de demostración
├── App.jsx           Define las rutas (públicas, de estudiante y de encargado)
├── shared/           Lo que usan varios módulos
│   ├── components/   RutaProtegida, ConstanciaEntrega
│   ├── layout/       Header/, Footer/ y Operacion (menú lateral del encargado)
│   ├── pages/        403 y 404
│   ├── context/      DatosContext (señal de actualización)
│   ├── hooks/        useActualizacion, usePanelEncargado
│   └── services/     almacenamiento, fechas, OperacionHu4, generarPdf, Panelencargado
└── modulos/<contexto>/
    ├── context/      Contexto y proveedor (XContext.jsx)
    ├── hooks/        Hook que consume el contexto (useX.js)
    ├── services/     Reglas de negocio y persistencia en localStorage
    ├── pages/        Pantallas enlazadas a una ruta, con su .css al lado
    └── components/   Piezas reutilizables dentro del módulo
```

| Módulo | Historias | Hook | Pantallas |
| --- | --- | --- | --- |
| inicio | Portada y reglas de préstamo | — | Inicio, ReglasPrestamo |
| cuentas | Iniciar/cerrar sesión, registrar cuentas, editar perfil, cambiar contraseña y gestionar usuarios | useAuth, useCuentas | LoginPage, RegisterPage, Recuperar, Cuenta, CuentaEncargado, RegistroEncargado, GestionUsuarios |
| catalogo | Consultar equipos, registrar/editar equipo, imágenes, unidades y condiciones de préstamo | useCatalogo | Catalogo, DetallesEquipo, FichaPublica, Inventario, EditarEquipo, CondicionPrestamo |
| solicitudes | Registrar, consultar y retirar solicitudes; lista de espera | useSolicitudes | FormularioSolicitud, Solicitudes, ListaEspera |
| reservas | Registrar, consultar y cancelar reservas y calcular su estado | useReservas | ReservaAnticipada, Reservas, Calendario, ReservasEncargado |
| aprobaciones | Filtrar bandeja, aprobar, rechazar y proponer fechas | useAprobaciones | AprobacionEntrega |
| prestamos | Registrar entrega, renovar, registrar devolución, deudas, retrasos y constancias | usePrestamos | RegistroEntrega, PrestamosVigentes, Devoluciones, Historial |
| reportes | Métricas del almacén y ranking de usuarios | — | Metricas, Ranking |

## Reglas de dependencia

- Una página importa los hooks y servicios de su propio módulo y, si los necesita, los de otros módulos o de `shared/`.
- `shared/` no importa pantallas de los módulos. Sí usa sus hooks y servicios: el layout, `RutaProtegida` y `403` usan `useAuth`/`useCuentas`; `Operacion` usa los hooks de solicitudes, préstamos, cuentas y reservas; `Panelencargado.js` lee encargados de `modulos/cuentas/services`. `ConstanciaEntrega` reutiliza los estilos de `modulos/prestamos/pages/RegistroEntrega.css`.
- Los servicios no importan React. Los hooks viven en `hooks/`.

## Notas

Los proveedores globales se montan en `main.jsx`. `AprobacionesProvider` se monta solo en la ruta de la bandeja (`/encargado/aprobacion-entrega`, en `App.jsx`). Cada contexto expone las operaciones de su historia y actualiza a sus consumidores al modificar datos. Los servicios conservan las reglas y la persistencia en localStorage; las funciones ajenas a React pueden seguir usándolos directamente. La migración de consumidores es gradual: no todas las pantallas consumen aún estos hooks.

DatosContext es infraestructura compartida para detectar cambios de las operaciones antiguas. No representa una historia de usuario. AuthContext conserva la sesión; CuentasContext agrupa operaciones de registro y administración.

DatosContext escucha notificaciones de escritura (`datos-actualizados`), cambios de otra pestaña y retorno del foco; no revisa localStorage con temporizadores. Las escrituras se centralizan en `shared/services/almacenamiento.js`.

Los .bak y scripts Python no son contextos ni dependencias de ejecución.
