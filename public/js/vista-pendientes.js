// Vista CSR «Pendientes»: piezas por aprobar y con cambios pedidos, con aprobación rápida (también sin conexión).
import { obtenerMarcas, obtenerPiezas } from './api.js';
import { bandejaPendientes } from './calendario.js';
import { actualizarInsignia, avisoOrigen } from './componentes.js';
import { ESTADOS, escaparHtml as e, formatoFecha } from './formato.js';
import { prefs } from './prefs.js';
import { crearSolicitud, encolarSolicitud, pendientes } from './solicitudes.js';

function tarjeta(pieza, marca, enCola) {
  const enviando = enCola.has(pieza.id);
  return `
  <article class="tarjeta pendiente" data-pieza="${e(pieza.id)}">
    <a class="pendiente-enlace" href="#/pieza/${encodeURIComponent(pieza.id)}">
      <p class="meta">${e(marca?.nombre ?? '')} · ${e(pieza.formato)} en ${e(pieza.red)}</p>
      <p class="titulo">${e(pieza.titulo)}</p>
      <p class="meta">${e(formatoFecha(pieza.fecha))} · <span class="estado-pieza ${e(pieza.estado)}">${e(ESTADOS[pieza.estado])}</span></p>
    </a>
    <div class="acciones dos">
      <a class="boton" href="#/pieza/${encodeURIComponent(pieza.id)}">${pieza.estado === 'cambios' ? 'Ver cambios' : 'Revisar'}</a>
      ${pieza.estado === 'por_aprobar'
        ? `<button class="boton primario" type="button" data-aprobar="${e(pieza.id)}" ${enviando ? 'disabled' : ''}>${enviando ? 'Pendiente de envío' : 'Aprobar'}</button>`
        : '<span></span>'}
    </div>
  </article>`;
}

export async function vistaPendientes(contenedor, _params, sigueVigente) {
  const [marcas, piezas, cola] = await Promise.all([obtenerMarcas(), obtenerPiezas(), pendientes().catch(() => [])]);
  if (!sigueVigente()) return;
  const marcaId = prefs.marcaActiva;
  const marca = marcas.find((m) => m.id === marcaId);
  const porId = Object.fromEntries(marcas.map((m) => [m.id, m]));
  const enCola = new Set(cola.filter((s) => s.tipo === 'aprobar').map((s) => s.piezaId));
  let mensaje = '';
  actualizarInsignia(piezas, marcaId);

  function pintar() {
    const lista = bandejaPendientes(piezas, marcaId);
    const porAprobar = lista.filter((p) => p.estado === 'por_aprobar').length;
    contenedor.innerHTML = `
      ${avisoOrigen()}
      <h1>Pendientes</h1>
      <p class="sub">${marca ? e(marca.nombre) : 'Todas las marcas'} · ${porAprobar} por aprobar, ${lista.length - porAprobar} con cambios pedidos · <a href="#/marcas">cambiar</a></p>
      ${mensaje ? `<p class="aviso" role="status">${e(mensaje)}</p>` : ''}
      <div class="lista">${lista.length
        ? lista.map((p) => tarjeta(p, porId[p.marcaId], enCola)).join('')
        : '<p class="vacio">No hay nada pendiente. Todo está al día.</p>'}</div>`;
  }

  contenedor.onclick = async (evento) => {
    const boton = evento.target.closest('[data-aprobar]');
    if (!boton) return;
    const pieza = piezas.find((p) => p.id === boton.dataset.aprobar);
    boton.disabled = true;
    boton.textContent = 'Enviando…';
    try {
      const solicitud = crearSolicitud({ piezaId: pieza.id, tipo: 'aprobar', autor: prefs.autor || 'Equipo' });
      await encolarSolicitud(solicitud);
      const sigue = (await pendientes()).some((s) => s.id === solicitud.id);
      if (sigue) {
        enCola.add(pieza.id);
        mensaje = `«${pieza.titulo}» se aprobará cuando vuelva la conexión.`;
      } else {
        pieza.estado = 'aprobada'; // confirmado por el servidor
        mensaje = `«${pieza.titulo}» aprobada.`;
        navigator.vibrate?.(60);
      }
    } catch (error) {
      console.error(error);
      mensaje = 'No se pudo aprobar. Intenta de nuevo.';
    }
    actualizarInsignia(piezas, marcaId);
    if (sigueVigente()) pintar();
  };

  // Cuando la cola se envía (al volver la red), las aprobadas salen de la bandeja.
  const alEnviar = (evento) => {
    if (!sigueVigente()) return removeEventListener('aelyr:solicitudes', alEnviar);
    for (const s of evento.detail?.enviadas ?? []) {
      enCola.delete(s.piezaId);
      const p = piezas.find((x) => x.id === s.piezaId);
      if (p && s.tipo === 'aprobar') p.estado = 'aprobada';
    }
    actualizarInsignia(piezas, marcaId);
    pintar();
  };
  addEventListener('aelyr:solicitudes', alEnviar);
  pintar();
}
