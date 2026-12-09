# Reporte de pruebas — Aelyr PWA (Fase 12)

**Herramientas:** `node:test` (unitarias e integración, `npm test`), Chrome 13x con Playwright en modo headless (390×844, red sin conexión simulada), servidor local (`npm start`) y simulación de GitHub Pages bajo subruta (`npm run pages:local`).
**Pendiente manual:** instalación en un teléfono Android real y push real con claves VAPID en el servidor publicado. Las capturas están en `docs/evidencias/`.

Estado: **aprobado**, **fallido** o **bloqueado**. Fechas de ejecución: 7 y 8 de diciembre de 2026.

| ID | Característica | Pasos | Resultado esperado | Resultado obtenido | Estado | Evidencia |
|---|---|---|---|---|---|---|
| CP-01 | C1 App shell | Abrir `/`; navegar a Calendario y Marcas | La barra y el menú no cambian; solo cambia `#contenido` | Igual que lo esperado | aprobado | `1-inicio.png`, `2-calendario.png` |
| CP-02 | C2 Manifiesto | `tests/manifiesto.test.js` | `standalone`, íconos 192/512 + maskable, `background_color` = fondo de la app (`#000000`) | Pasa | aprobado | `npm test` |
| CP-03 | C3 SW activo | Abrir la app y consultar el registro del SW | SW `activated` con scope de la app | `activated` | aprobado | revisión headless |
| CP-04 | C3 Offline | Visitar, desconectar la red y recargar `#/calendario` | El calendario abre con aviso «Sin conexión» | 17 piezas y aviso visible | aprobado | `5-offline-calendario.png` |
| CP-05 | C4 Estrategias | `tests/sw.test.js` | Cache First en CSS/JS/shell, Network First en `/api` y `data/*.json`, Network First en `/pieza/:id`, SWR en imágenes; no se interceptan POST ni push | Pasa | aprobado | `npm test` |
| CP-06 | C5 CSR | Navegar `#/`, `#/calendario`, `#/marcas`, `#/pieza/:id` | Cada vista se pinta en el cliente sin recargar | Igual que lo esperado | aprobado | `4-ficha.png` |
| CP-07 | C5 SSR hidratada | `GET /pieza/luna-ponche-navideno`; abrirla en el navegador | El HTML llega con la pieza; al cargar `ficha.js` aparecen «Compartir», material y solicitudes sin volver a pintar | `#ficha[data-hidratada]` presente | aprobado | `tests/servidor.test.js`, `8-ficha-online.png` |
| CP-08 | C6 Splash y Home | Abrir `/` | Splash negro con logo ≥ 0.9 s; Home con resumen, próximas, «Instalar Aelyr» | Igual que lo esperado | aprobado | `1-inicio.png` |
| CP-09 | C7 IndexedDB | `tests/datos-locales.test.js` | Guarda/reemplaza piezas, busca materiales por pieza | Pasa | aprobado | `npm test` |
| CP-10 | C7 localStorage | `tests/datos-locales.test.js`; elegir marca y recargar | Marca activa, semana/mes y mes visto persisten; si localStorage falla, valores por defecto | Pasa | aprobado | `npm test` |
| CP-11 | C8 Cola offline | Sin red, «Aprobar» en una ficha | Se guarda como «pendiente de envío» | Mensaje «Guardada en este dispositivo…» | aprobado | `7-ficha-offline.png` |
| CP-12 | C8 Envío al volver | Reconectar la red | Se envía sola, la pieza pasa a «Aprobada» | Enviada y estado «Aprobada» | aprobado | `8-ficha-online.png` |
| CP-13 | C8 Sin duplicados | Mismo `id` enviado por `sync` y `online` (dos POST simultáneos y uno más) | Una sola solicitud en el servidor (201 y luego 200) | 1 registro | aprobado | `tests/servidor.test.js`, `tests/cola.test.js` |
| CP-14 | C8 Safari sin SyncManager | `tests/cola.test.js` | Usa el respaldo `online` | Pasa | aprobado | `npm test` |
| CP-15 | C8 Pages sin servidor | POST responde 404/405 | La solicitud se conserva; un 400 se descarta | Pasa | aprobado | `npm test` |
| CP-16 | C9 Aviso de versión | Con la app abierta, cambiar `VERSION` en `sw.js` y buscar actualización | Aparece «Hay una versión nueva de Aelyr · Actualizar»; al tocar se recarga y se borran cachés viejas | Aviso visible; tras actualizar solo quedan las cachés `-v7-prueba` | aprobado | `9-aviso-version.png` |
| CP-17 | C10 Push | `tests/push.test.js` | Clave pública, suscripción validada, envío con token, texto «Aelyr · Pieza por aprobar» con marca y pieza, limpieza de suscripciones 410 | Pasa (servicio push simulado) | aprobado | `npm test` |
| CP-18 | C10 Push real | En el Pixel 10 con la app instalada: Cuenta → «Activar avisos», luego `AELYR_URL=https://aelyr-pwa.vercel.app npm run push:demo luna-ponche-navideno` | Llega la notificación y al tocarla abre la ficha | Respuesta 200 (`enviadas: 1`); llegó «Aelyr · Pieza por aprobar» y abrió «Ponche navideño de la casa» | aprobado | `tel-push.png`, `tel-ficha-push.png` |
| CP-19 | C11 Cámara negada | En la ficha, «Tomar foto» sin permiso | Mensaje claro y alternativa «Elegir foto» | «No diste permiso…»; la foto de galería se guardó | aprobado | revisión headless, `tests/dispositivo.test.js` |
| CP-20 | C11 Compartir | `tests/dispositivo.test.js` | Web Share; si no existe, copia el enlace | Pasa | aprobado | `npm test` |
| CP-21 | C12 Subruta Pages | `npm run pages:local`, abrir `/aelyr-pwa/` | Carga, manifiesto válido, SW con scope `/aelyr-pwa/`, offline | Todo correcto | aprobado | revisión headless |
| CP-22 | Seguridad | Revisar el repositorio | Sin `.env`, claves VAPID ni token en Git | `.env` en `.gitignore`; solo `.env.example` | aprobado | `git ls-files` |
| CP-23 | Calidad | Lighthouse 12 en modo móvil sobre `npm start` | Accesibilidad ≥ 90 | Rendimiento 95, Accesibilidad 100, Buenas prácticas 100, SEO 100 (antes 84; se precargaron los módulos y el logo del Splash) | aprobado | `lighthouse.report.html` |
| CP-24 | C8 Sin duplicados en Vercel | `tests/coleccion.test.js`: el mismo id llega a la vez con Redis | Una sola solicitud (HSETNX atómico) | Pasa | aprobado | `npm test` |
| CP-25 | C12 GitHub Pages + servidor | `tests/servidor.test.js` y `tests/sw.test.js` | La API acepta CORS solo de `kylianmbappe2.github.io`; desde Pages la app usa el servidor publicado | Pasa | aprobado | `npm test` |

| CP-26 | C5/C8 Pendientes | Abrir `#/pendientes`, aprobar una pieza en línea y otra sin conexión | La primera sale de la bandeja; la segunda queda «pendiente de envío» y sale al volver la red; el contador del menú baja | Contador 7 → 6 → 5; ambas aprobadas | aprobado | `c5-pendientes.png` |
| CP-27 | C10 Push al equipo | `tests/push.test.js`: llega una solicitud nueva y luego su reintento | Un solo push «Aelyr · Cambios pedidos» con autor, pieza, marca y comentario; no se envía a quien la hizo | Pasa | aprobado | `npm test` |
| CP-28 | C12 Pages + Vercel | Desde https://kylianmbappe2.github.io/aelyr-pwa/, aprobar sin conexión y reconectar | La app de Pages usa la API de Vercel y la solicitud llega una vez | Llegó una vez; estado «Aprobada» | aprobado | revisión headless |
| CP-29 | Diseño de la app móvil | Comparar cada pantalla con las capturas de la app Android (Acceso, Cartera, Pendientes, Pieza, Historial, Agenda, Subidas, Cuenta, Subir material) | Misma paleta (#000, tarjetas #0D0D0D, borde blanco 12 %), fuente Geist, barra inferior de 5 pestañas | Coinciden | aprobado | `diseno-*.png` |
| CP-30 | Acceso de demostración | Abrir la app sin sesión, probar Google y luego entrar con correo | Sin sesión se muestra el acceso; Google avisa que es demo; «Entrar» se activa con correo válido; la contraseña no se guarda | Todo correcto | aprobado | `diseno-01-acceso.png`, revisión headless |
| CP-31 | C5 Ficha y Historial | Pedir cambios con plazo «En 1 semana» y «Asignarme», abrir Historial | El botón se activa con texto; el vencimiento cambia; la solicitud aparece en el Historial | Todo correcto | aprobado | `diseno-05-pieza-solicitudes.png`, `diseno-06b-historial.png` |
| CP-32 | C7/C11 Subir material y Subidas | Elegir una foto de la galería en «Subir material» y abrir Subidas | Se guarda en IndexedDB y aparece en Subidas; «Quitar» la borra | Todo correcto | aprobado | `diseno-09b-subidas.png` |
| CP-33 | C3 Sin conexión con el diseño nuevo | Con SW v10, desconectar y abrir las 8 vistas | Todas cargan con la fuente Geist desde la caché | Todas cargan; Geist «loaded» sin red | aprobado | revisión headless |
| CP-34 | C2/C6 Instalación en teléfono real | En el Pixel 10: Chrome → menú → «Install» | Diálogo con nombre e ícono; se instala; abre con Splash negro y sin barra del navegador; la tarjeta «Instalar» desaparece | Todo correcto (WebAPK instalada) | aprobado | `tel-instalar.png`, `tel-instalada.png`, `tel-splash.png`, `tel-cartera.png` |
| CP-35 | C11 Cámara en teléfono real | Ficha → «Tomar foto» y cerrar el permiso sin concederlo | Aviso y alternativa «Elegir de la galería» | Todo correcto | aprobado | `tel-permiso-camara.png`, `tel-camara-alternativa.png` |

Resultado de `npm test`: 42 pruebas, 42 aprobadas, 0 fallidas.
