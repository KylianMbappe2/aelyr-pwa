// Hidratación de la ficha de pieza: el mismo HTML puede venir del servidor (SSR) o del cliente (CSR).
// Aquí solo se agregan comportamientos; no se vuelve a pintar el contenido de la pieza.
import { ESTADOS, escaparHtml as e } from './formato.js';
import { prefs } from './prefs.js';
import { hidratarMaterial } from './material.js';
import { compartir } from './dispositivo.js';
import { MAX_TEXTO, crearSolicitud, encolarSolicitud, enviarPendientes, pendientesDe } from './solicitudes.js';

import { urlApi, urlFichaSSR } from './servidor.js';

export async function historialDelServidor(piezaId) {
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

const PLAZOS = [['manana', 'Mañana', 1], ['tres', 'En 3 días', 3], ['semana', 'En 1 semana', 7]];

function fechaVence(dias, ahora = new Date()) {
  const d = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + dias, 18, 0);
  return d.toLocaleString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
}

export function hidratarSolicitudes(articulo) {
  const piezaId = articulo.dataset.piezaId;
  const caja = articulo.querySelector('[data-solicitudes]');
  if (!caja || caja.dataset.hidratado) return;
  caja.dataset.hidratado = '1';
  caja.classList.remove('tarjeta');
  const autor = () => prefs.autor || prefs.sesion?.nombre || 'Equipo';
  let plazo = 'manana';
  let asignada = false;
  caja.innerHTML = `
    <div data-mensaje></div>
    <form class="tarjeta" data-form-solicitud novalidate>
      <h3 style="margin-bottom:16px">Pedir cambios</h3>
      <textarea id="texto-solicitud" name="texto" maxlength="${MAX_TEXTO}" aria-label="Cambios solicitados" placeholder="Cambios solicitados (máximo ${MAX_TEXTO} caracteres)"></textarea>
      <p class="contador" data-contador>0/${MAX_TEXTO}</p>
      <p class="responsable" data-responsable>Responsable: Equipo de contenido</p>
      <button class="boton cuadrado bloque" type="button" data-asignar>Asignarme esta solicitud</button>
      <p class="vence" data-vence>Vence: ${fechaVence(1)}</p>
      <div class="chips" role="group" aria-label="Plazo para los cambios">
        ${PLAZOS.map(([id, texto]) => `<button type="button" data-plazo="${id}" aria-pressed="${id === plazo}">${texto}</button>`).join('')}
      </div>
      <button class="boton primario bloque" type="submit" value="cambios" data-pedir disabled>Pedir cambios</button>
    </form>
    <h2>Aprobación</h2>
    <div class="tarjeta">
      <button class="boton primario bloque" type="button" data-aprobar>Aprobar versión 1</button>
      <p class="nota" style="line-height:1.6">Aprobar registra tu decisión. La publicación se gestiona por separado.</p>
    </div>
    <div class="acciones pila" style="margin-top:22px">
      <a class="boton cuadrado bloque" href="${e(articulo.querySelector('.arriba-ficha .enlace')?.getAttribute('href') ?? '#/')}">Ver historial</a>
    </div>`;

  const form = caja.querySelector('form');
  const mensaje = caja.querySelector('[data-mensaje]');
  const contador = caja.querySelector('[data-contador]');
  const pedir = caja.querySelector('[data-pedir]');
  const aprobar = caja.querySelector('[data-aprobar]');
  const decir = (texto, tipo = 'ok') => {
    mensaje.innerHTML = `<p class="aviso ${tipo}" role="status">${e(texto)}</p>`;
    mensaje.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  };
  const revisar = () => {
    contador.textContent = `${form.texto.value.length}/${MAX_TEXTO}`;
    pedir.disabled = form.texto.value.trim().length === 0;
  };

  form.texto.addEventListener('input', revisar);

  form.addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-plazo]');
    if (boton) {
      plazo = boton.dataset.plazo;
      for (const b of form.querySelectorAll('[data-plazo]')) b.setAttribute('aria-pressed', String(b === boton));
      const dias = PLAZOS.find(([id]) => id === plazo)[2];
      form.querySelector('[data-vence]').textContent = `Vence: ${fechaVence(dias)}`;
    } else if (evento.target.closest('[data-asignar]')) {
      asignada = !asignada;
      form.querySelector('[data-responsable]').textContent = `Responsable: ${asignada ? autor() : 'Equipo de contenido'}`;
      evento.target.closest('[data-asignar]').textContent = asignada ? 'Quitar mi asignación' : 'Asignarme esta solicitud';
    }
  });

  async function enviar(tipo) {
    let solicitud;
    try {
      solicitud = crearSolicitud({ piezaId, tipo, texto: tipo === 'cambios' ? form.texto.value : '', autor: autor() });
    } catch (error) {
      decir(error.message, 'alerta');
      form.texto.focus();
      return;
    }
    pedir.disabled = true;
    aprobar.disabled = true;
    try {
      await encolarSolicitud(solicitud);
      const sigue = (await pendientesDe(piezaId)).some((s) => s.id === solicitud.id);
      if (sigue) {
        decir('Guardada en este dispositivo. Se enviará sola cuando vuelva la conexión con el servidor.', 'alerta');
      } else {
        decir(tipo === 'aprobar' ? 'Pieza aprobada. El equipo ya lo puede ver.' : 'Cambios enviados al equipo.');
        if (tipo === 'aprobar') navigator.vibrate?.(60);
      }
      if (tipo === 'cambios') form.texto.value = '';
      await refrescarEstado(articulo, piezaId);
    } catch (error) {
      console.error(error);
      decir('No se pudo guardar la solicitud. Intenta de nuevo.', 'alerta');
    } finally {
      aprobar.disabled = false;
      revisar();
    }
  }

  form.addEventListener('submit', (evento) => {
    evento.preventDefault();
    enviar('cambios');
  });
  aprobar.addEventListener('click', () => enviar('aprobar'));

  // Cuando la cola se envía (sync en el SW o evento online), se actualiza la ficha.
  const alEnviar = async (evento) => {
    if (!articulo.isConnected) return removeEventListener('aelyr:solicitudes', alEnviar);
    const mias = evento.detail?.enviadas?.filter((s) => s.piezaId === piezaId) ?? [];
    if (!mias.length) return;
    decir('Se envió lo que tenías pendiente de esta pieza.');
    await refrescarEstado(articulo, piezaId);
  };
  addEventListener('aelyr:solicitudes', alEnviar);

  if (navigator.onLine) enviarPendientes().catch(() => {});
}

function hidratarCompartir(articulo) {
  if (articulo.querySelector('[data-compartir]')) return;
  const titulo = articulo.querySelector('h1')?.textContent ?? 'Pieza de Aelyr';
  const pills = articulo.querySelector('.pills');
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'boton cuadrado bloque';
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
