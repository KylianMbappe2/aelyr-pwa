// Arranque de Aelyr PWA: monta el shell, registra el service worker y marca la sección activa.
const contenido = document.getElementById('contenido');

function marcarSeccion() {
  const seccion = (location.hash.replace(/^#\/?/, '').split('/')[0]) || 'inicio';
  for (const enlace of document.querySelectorAll('#menu a')) {
    if (enlace.dataset.seccion === seccion) enlace.setAttribute('aria-current', 'page');
    else enlace.removeAttribute('aria-current');
  }
}

async function registrarServiceWorker() {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('./sw.js', { scope: './' });
  } catch (error) {
    console.warn('No se pudo registrar el service worker', error);
    return null;
  }
}

contenido.innerHTML = '<h1>Aelyr</h1><p class="sub">Calendario de contenido de tu agencia.</p>';
addEventListener('hashchange', marcarSeccion);
marcarSeccion();
registrarServiceWorker();
