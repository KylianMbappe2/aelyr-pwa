// Funciones puras del service worker. Script clásico: lo carga sw.js con importScripts y las pruebas con vm.
(function (raiz) {
  const PREFIJO = 'aelyr-';

  function nombresCache(version) {
    return {
      shell: `${PREFIJO}shell-${version}`,
      datos: `${PREFIJO}datos-${version}`,
      paginas: `${PREFIJO}paginas-${version}`,
      imagenes: `${PREFIJO}imagenes-${version}`,
    };
  }

  /**
   * Decide la estrategia para una petición.
   * ruta: camino relativo al scope del SW, sin "/" inicial (ej. "api/piezas", "pieza/x", "css/app.css").
   * Devuelve 'red' (no se intercepta) | 'cache-first' | 'network-first' | 'pagina' | 'swr' | 'navegacion'.
   */
  function estrategiaPara({ ruta, metodo = 'GET', modo = '', mismoOrigen = true }) {
    if (metodo !== 'GET' || !mismoOrigen) return 'red';
    if (/^api\/(push|solicitudes)/.test(ruta)) return 'red';
    if (ruta.startsWith('api/') || /^data\/[^/]+\.json$/.test(ruta)) return 'network-first';
    if (/^pieza\/[^/]+\/?$/.test(ruta)) return 'pagina';
    if (modo === 'navigate') return 'navegacion';
    if (/\.(png|jpe?g|webp|gif|svg|ico)$/i.test(ruta)) return 'swr';
    if (/\.(css|js|json|woff2?|ttf)$/i.test(ruta) || ruta === '' || ruta === 'index.html') return 'cache-first';
    return 'red';
  }

  function cachesObsoletas(nombres, version) {
    return nombres.filter((n) => n.startsWith(PREFIJO) && !n.endsWith(`-${version}`));
  }

  raiz.AelyrSW = { nombresCache, estrategiaPara, cachesObsoletas };
})(typeof self !== 'undefined' ? self : globalThis);
