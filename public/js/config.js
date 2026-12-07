// Dónde está el servidor de Aelyr (API, SSR, sincronización y push).
// Script sin import/export: lo usan los módulos de la página y el service worker (importScripts).
(function (raiz) {
  // Servidor publicado en Vercel. La app de GitHub Pages (solo estática) lo usa para la API.
  const SERVIDOR_PUBLICADO = 'https://aelyr-pwa.vercel.app/';

  // raizApp: URL de la carpeta de la app (el scope del SW o "../" desde public/js/).
  function baseApi(raizApp) {
    const url = new URL(raizApp);
    if (url.hostname.endsWith('github.io')) return new URL('api/', SERVIDOR_PUBLICADO).href;
    return new URL('api/', url).href;
  }

  function urlFichaSSR(raizApp, piezaId) {
    const url = new URL(raizApp);
    const base = url.hostname.endsWith('github.io') ? SERVIDOR_PUBLICADO : url.href;
    return new URL(`pieza/${encodeURIComponent(piezaId)}`, base).href;
  }

  raiz.AelyrConfig = { SERVIDOR_PUBLICADO, baseApi, urlFichaSSR };
})(typeof self !== 'undefined' ? self : globalThis);
