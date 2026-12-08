// Enrutador por hash (CSR): #/, #/calendario, #/pendientes, #/marcas, #/pieza/:id
const SIMPLES = new Set(['calendario', 'pendientes', 'marcas']);

export function parseRuta(hash) {
  const partes = String(hash ?? '').replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (partes.length === 0) return { vista: 'inicio', params: {} };
  if (partes[0] === 'pieza' && partes[1]) return { vista: 'pieza', params: { id: partes[1] } };
  if (SIMPLES.has(partes[0]) && partes.length === 1) return { vista: partes[0], params: {} };
  return { vista: 'no-encontrada', params: {} };
}

export function seccionDe(vista) {
  return vista === 'pieza' ? 'calendario' : vista;
}

export function iniciarRouter(vistas, contenedor) {
  let turno = 0;
  async function mostrar() {
    const ruta = parseRuta(location.hash);
    const mio = ++turno;
    for (const enlace of document.querySelectorAll('#menu a')) {
      if (enlace.dataset.seccion === seccionDe(ruta.vista)) enlace.setAttribute('aria-current', 'page');
      else enlace.removeAttribute('aria-current');
    }
    const vista = vistas[ruta.vista] ?? vistas['no-encontrada'];
    contenedor.innerHTML = '<p class="cargando">Cargando…</p>';
    try {
      // `sigueVigente` evita que una vista lenta pinte encima de la siguiente.
      await vista(contenedor, ruta.params, () => mio === turno);
    } catch (error) {
      console.error(error);
      if (mio === turno) contenedor.innerHTML = '<h1>Algo salió mal</h1><p class="sub">No pudimos mostrar esta sección. Intenta de nuevo.</p>';
    }
    if (mio === turno) {
      scrollTo(0, 0);
      contenedor.focus({ preventScroll: true });
    }
  }
  addEventListener('hashchange', mostrar);
  return mostrar();
}
