// Enrutador por hash (CSR), con las mismas secciones que la app móvil:
// #/ (Cartera), #/pendientes, #/calendario (Agenda), #/subidas, #/cuenta,
// #/acceso, #/subir, #/marcas, #/pieza/:id y #/pieza/:id/historial
const SIMPLES = new Set(['calendario', 'pendientes', 'marcas', 'subidas', 'subir', 'cuenta', 'acceso']);
// Vistas que se pueden abrir sin sesión de demostración.
const PUBLICAS = new Set(['acceso', 'pieza', 'historial']);

export function parseRuta(hash) {
  const partes = String(hash ?? '').replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (partes.length === 0) return { vista: 'inicio', params: {} };
  if (partes[0] === 'pieza' && partes[1] && partes.length === 2) return { vista: 'pieza', params: { id: partes[1] } };
  if (partes[0] === 'pieza' && partes[1] && partes[2] === 'historial' && partes.length === 3) return { vista: 'historial', params: { id: partes[1] } };
  if (SIMPLES.has(partes[0]) && partes.length === 1) return { vista: partes[0], params: {} };
  return { vista: 'no-encontrada', params: {} };
}

export function seccionDe(vista) {
  if (vista === 'pieza' || vista === 'historial') return 'pendientes';
  if (vista === 'subir') return 'subidas';
  if (vista === 'marcas') return 'cuenta';
  return vista;
}

export function necesitaAcceso(vista, haySesion) {
  return !haySesion && !PUBLICAS.has(vista);
}

export function iniciarRouter(vistas, contenedor, { haySesion = () => true } = {}) {
  let turno = 0;
  async function mostrar() {
    let ruta = parseRuta(location.hash);
    if (necesitaAcceso(ruta.vista, haySesion())) ruta = { vista: 'acceso', params: {} };
    const mio = ++turno;
    document.body.dataset.vista = ruta.vista;
    for (const enlace of document.querySelectorAll('#menu a')) {
      if (enlace.dataset.seccion === seccionDe(ruta.vista)) enlace.setAttribute('aria-current', 'page');
      else enlace.removeAttribute('aria-current');
    }
    const vista = vistas[ruta.vista] ?? vistas['no-encontrada'];
    contenedor.onclick = null;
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
  addEventListener('aelyr:recargar-vista', mostrar);
  return mostrar();
}
