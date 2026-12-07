// Hidratación de la ficha de pieza: el mismo HTML puede venir del servidor (SSR) o del cliente (CSR).
// Aquí solo se agregan comportamientos; no se vuelve a pintar el contenido de la pieza.
import { ESTADOS, escaparHtml as e } from './formato.js';
import { prefs } from './prefs.js';
import { hidratarMaterial } from './material.js';
import { compartir } from './dispositivo.js';
import { MAX_TEXTO, crearSolicitud, encolarSolicitud, enviarPendientes, pendientesDe } from './solicitudes.js';

import { urlApi, urlFichaSSR } from './servidor.js';

function fechaCorta(iso) {
  return new Date(iso).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function itemSolicitud(s, pendiente) {
  const accion = s.tipo === 'aprobar' ? 'Aprobó' : 'Pidió cambios';
  return `<li class="tarjeta" style="list-style:none">
    <strong>${e(s.autor)}</strong> · ${accion}${pendiente ? ' · <span class="estado-pieza por_aprobar">pendiente de envío</span>' : ''}
    <p class="sub" style="margin:4px 0 0;font-size:14px">${e(fechaCorta(s.fecha))}</p>
    ${s.texto ? `<p style="margin:8px 0 0;white-space:pre-wrap">${e(s.texto)}</p>` : ''}
  </li>`;
}

async function historialDelServidor(piezaId) {
  try {
    const respuesta = await fetch(urlApi(`piezas/${encodeURIComponent(piezaId)}/solicitudes`));
    if (!respuesta.ok || !(respuesta.headers.get('content-type') ?? '').includes('json')) return null;
    return await respuesta.json();
  } catch {
    return null;
  }
}

function actualizarEstado(articulo, estado) {
  const pill = articulo.querySelector('[data-estado]');
  if (!pill || !ESTADOS[estado]) return;
  pill.className = `pill estado-pieza ${estado}`;
  pill.textContent = ESTADOS[estado];
}

async function refrescarEstado(articulo, piezaId) {
  try {
    const respuesta = await fetch(urlApi(`piezas/${encodeURIComponent(piezaId)}`), { cache: 'no-store' });
    if (respuesta.ok && !respuesta.headers.get('X-Aelyr-Cache')) actualizarEstado(articulo, (await respuesta.json()).estado);
  } catch { /* sin red: se conserva el estado mostrado */ }
}

export function hidratarSolicitudes(articulo) {
  const piezaId = articulo.dataset.piezaId;
  const caja = articulo.querySelector('[data-solicitudes]');
  if (!caja || caja.dataset.hidratado) return;
  caja.dataset.hidratado = '1';
  caja.classList.remove('tarjeta');
  caja.innerHTML = `
    <div data-mensaje></div>
    <form class="tarjeta" data-form-solicitud novalidate>
      <label for="autor">Tu nombre</label>
      <input id="autor" type="text" name="autor" maxlength="60" autocomplete="name" value="${e(prefs.autor)}" placeholder="Equipo">
      <label for="texto-solicitud" style="margin-top:12px">Comentario o cambios (máximo ${MAX_TEXTO} caracteres)</label>
      <textarea id="texto-solicitud" name="texto" maxlength="${MAX_TEXTO}" placeholder="Ej. Cambiar la foto por una del local con luz de día."></textarea>
      <div class="contador" data-contador>0/${MAX_TEXTO}</div>
      <div class="acciones dos">
        <button class="boton" type="submit" value="cambios">Pedir cambios</button>
        <button class="boton primario" type="submit" value="aprobar">Aprobar</button>
      </div>
    </form>
    <h2>Historial</h2>
    <ul class="lista" data-historial style="padding:0;margin:0"><li class="sub" style="list-style:none">Cargando…</li></ul>`;

  const form = caja.querySelector('form');
  const mensaje = caja.querySelector('[data-mensaje]');
  const contador = caja.querySelector('[data-contador]');
  const decir = (texto, tipo = 'ok') => { mensaje.innerHTML = `<p class="aviso ${tipo}" role="status">${e(texto)}</p>`; };

  async function pintarHistorial() {
    const [delServidor, enCola] = await Promise.all([historialDelServidor(piezaId), pendientesDe(piezaId)]);
    const lista = [...enCola.map((s) => itemSolicitud(s, true)), ...(delServidor ?? []).map((s) => itemSolicitud(s, false))];
    caja.querySelector('[data-historial]').innerHTML = lista.length
      ? lista.join('')
      : `<li class="sub" style="list-style:none">${delServidor === null ? 'El historial se consulta con el servidor de Aelyr.' : 'Todavía no hay solicitudes para esta pieza.'}</li>`;
  }

  form.texto.addEventListener('input', () => { contador.textContent = `${form.texto.value.length}/${MAX_TEXTO}`; });

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const tipo = evento.submitter?.value ?? 'aprobar';
    let solicitud;
    try {
      solicitud = crearSolicitud({ piezaId, tipo, texto: form.texto.value, autor: form.autor.value });
    } catch (error) {
      decir(error.message, 'alerta');
      form.texto.focus();
      return;
    }
    prefs.autor = form.autor.value;
    for (const boton of form.querySelectorAll('button')) boton.disabled = true;
    try {
      await encolarSolicitud(solicitud);
      const sigue = (await pendientesDe(piezaId)).some((s) => s.id === solicitud.id);
      if (sigue) {
        decir('Guardada en este dispositivo. Se enviará sola cuando vuelva la conexión con el servidor.', 'alerta');
      } else {
        decir(tipo === 'aprobar' ? 'Pieza aprobada. El equipo ya lo puede ver.' : 'Cambios enviados al equipo.');
        if (tipo === 'aprobar') navigator.vibrate?.(60);
      }
      form.texto.value = '';
      contador.textContent = `0/${MAX_TEXTO}`;
      await refrescarEstado(articulo, piezaId);
      await pintarHistorial();
    } catch (error) {
      console.error(error);
      decir('No se pudo guardar la solicitud. Intenta de nuevo.', 'alerta');
    } finally {
      for (const boton of form.querySelectorAll('button')) boton.disabled = false;
    }
  });

  // Cuando la cola se envía (sync en el SW o evento online), se actualiza la ficha.
  const alEnviar = async (evento) => {
    if (!articulo.isConnected) return removeEventListener('aelyr:solicitudes', alEnviar);
    const mias = evento.detail?.enviadas?.filter((s) => s.piezaId === piezaId) ?? [];
    if (!mias.length) return;
    decir('Se envió lo que tenías pendiente de esta pieza.');
    await refrescarEstado(articulo, piezaId);
    await pintarHistorial();
  };
  addEventListener('aelyr:solicitudes', alEnviar);

  pintarHistorial();
  if (navigator.onLine) enviarPendientes().catch(() => {});
}

function hidratarCompartir(articulo) {
  if (articulo.querySelector('[data-compartir]')) return;
  const titulo = articulo.querySelector('h1')?.textContent ?? 'Pieza de Aelyr';
  const pills = articulo.querySelector('.pills');
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'boton';
  boton.dataset.compartir = '';
  boton.textContent = 'Compartir pieza';
  const estado = document.createElement('p');
  estado.className = 'sub';
  estado.setAttribute('role', 'status');
  boton.addEventListener('click', async () => {
    // Se comparte la ficha SSR: quien la abra la ve completa aunque no tenga la app.
    const url = urlFichaSSR(articulo.dataset.piezaId);
    const resultado = await compartir({ titulo, texto: `Revisa «${titulo}» en Aelyr`, url });
    estado.textContent = { copiado: 'Enlace copiado.', 'sin-soporte': `Copia este enlace: ${url}` }[resultado] ?? '';
  });
  pills.after(boton, estado);
}

// Hidrata la ficha: no vuelve a pintar el contenido, solo agrega los comportamientos.
export function hidratarFicha(articulo) {
  if (!articulo || articulo.dataset.hidratada) return;
  articulo.dataset.hidratada = '1';
  hidratarCompartir(articulo);
  hidratarMaterial(articulo);
  hidratarSolicitudes(articulo);
}
