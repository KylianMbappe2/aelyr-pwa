// Piezas de interfaz compartidas por varias vistas.
import { origenDatos } from './api.js';
import { ESTADOS, escaparHtml as e, formatoHora } from './formato.js';

export function avisoOrigen() {
  return origenDatos() === 'local'
    ? '<p class="aviso alerta">Sin conexión: estás viendo la copia guardada en este dispositivo.</p>'
    : '';
}

export function filaPieza(pieza, marca) {
  return `
  <a class="tarjeta fila-pieza" href="#/pieza/${encodeURIComponent(pieza.id)}">
    <span class="hora">${e(formatoHora(pieza.fecha))}</span>
    <span>
      <p class="titulo">${e(pieza.titulo)}</p>
      <p class="meta">${e(pieza.formato)} · <span class="estado-pieza ${e(pieza.estado)}">${e(ESTADOS[pieza.estado])}</span>${marca ? ` · ${e(marca.nombre)}` : ''}</p>
    </span>
  </a>`;
}

// Número de piezas por aprobar en el menú inferior.
export function actualizarInsignia(piezas, marcaId = null) {
  const insignia = document.querySelector('#menu [data-insignia]');
  if (!insignia) return;
  const n = piezas.filter((p) => p.estado === 'por_aprobar' && (!marcaId || p.marcaId === marcaId)).length;
  insignia.textContent = n > 99 ? '99+' : String(n);
  insignia.hidden = n === 0;
  insignia.setAttribute('aria-label', `${n} por aprobar`);
}
