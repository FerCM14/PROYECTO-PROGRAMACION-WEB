# Préstamos de equipos de laboratorio

Aplicación React con Vite para visitantes, estudiantes y encargados.

## Ejecución

```sh
npm install
npm run dev
```

`npm run build` genera la aplicación en `dist`.

## Organización

- `src/main.jsx`: proveedores de contexto globales y datos de demostración.
- `src/App.jsx`: rutas públicas, de estudiante y de encargado.
- `src/modulos/<contexto>/`: un módulo por flujo funcional (inicio, cuentas, catalogo, solicitudes, reservas, aprobaciones, prestamos, reportes), cada uno con `context/`, `hooks/`, `services/`, `pages/` y `components/` cuando corresponde.
- `src/shared/`: lo que usan varios módulos (layout, rutas protegidas, páginas 403/404, `DatosContext`, servicios de almacenamiento y fechas).
- `public/`: favicon e imágenes de equipos y categorías.
- Los respaldos y temporales locales están excluidos del repositorio.

Se conserva la persistencia en localStorage. El contexto de datos mantiene la detección de cambios de las operaciones existentes para conservar su sincronización; el almacenamiento no es un servidor ni una base de datos compartida entre usuarios.

La organización de módulos, contextos y sus historias está documentada en `src/modulos/README.md`.

## Revisión del frontend de HU4

La bandeja usa `AprobacionesContext` para las escrituras y `ModalSolicitud` para los diálogos. `src/modulos/aprobaciones/services/Aprobaciones.js` reúne las consultas y operaciones de solicitudes utilizadas en la bandeja. Se agregaron filtros por equipo y rango de fechas, se corrigieron las rutas de retorno y la selección de navegación, y se utiliza la penalidad configurada del equipo en la constancia.

Verificación: `npm run build`, `npx eslint src` y `node --test tests/hu2-integracion.test.mjs`. También se comprobó en navegador aislado el flujo aprobar → entregar → constancia → recarga, la vista de vencidos y el acceso denegado. La aplicación sigue usando datos del navegador, sin backend.

Estas correcciones preparan el frontend de HU4; no equivalen a completar los servicios REST ni la base de datos de la entrega final. La disponibilidad por unidad y las situaciones de concurrencia necesitan pruebas específicas antes de esa integración.
