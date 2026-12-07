// Arranque de Aelyr PWA: monta el shell y marca la sección activa del menú.
const contenido = document.getElementById('contenido');

function marcarSeccion() {
  const seccion = (location.hash.replace(/^#\/?/, '').split('/')[0]) || 'inicio';
  for (const enlace of document.querySelectorAll('#menu a')) {
    if (enlace.dataset.seccion === seccion) enlace.setAttribute('aria-current', 'page');
    else enlace.removeAttribute('aria-current');
  }
}

contenido.innerHTML = '<h1>Aelyr</h1><p class="sub">Calendario de contenido de tu agencia.</p>';
addEventListener('hashchange', marcarSeccion);
marcarSeccion();
