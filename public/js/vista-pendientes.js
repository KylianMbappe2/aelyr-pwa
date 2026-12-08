// Vista CSR «Pendientes» (diseño de la app móvil): piezas por revisar y con cambios pedidos,
// con aprobación rápida que también funciona sin conexión (cola + Background Sync).
import { obtenerMarcas, obtenerPiezas } from './api.js';
import { bandejaPendientes, textoVence } from './calendario.js';
import { actualizarInsignia, avisoOrigen } from './componentes.js';
import { claveHoy, escaparHtml as e } from './formato.js';
import { prefs } from './prefs.js';
import { crearSolicitud, encolarSolicitud, pendientes } from './solicitudes.js';

function tarjeta(pieza, marca, enCola, hoy, conMarca) {
  const enviando = enCola.has(pieza.id);
  const url = `#/pieza/${encodeURIComponent(pieza.id)}`;
  return `
  <article class="tarjeta pendiente" data-pieza="${e(pieza.id)}">
    <div class="arriba"><span class="formato">${e(pieza.formato)}</span><span>${e(textoVence(pieza.fecha, hoy))}</span></div>
    <a class="titulo" href="${url}">${e(pieza.titulo)}</a>
    <p class="meta">${conMarca && marca ? `${e(marca.nombre)} · ` : ''}${e(pieza.red)}${pieza.estado === 'cambios' ? ' · <span class="estado-pieza cambios">Cambios pedidos</span>' : ''}</p>
    <div class="acciones pila">
      <a class="boton primario bloque" href="${url}" aria-label="Revisar pieza ${e(pieza.titulo)}">Revisar pieza</a>
      ${pieza.estado === 'por_aprobar'
        ? `<button class="boton bloque" type="button" data-aprobar="${e(pieza.id)}" ${enviando ? 'disabled' : ''}>${enviando ? 'Pendiente de envío' : 'Aprobar sin abrir'}</button>`
        : ''}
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
  const hoy = claveHoy();
  const cargado = Date.now();
  let mensaje = '';
  actualizarInsignia(piezas, marcaId);

  function haceCuanto() {
    const minutos = Math.floor((Date.now() - cargado) / 60000);
    return minutos < 1 ? 'hace un momento' : `hace ${minutos} min`;
  }

  function pintar() {
    const lista = bandejaPendientes(piezas, marcaId);
    const porRevisar = lista.filter((p) => p.estado === 'por_aprobar');
    const conCambios = lista.filter((p) => p.estado === 'cambios');
    const seccion = (titulo, piezasSeccion) => piezasSeccion.length
      ? `<h2>${titulo}</h2><div class="lista">${piezasSeccion.map((p) => tarjeta(p, porId[p.marcaId], enCola, hoy, !marca)).join('')}</div>`
      : '';
    contenedor.innerHTML = `
      ${avisoOrigen()}
      <div class="titulo-fila"><h1>Pendientes</h1><button class="enlace suave" data-accion="actualizar">Actualizar</button></div>
      <div class="linea-sub"><span>${marca ? e(marca.nombre) : 'Todas las marcas'} · Estudio Brote</span><a class="enlace" href="#/marcas">Cambiar</a></div>
      <p class="actualizado">Actualizado ${haceCuanto()}</p>
      <div class="acciones dos">
        <a class="boton primario" href="#/subir">Subir material</a>
        <a class="boton cuadrado" href="#/subidas">Ver subidas</a>
      </div>
      ${mensaje ? `<p class="aviso" role="status" style="margin-top:16px">${e(mensaje)}</p>` : ''}
      ${lista.length
        ? seccion('Por revisar', porRevisar) + seccion('Cambios pedidos', conCambios)
        : '<h2>Por revisar</h2><div class="tarjeta"><h3>Todo al día</h3><p class="meta">No hay piezas esperando revisión en esta marca.</p></div>'}`;
  }

  contenedor.onclick = async (evento) => {
    if (evento.target.closest('[data-accion="actualizar"]')) {
      dispatchEvent(new Event('aelyr:recargar-vista'));
      return;
    }
    const boton = evento.target.closest('[data-aprobar]');
    if (!boton) return;
    const pieza = piezas.find((p) => p.id === boton.dataset.aprobar);
    boton.disabled = true;
    boton.textContent = 'Enviando…';
    try {
      const solicitud = crearSolicitud({ piezaId: pieza.id, tipo: 'aprobar', autor: prefs.autor || prefs.sesion?.nombre || 'Equipo' });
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
