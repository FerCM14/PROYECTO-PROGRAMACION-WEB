# Préstamos de equipos de laboratorio

Aplicación React con Vite para visitantes, estudiantes y encargados.

## Ejecución

```sh
npm install
npm run dev
```

`npm run build` genera la aplicación en `dist`.

## Organización

- `src/main.jsx`: rutas y proveedores de contexto.
- `src/pages`: páginas de las rutas. Componen las vistas de `components`, siguiendo los ejemplos de clase.
- `src/components`: vistas y estilos organizados por rol, además de encabezados, pies de página y navegación compartida.
- `src/context/cuentas/AuthContext.jsx`: estado de sesión, inicio y cierre de sesión mediante `useAuth`.
- `src/context/DatosContext.jsx`: actualización compartida de datos mediante `useActualizacion`.
- `src/data`: datos iniciales y operaciones de persistencia y reglas de préstamos existentes.
- `src/assets` y `public`: recursos gráficos.
- Los respaldos y temporales locales están excluidos del repositorio.

Las páginas delegan la interfaz a componentes, y los proveedores envuelven el router como en las guías de React. Se conserva la persistencia en localStorage. El contexto de datos mantiene la detección de cambios de las operaciones existentes para conservar su sincronización; el almacenamiento no es un servidor ni una base de datos compartida entre usuarios.

La organización de contextos y sus historias está documentada en `src/context/README.md`.

## Revisión del frontend de HU4

La bandeja usa `AprobacionesContext` para las escrituras y `ModalSolicitud` para los diálogos. `data/Aprobaciones.js` reúne las consultas y operaciones de solicitudes utilizadas en la bandeja. Se agregaron filtros por equipo y rango de fechas, se corrigieron las rutas de retorno y la selección de navegación, y se utiliza la penalidad configurada del equipo en la constancia.

Verificación: `npm run build`, `npx eslint src` y `node --test tests/hu2-integracion.test.mjs`. También se comprobó en navegador aislado el flujo aprobar → entregar → constancia → recarga, la vista de vencidos y el acceso denegado. La aplicación sigue usando datos del navegador, sin backend.

Estas correcciones preparan el frontend de HU4; no equivalen a completar los servicios REST ni la base de datos de la entrega final. La disponibilidad por unidad y las situaciones de concurrencia necesitan pruebas específicas antes de esa integración.
