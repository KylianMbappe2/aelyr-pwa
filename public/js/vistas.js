// Vistas CSR de Aelyr. Cada vista escribe solo dentro de #contenido.
import { obtenerMarcas, obtenerPiezas, obtenerPieza } from './api.js';
import { agruparPiezas, claveMes, diasDeSemana, moverMes } from './calendario.js';
import { ESTADOS, MESES, claveHoy, escaparHtml as e, formatoHora, nombreDia } from './formato.js';
import { plantillaFicha } from './plantilla-ficha.js';

const estado = { marcaId: null, modo: 'mes', mes: null };

function filaPieza(pieza, marca) {
  return `
  <a class="tarjeta fila-pieza" href="#/pieza/${encodeURIComponent(pieza.id)}">
    <span class="hora">${e(formatoHora(pieza.fecha))}</span>
    <span>
      <p class="titulo">${e(pieza.titulo)}</p>
      <p class="meta">${e(pieza.formato)} · <span class="estado-pieza ${e(pieza.estado)}">${e(ESTADOS[pieza.estado])}</span>${marca ? ` · ${e(marca.nombre)}` : ''}</p>
    </span>
  </a>`;
}

export async function vistaInicio(contenedor) {
  contenedor.innerHTML = '<h1>Aelyr</h1><p class="sub">Calendario de contenido de tu agencia.</p><a class="boton primario" href="#/calendario">Ver calendario</a>';
}

export async function vistaCalendario(contenedor, _params, sigueVigente) {
  const [marcas, piezas] = await Promise.all([obtenerMarcas(), obtenerPiezas()]);
  if (!sigueVigente()) return;
  const hoy = claveHoy();
  if (!estado.mes) estado.mes = { anio: +hoy.slice(0, 4), mes: +hoy.slice(5, 7) - 1 };
  const porId = Object.fromEntries(marcas.map((m) => [m.id, m]));
  const marca = porId[estado.marcaId];

  function pintar() {
    const { anio, mes } = estado.mes;
    const enMesActual = hoy.startsWith(claveMes(anio, mes));
    const dias = diasDeSemana(enMesActual ? hoy : `${claveMes(anio, mes)}-01`);
    const grupos = agruparPiezas(piezas, { modo: estado.modo, anio, mes, dias, marcaId: estado.marcaId });
    const lista = grupos.length
      ? grupos.map((g) => `
          <p class="dia">${g.clave ? e(nombreDia(g.clave, hoy)) : 'Sin fecha'}</p>
          <div class="lista">${g.piezas.map((p) => filaPieza(p, marca ? null : porId[p.marcaId])).join('')}</div>`).join('')
      : `<p class="vacio">No hay piezas ${estado.modo === 'mes' ? 'este mes' : 'esta semana'}.</p>`;
    const titulo = estado.modo === 'mes' ? `${MESES[mes][0].toUpperCase()}${MESES[mes].slice(1)} ${anio}` : `Semana del ${+dias[0].slice(8)} de ${MESES[+dias[0].slice(5, 7) - 1]}`;
    contenedor.innerHTML = `
      <h1>Calendario</h1>
      <p class="sub">${marca ? e(marca.nombre) : 'Todas las marcas'} · <a href="#/marcas">cambiar</a></p>
      <div class="navegacion-mes">
        <button class="icono-boton" data-mover="-1" aria-label="Mes anterior" ${estado.modo === 'semana' ? 'hidden' : ''}>‹</button>
        <strong>${e(titulo)}</strong>
        <button class="icono-boton" data-mover="1" aria-label="Mes siguiente" ${estado.modo === 'semana' ? 'hidden' : ''}>›</button>
      </div>
      <div class="segmentado" role="group" aria-label="Vista del calendario">
        <button data-modo="semana" aria-pressed="${estado.modo === 'semana'}">Semana</button>
        <button data-modo="mes" aria-pressed="${estado.modo === 'mes'}">Mes</button>
      </div>
      ${lista}`;
  }

  contenedor.onclick = (evento) => {
    const mover = evento.target.closest('[data-mover]');
    const modo = evento.target.closest('[data-modo]');
    if (mover) estado.mes = moverMes(estado.mes, Number(mover.dataset.mover));
    else if (modo) estado.modo = modo.dataset.modo;
    else return;
    pintar();
  };
  pintar();
}

export async function vistaMarcas(contenedor, _params, sigueVigente) {
  const [marcas, piezas] = await Promise.all([obtenerMarcas(), obtenerPiezas()]);
  if (!sigueVigente()) return;
  const pendientes = (id) => piezas.filter((p) => p.marcaId === id && p.estado === 'por_aprobar').length;
  contenedor.innerHTML = `
    <h1>Marcas</h1>
    <p class="sub">Elige la marca con la que vas a trabajar. El calendario y el inicio se filtran por ella.</p>
    <div class="lista">
      <button class="tarjeta marca" data-marca="" aria-current="${!estado.marcaId}">
        <span class="inicial" style="background:#fff">∗</span>
        <span><h3>Todas las marcas</h3><p>${marcas.length} marcas de la agencia</p></span>
        <span class="activa">${!estado.marcaId ? 'Activa' : ''}</span>
      </button>
      ${marcas.map((m) => `
      <button class="tarjeta marca" data-marca="${e(m.id)}" aria-current="${estado.marcaId === m.id}">
        <span class="inicial" style="background:${e(m.color)}">${e(m.nombre[0])}</span>
        <span><h3>${e(m.nombre)}</h3><p>${e(m.rubro)} · ${e(m.redes.join(', '))}</p><p>${pendientes(m.id)} por aprobar · Tono: ${e(m.tono)}</p></span>
        <span class="activa">${estado.marcaId === m.id ? 'Activa' : ''}</span>
      </button>`).join('')}
    </div>`;
  contenedor.onclick = (evento) => {
    const boton = evento.target.closest('[data-marca]');
    if (!boton) return;
    estado.marcaId = boton.dataset.marca || null;
    location.hash = '#/calendario';
  };
}

export async function vistaPieza(contenedor, { id }, sigueVigente) {
  const [pieza, marcas] = await Promise.all([obtenerPieza(id), obtenerMarcas()]);
  if (!sigueVigente()) return;
  if (!pieza) {
    contenedor.innerHTML = '<h1>Pieza no encontrada</h1><p class="sub">Puede que se haya eliminado del calendario.</p><a class="boton" href="#/calendario">Ir al calendario</a>';
    return;
  }
  contenedor.onclick = null;
  contenedor.innerHTML = plantillaFicha(pieza, marcas.find((m) => m.id === pieza.marcaId));
}

export async function vistaNoEncontrada(contenedor) {
  contenedor.innerHTML = '<h1>No encontrado</h1><p class="sub">Esta sección no existe.</p><a class="boton" href="#/">Ir al inicio</a>';
}
