// Service worker de Aelyr PWA.
// Cache First: shell (HTML, CSS, JS, manifiesto). Network First: /api y data/*.json, fichas SSR /pieza/:id.
// Stale-While-Revalidate: imágenes. Sin red y sin copia: offline.html.
importScripts('./js/sw-utils.js', './js/esquema-db.js', './js/cola.js', './js/config.js');

const VERSION = 'v10';
const CACHES = self.AelyrSW.nombresCache(VERSION);
const ESPERA_RED_MS = 4000;

const SHELL = [
  './',
  './index.html',
  './offline.html',
  './manifest.json',
  './css/app.css',
  './fonts/geist.ttf',
  './img/avatar.webp',
  './img/costa.webp',
  './js/app.js',
  './js/actualizacion.js',
  './js/api.js',
  './js/calendario.js',
  './js/componentes.js',
  './js/cola.js',
  './js/esquema-db.js',
  './js/conexion.js',
  './js/config.js',
  './js/db.js',
  './js/dispositivo.js',
  './js/ficha-acciones.js',
  './js/formato.js',
  './js/instalar.js',
  './js/material.js',
  './js/notificaciones.js',
  './js/plantilla-ficha.js',
  './js/prefs.js',
  './js/router.js',
  './js/servidor.js',
  './js/solicitudes.js',
  './js/splash.js',
  './js/sw-utils.js',
  './js/vista-acceso.js',
  './js/vista-cuenta.js',
  './js/vista-pendientes.js',
  './js/vista-subidas.js',
  './js/vistas.js',
  './js/ficha.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/favicon-32.png',
];
const DATOS_INICIALES = ['./data/marcas.json', './data/piezas.json'];

const alcance = new URL(self.registration.scope);

self.addEventListener('install', (evento) => {
  evento.waitUntil((async () => {
    const shell = await caches.open(CACHES.shell);
    await shell.addAll(SHELL);
    // Los datos iniciales ayudan a abrir el calendario sin conexión desde la primera visita.
    const datos = await caches.open(CACHES.datos);
    await Promise.all(DATOS_INICIALES.map((url) => datos.add(url).catch(() => {})));
  })());
});

// La versión nueva espera hasta que el usuario toca «Actualizar» en el aviso.
self.addEventListener('message', (evento) => {
  if (evento.data?.tipo === 'SKIP_WAITING') self.skipWaiting();
  if (evento.data?.tipo === 'VERSION') evento.ports[0]?.postMessage(VERSION);
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil((async () => {
    const obsoletas = self.AelyrSW.cachesObsoletas(await caches.keys(), VERSION);
    await Promise.all(obsoletas.map((nombre) => caches.delete(nombre)));
    await self.clients.claim();
  })());
});

function conMarcaDeCache(respuesta) {
  const encabezados = new Headers(respuesta.headers);
  encabezados.set('X-Aelyr-Cache', '1');
  return new Response(respuesta.body, { status: respuesta.status, statusText: respuesta.statusText, headers: encabezados });
}

function redConLimite(peticion) {
  return Promise.race([
    fetch(peticion),
    new Promise((_, rechazar) => setTimeout(() => rechazar(new Error('tiempo agotado')), ESPERA_RED_MS)),
  ]);
}

async function cacheFirst(peticion) {
  const guardada = await caches.match(peticion, { ignoreSearch: true });
  if (guardada) return guardada;
  const respuesta = await fetch(peticion);
  if (respuesta.ok) (await caches.open(CACHES.shell)).put(peticion, respuesta.clone());
  return respuesta;
}

async function networkFirst(peticion, nombreCache, respaldo) {
  const cache = await caches.open(nombreCache);
  try {
    const respuesta = await redConLimite(peticion);
    if (respuesta.ok) await cache.put(peticion, respuesta.clone());
    return respuesta;
  } catch (error) {
    const guardada = await cache.match(peticion);
    if (guardada) return conMarcaDeCache(guardada);
    if (respaldo) return respaldo();
    throw error;
  }
}

async function staleWhileRevalidate(peticion, evento) {
  const cache = await caches.open(CACHES.imagenes);
  const guardada = await caches.match(peticion);
  const actualizar = fetch(peticion)
    .then((respuesta) => {
      if (respuesta.ok) cache.put(peticion, respuesta.clone());
      return respuesta;
    })
    .catch(() => guardada);
  if (guardada) {
    evento.waitUntil(actualizar);
    return guardada;
  }
  return actualizar;
}

const paginaOffline = () => caches.match('./offline.html');

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  const url = new URL(peticion.url);
  const mismoOrigen = url.origin === alcance.origin && url.pathname.startsWith(alcance.pathname);
  const ruta = mismoOrigen ? url.pathname.slice(alcance.pathname.length) : '';
  const estrategia = self.AelyrSW.estrategiaPara({ ruta, metodo: peticion.method, modo: peticion.mode, mismoOrigen });

  switch (estrategia) {
    case 'cache-first':
      evento.respondWith(cacheFirst(peticion));
      break;
    case 'network-first':
      evento.respondWith(networkFirst(peticion, CACHES.datos));
      break;
    case 'pagina':
      evento.respondWith(networkFirst(peticion, CACHES.paginas, paginaOffline));
      break;
    case 'swr':
      evento.respondWith(staleWhileRevalidate(peticion, evento));
      break;
    case 'navegacion':
      // Navegación dentro de la app (./, ./index.html, ?source=pwa…): el shell guardado.
      evento.respondWith(
        caches.match('./index.html').then((shell) => shell || fetch(peticion)).catch(paginaOffline),
      );
      break;
    default:
      break; // 'red': el navegador la atiende normalmente
  }
});

// Background Sync: envía las solicitudes guardadas sin conexión aunque la app esté cerrada.
async function sincronizarSolicitudes() {
  const resultado = await self.AelyrCola.enviarPendientes(new URL('solicitudes', self.AelyrConfig.baseApi(alcance.href)).href);
  const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const ventana of ventanas) ventana.postMessage({ tipo: 'solicitudes-enviadas', resultado });
  // Aviso local: confirma que lo guardado sin conexión ya llegó al equipo.
  if (resultado.enviadas.length && self.Notification?.permission === 'granted') {
    const n = resultado.enviadas.length;
    await self.registration.showNotification('Aelyr · Solicitudes enviadas', {
      body: n === 1 ? 'Se envió la solicitud que guardaste sin conexión.' : `Se enviaron ${n} solicitudes que guardaste sin conexión.`,
      icon: './icons/icon-192.png',
      badge: './icons/favicon-32.png',
      tag: 'aelyr-sync',
      data: { url: `./#/pieza/${encodeURIComponent(resultado.enviadas[0].piezaId)}` },
    });
  }
  // Si queda algo pendiente se lanza el error para que el navegador reintente el sync más tarde.
  if (resultado.pendientes.length) throw new Error(`${resultado.pendientes.length} solicitudes siguen pendientes`);
  return resultado;
}

self.addEventListener('sync', (evento) => {
  if (evento.tag === self.AelyrCola.TAG_SYNC) evento.waitUntil(sincronizarSolicitudes());
});

// Push del servidor: título y texto del proyecto (marca y pieza por aprobar).
self.addEventListener('push', (evento) => {
  let datos = {};
  try { datos = evento.data?.json() ?? {}; } catch { datos = { cuerpo: evento.data?.text() }; }
  evento.waitUntil(self.registration.showNotification(datos.titulo || 'Aelyr', {
    body: datos.cuerpo || 'Tienes novedades en tu calendario de contenido.',
    icon: './icons/icon-192.png',
    badge: './icons/favicon-32.png',
    tag: datos.etiqueta || 'aelyr',
    data: { url: datos.url || './' },
  }));
});

// Al tocar la notificación se abre (o enfoca) Aelyr en la ficha de la pieza.
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const destino = new URL(evento.notification.data?.url || './', alcance).href;
  evento.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const abierta = ventanas.find((v) => v.url.startsWith(alcance.href));
    if (abierta) {
      await abierta.navigate(destino).catch(() => {});
      return abierta.focus();
    }
    return self.clients.openWindow(destino);
  })());
});
