// Plantilla única de la ficha de pieza. La usa el servidor (SSR en /pieza/:id) y el cliente (CSR en #/pieza/:id),
// así el HTML es idéntico y ficha-acciones.js puede hidratarlo en ambos casos. Diseño de la app móvil.
import { ESTADOS, escaparHtml as e, formatoFecha } from './formato.js';

export function plantillaFicha(pieza, marca, { volver = '#/pendientes', historial = null } = {}) {
  const hashtags = pieza.hashtags?.length
    ? `<p class="sub" style="margin-top:12px">${pieza.hashtags.map(e).join(' ')}</p>`
    : '';
  const urlHistorial = historial ?? `${volver.replace(/pendientes$/, '')}pieza/${encodeURIComponent(pieza.id)}/historial`;
  return `
<article id="ficha" class="ficha" data-pieza-id="${e(pieza.id)}">
  <div class="arriba-ficha">
    <a class="volver" href="${e(volver)}">‹ Pendientes</a>
    <a class="enlace" href="${e(urlHistorial)}">Historial</a>
  </div>
  <p class="sub" style="margin:0 0 4px">${e(marca?.nombre ?? '')}</p>
  <h1>${e(pieza.titulo)}</h1>
  <div class="pills">
    <span class="pill fuerte">${e(pieza.formato)}</span>
    <span class="pill">${e(pieza.red)}</span>
    <span class="pill estado-pieza ${e(pieza.estado)}" data-estado>${e(ESTADOS[pieza.estado] ?? pieza.estado)}</span>
  </div>
  <p class="sub">${pieza.fecha ? `Programada: ${e(formatoFecha(pieza.fecha))}` : 'Sin fecha programada'}</p>

  <h2>Contenido</h2>
  <div class="tarjeta contenido-pieza">${e(pieza.texto)}</div>
  ${hashtags}

  <h2>Objetivo</h2>
  <div class="tarjeta">${e(pieza.objetivo ?? '—')}</div>

  <h2>Destinos y vista previa</h2>
  <div class="tarjeta destino">
    <p class="red">${e(pieza.red)} · 1</p>
    <p style="margin:0">${e(pieza.formato)}</p>
  </div>

  <h2>Material</h2>
  <div class="tarjeta material" data-material>
    <p class="sub" style="margin:0" data-material-vacio>Esta pieza todavía no tiene material asociado.</p>
  </div>

  <h2>Solicitudes</h2>
  <div class="tarjeta" data-solicitudes>
    <p class="sub" style="margin:0">Abre la ficha en la app para aprobar o pedir cambios.</p>
  </div>
</article>`;
}
