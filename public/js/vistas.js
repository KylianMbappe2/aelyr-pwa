// Vistas CSR de Aelyr. Cada vista escribe solo dentro de #contenido.
import { obtenerMarcas, obtenerPiezas, obtenerPieza, origenDatos } from './api.js';
import { agruparPiezas, claveMes, diasDeSemana, moverMes, proximasPiezas } from './calendario.js';
import { ESTADOS, MESES, claveHoy, escaparHtml as e, formatoHora, nombreDia } from './formato.js';
import { plantillaFicha } from './plantilla-ficha.js';
import { hidratarFicha } from './ficha-acciones.js';
import { estadoInstalacion, pedirInstalacion } from './instalar.js';
import { prefs } from './prefs.js';
import { activarAvisos, avisoDePrueba, permisoActual, soportaPush } from './notificaciones.js';

// Estado de la interfaz respaldado por localStorage (marca activa, semana/mes y mes visto).
const estado = {
  get marcaId() { return prefs.marcaActiva; },
  set marcaId(id) { prefs.marcaActiva = id; },
  get modo() { return prefs.modoCalendario; },
  set modo(modo) { prefs.modoCalendario = modo; },
  get mes() { return prefs.mesVisto; },
  set mes(mes) { prefs.mesVisto = mes; },
};

function avisoOrigen() {
  return origenDatos() === 'local'
    ? '<p class="aviso alerta">Sin conexión: estás viendo la copia guardada en este dispositivo.</p>'
    : '';
}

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

function saludo(hora = new Date().getHours()) {
  if (hora < 12) return 'Buenos días';
  if (hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

function tarjetaAvisos(mensaje = '') {
  if (!soportaPush()) {
    return '<div class="tarjeta"><strong>Avisos</strong><p class="sub" style="margin:6px 0 0">Este navegador no admite notificaciones push. En iPhone, instala Aelyr en la pantalla de inicio para activarlas.</p></div>';
  }
  const permiso = permisoActual();
  const activos = permiso === 'granted' && prefs.avisosActivados;
  return `<div class="tarjeta" data-avisos-tarjeta>
    <strong>Avisos de aprobación</strong>
    <p class="sub" style="margin:6px 0 12px">${activos
      ? 'Activados. Te avisaremos cuando una pieza espere tu aprobación.'
      : permiso === 'denied'
        ? 'Bloqueaste las notificaciones. Puedes permitirlas en la configuración del sitio del navegador.'
        : 'Recibe un aviso cuando una pieza de tus marcas espere aprobación.'}</p>
    ${mensaje ? `<p class="aviso" role="status">${e(mensaje)}</p>` : ''}
    ${permiso === 'denied' ? '' : activos
      ? '<button class="boton bloque" data-accion="probar-aviso">Enviar aviso de prueba</button>'
      : '<button class="boton bloque" data-accion="avisos">Activar avisos</button>'}
  </div>`;
}

function tarjetaInstalacion() {
  const estadoActual = estadoInstalacion();
  if (estadoActual === 'instalada') return '';
  if (estadoActual === 'ios') {
    return `<div class="tarjeta" data-instalar>
      <strong>Instala Aelyr en tu iPhone</strong>
      <p class="sub" style="margin:6px 0 0">Toca <b>Compartir</b> en Safari y luego <b>Agregar a pantalla de inicio</b>.</p>
    </div>`;
  }
  return `<div class="tarjeta" data-instalar>
    <strong>Lleva Aelyr contigo</strong>
    <p class="sub" style="margin:6px 0 12px">Instálala para abrirla como app, revisar el calendario sin conexión y recibir avisos.</p>
    <button class="boton primario bloque" data-accion="instalar" ${estadoActual === 'disponible' ? '' : 'disabled'}>Instalar Aelyr</button>
    ${estadoActual === 'disponible' ? '' : '<p class="sub" style="margin:8px 0 0;font-size:14px">Si el botón está desactivado, usa «Instalar app» en el menú del navegador.</p>'}
  </div>`;
}

export async function vistaInicio(contenedor, _params, sigueVigente) {
  const [marcas, piezas] = await Promise.all([obtenerMarcas(), obtenerPiezas()]);
  if (!sigueVigente()) return;
  const hoy = claveHoy();
  const marca = marcas.find((m) => m.id === estado.marcaId);
  const deLaMarca = marca ? piezas.filter((p) => p.marcaId === marca.id) : piezas;
  const porAprobar = deLaMarca.filter((p) => p.estado === 'por_aprobar');
  const semana = diasDeSemana(hoy);
  const enSemana = deLaMarca.filter((p) => p.fecha && semana.includes(p.fecha.slice(0, 10)));
  const proximas = proximasPiezas(piezas, hoy, 3, marca?.id ?? null);
  const porId = Object.fromEntries(marcas.map((m) => [m.id, m]));

  function pintar() {
    contenedor.innerHTML = `
      ${avisoOrigen()}
      <h1>${saludo()}</h1>
      <p class="sub">${marca ? `Trabajando con <b>${e(marca.nombre)}</b>` : 'Todas las marcas de la agencia'} · <a href="#/marcas">cambiar</a></p>

      <div class="resumen">
        <a class="tarjeta" href="#/calendario"><span class="cifra">${porAprobar.length}</span><span>por aprobar</span></a>
        <a class="tarjeta" href="#/calendario"><span class="cifra">${enSemana.length}</span><span>esta semana</span></a>
      </div>

      <div data-avisos></div>

      <h2>Próximas publicaciones</h2>
      <div class="lista">${proximas.length ? proximas.map((p) => filaPieza(p, marca ? null : porId[p.marcaId])).join('') : '<p class="vacio">No hay publicaciones próximas.</p>'}</div>

      ${porAprobar.length ? `<h2>Esperan tu aprobación</h2><div class="lista">${porAprobar.slice(0, 4).map((p) => filaPieza(p, marca ? null : porId[p.marcaId])).join('')}</div>` : ''}

      <h2>App</h2>
      <div class="lista">
        ${tarjetaInstalacion()}
        ${tarjetaAvisos(mensajeAvisos)}
      </div>`;
  }
  let mensajeAvisos = '';
  const TEXTOS_AVISOS = {
    activado: 'Listo: este dispositivo recibirá los avisos de Aelyr.',
    denegado: 'Sin permiso no podemos avisarte. Puedes cambiarlo en la configuración del navegador.',
    'sin-servidor': 'Permiso concedido. Los avisos push necesitan el servidor de Aelyr; los avisos locales sí funcionan.',
    'no-soportado': 'Este navegador no admite notificaciones.',
  };

  contenedor.onclick = async (evento) => {
    if (evento.target.closest('[data-accion="instalar"]')) {
      await pedirInstalacion();
      pintar();
    } else if (evento.target.closest('[data-accion="avisos"]')) {
      try {
        mensajeAvisos = TEXTOS_AVISOS[await activarAvisos()];
      } catch (error) {
        console.error(error);
        mensajeAvisos = 'No se pudieron activar los avisos. Intenta de nuevo.';
      }
      pintar();
    } else if (evento.target.closest('[data-accion="probar-aviso"]')) {
      await avisoDePrueba().catch(() => {});
    }
  };
  const alCambiar = () => {
    if (!sigueVigente()) return removeEventListener('aelyr:instalacion', alCambiar);
    pintar();
  };
  addEventListener('aelyr:instalacion', alCambiar);
  pintar();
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
      ${avisoOrigen()}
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
  hidratarFicha(contenedor.querySelector('#ficha'));
}

export async function vistaNoEncontrada(contenedor) {
  contenedor.innerHTML = '<h1>No encontrado</h1><p class="sub">Esta sección no existe.</p><a class="boton" href="#/">Ir al inicio</a>';
}
