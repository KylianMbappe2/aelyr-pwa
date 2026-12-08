# Tabla de correspondencia — Aelyr PWA

Qué pantalla o parte de Aelyr cumple cada característica obligatoria. Se envía al docente por comentario privado antes de programar.

**Módulos elegidos:** Splash, Home, Calendario de contenido, Pendientes, Ficha de pieza (CSR y SSR) y Marcas.

| ID | Característica | Dónde se cumple en Aelyr | Fase |
|---|---|---|---|
| C1 | App shell y repositorio | Barra superior con marca activa y estado de conexión + menú inferior (Inicio, Calendario, Pendientes con contador, Marcas); las vistas solo cambian `#contenido`. Repo `aelyr-pwa` con un commit por fase. | 0–1 |
| C2 | Manifiesto instalable | `manifest.json`: `display: standalone`, íconos 192 y 512 (y maskable) con el logo de Aelyr, `background_color` y `theme_color` `#000000`, igual al fondo de la app. | 2 |
| C3 | Service worker y offline | `sw.js` precarga el shell; sin red se abren Inicio, Calendario, Marcas y las fichas ya vistas; si no hay nada, `offline.html`. | 3, 7 |
| C4 | Estrategias de caché | Cache First: shell, CSS, JS, íconos. Network First: `/api/*` y `data/*.json` (marcas y piezas). Stale-While-Revalidate: imágenes de piezas. Navegación a `/pieza/:id`: Network First con respaldo offline. | 7 |
| C5 | Vistas CSR y ficha SSR hidratada | CSR: Inicio, Calendario, Pendientes, Marcas y `#/pieza/:id`. SSR: `/pieza/:id` la arma el servidor con el contenido de la pieza; `ficha.js` la hidrata (aprobar, pedir cambios, cámara, compartir) sin recargar. | 4, 11 |
| C6 | Splash y Home con botón de instalación | Splash negro con el logo al abrir; Home con saludo, marca activa, piezas por aprobar, próximas publicaciones y botón «Instalar Aelyr» (`beforeinstallprompt`; en iPhone, instrucciones de «Agregar a inicio»). | 5 |
| C7 | IndexedDB y localStorage | IndexedDB: piezas y marcas para offline, cola de solicitudes y fotos de material. localStorage: marca activa, mes visto y preferencia de avisos. | 6 |
| C8 | Background Sync sin duplicados | En la ficha y en Pendientes, «Aprobar» o «Pedir cambios» sin red se guarda en la cola con un `id` generado en el cliente; se envía con `sync` (o con `online` si no hay `SyncManager`). El servidor ignora un `id` repetido. | 8 |
| C9 | Actualización del SW con aviso | Al detectar una versión nueva aparece «Hay una versión nueva de Aelyr · Actualizar»; al aceptar, `SKIP_WAITING`, recarga y se borran cachés viejas. | 9 |
| C10 | Notificaciones push | Suscripción con VAPID desde Home; el servidor envía «Aelyr · Pieza por aprobar» con el título de la pieza; al tocarla abre su ficha. Cuando alguien aprueba o pide cambios, el servidor avisa al resto del equipo («Aelyr · Pieza aprobada» / «Aelyr · Cambios pedidos»), sin avisar a quien la envió. Aviso local cuando una solicitud en cola se sincroniza. | 10 |
| C11 | Elemento físico con alternativa | Cámara en la ficha («Tomar foto del material», `getUserMedia`); si se niega el permiso o no hay cámara, se ofrece elegir un archivo. Además vibración al aprobar y compartir la pieza (Web Share, con copia del enlace como alternativa). | 11 |
| C12 | Pruebas y publicación | `npm test` (node:test), casos CP en `docs/pruebas.md`, Lighthouse y prueba en teléfono; GitHub Pages para la app estática y servidor Node en Vercel para SSR, sincronización y push (`docs/publicacion.md`). | 12–13 |
