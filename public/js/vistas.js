// Vistas CSR de Aelyr con el diseño de la app móvil. Cada vista escribe solo dentro de #contenido.
import { obtenerMarcas, obtenerPiezas, obtenerPieza } from './api.js';
import { actualizarInsignia, avisoOrigen, filaPieza } from './componentes.js';
import { agruparPiezas, claveMes, diasDeSemana, moverMes, resumenCartera } from './calendario.js';
import { ESTADOS, MESES, claveHoy, escaparHtml as e, nombreDia, partesFecha } from './formato.js';
import { plantillaFicha } from './plantilla-ficha.js';
import { hidratarFicha, historialDelServidor } from './ficha-acciones.js';
import { pendientesDe } from './solicitudes.js';
import { prefs } from './prefs.js';
import { manejarTarjetasApp, tarjetaInstalacion } from './vista-cuenta.js';

const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// Estado de la interfaz respaldado por localStorage (marca activa, semana/mes, mes y semana vistos).
const estado = {
  get marcaId() { return prefs.marcaActiva; },
  set marcaId(id) { prefs.marcaActiva = id; },
  get modo() { return prefs.modoCalendario; },
  set modo(modo) { prefs.modoCalendario = modo; },
  get mes() { return prefs.mesVisto; },
  set mes(mes) { prefs.mesVisto = mes; },
  get semana() { return prefs.semanaVista; },
  set semana(clave) { prefs.semanaVista = clave; },
};

// ---------- Cartera (Home) ----------
const ETIQUETAS = {
  revisar: '<span class="etiqueta error">Revisar</span>',
  por_aprobar: '<span class="etiqueta">Por aprobar</span>',
  al_dia: '<span class="etiqueta suave">Al día</span>',
};

function resumenTexto(r) {
  const piezas = `${r.total} ${r.total === 1 ? 'pieza' : 'piezas'} este mes`;
  if (r.cambios) return `${piezas} · ${r.cambios} con problemas`;
  if (r.porAprobar) return `${piezas} · ${r.porAprobar} por aprobar`;
  return `${piezas} · todo al día`;
}

export async function vistaInicio(contenedor, _params, sigueVigente) {
  const [marcas, piezas] = await Promise.all([obtenerMarcas(), obtenerPiezas()]);
  if (!sigueVigente()) return;
  actualizarInsignia(piezas, estado.marcaId);
  const hoy = partesFecha(claveHoy());
  const resumen = resumenCartera(marcas, piezas, { anio: hoy.anio, mes: hoy.mes });
  const atencion = resumen.filter((r) => r.estado !== 'al_dia').length;
  const textoAtencion = atencion === 0 ? 'Todo al día' : atencion === 1 ? '1 marca necesita atención' : `${atencion} marcas necesitan atención`;

  function pintar() {
    contenedor.innerHTML = `
      ${avisoOrigen()}
      <h1>Cartera</h1>
      <p class="sub">Estado de ${MESES[hoy.mes]} ${hoy.anio} por marca</p>
      <p class="sub" style="font-size:15px;margin-bottom:14px">${textoAtencion}</p>
      <div class="lista">
        ${resumen.map((r) => `
        <button class="tarjeta marca-cartera" data-marca="${e(r.marca.id)}" aria-label="${e(r.marca.nombre)}: ${e(resumenTexto(r))}">
          <span class="cabecera"><h3>${e(r.marca.nombre)}</h3>${ETIQUETAS[r.estado]}</span>
          <p class="meta">${e(r.marca.rubro)} · ${e(r.marca.ciudad)}</p>
          <p class="resumen-marca">${e(resumenTexto(r))}</p>
        </button>`).join('')}
      </div>
      <div data-app style="margin-top:28px">${tarjetaInstalacion()}</div>`;
  }

  contenedor.onclick = async (evento) => {
    const tarjeta = evento.target.closest('[data-marca]');
    if (tarjeta) {
      estado.marcaId = tarjeta.dataset.marca;
      location.hash = '#/pendientes';
      return;
    }
    if (await manejarTarjetasApp(evento)) pintar();
  };
  const alCambiar = () => {
    if (!sigueVigente()) return removeEventListener('aelyr:instalacion', alCambiar);
    pintar();
  };
  addEventListener('aelyr:instalacion', alCambiar);
  pintar();
}

// ---------- Agenda ----------
export async function vistaCalendario(contenedor, _params, sigueVigente) {
  const [marcas, piezas] = await Promise.all([obtenerMarcas(), obtenerPiezas()]);
  if (!sigueVigente()) return;
  const hoy = claveHoy();
  if (!estado.mes) estado.mes = { anio: +hoy.slice(0, 4), mes: +hoy.slice(5, 7) - 1 };
  if (!estado.semana) estado.semana = hoy;
  const porId = Object.fromEntries(marcas.map((m) => [m.id, m]));
  const marca = porId[estado.marcaId];

  function pintar() {
    const { anio, mes } = estado.mes;
    const dias = diasDeSemana(estado.semana);
    const grupos = agruparPiezas(piezas, { modo: estado.modo, anio, mes, dias, marcaId: estado.marcaId });
    const lista = grupos.length
      ? grupos.map((g) => `
          <p class="dia">${g.clave ? e(nombreDia(g.clave, hoy)) : 'Sin fecha'}</p>
          <div class="lista">${g.piezas.map((p) => filaPieza(p, marca ? null : porId[p.marcaId])).join('')}</div>`).join('')
      : `<p class="vacio" style="margin-top:18px">No hay piezas ${estado.modo === 'mes' ? 'este mes' : 'esta semana'}.</p>`;
    const rango = `${+dias[0].slice(8)}–${+dias[6].slice(8)}`;
    contenedor.innerHTML = `
      ${avisoOrigen()}
      <h1>Agenda</h1>
      <p class="sub">${marca ? e(marca.nombre) : 'Todas las marcas'}</p>
      <div class="navegacion-mes">
        <button class="icono-boton" data-mover="-1" aria-label="Mes anterior">‹</button>
        <strong>${e(mayuscula(MESES[mes]))} ${anio}</strong>
        <button class="icono-boton" data-mover="1" aria-label="Mes siguiente">›</button>
      </div>
      <div class="segmentado" role="group" aria-label="Vista de la agenda">
        <button data-modo="semana" aria-pressed="${estado.modo === 'semana'}">Semana</button>
        <button data-modo="mes" aria-pressed="${estado.modo === 'mes'}">Mes</button>
      </div>
      ${estado.modo === 'semana' ? `
      <div class="navegacion-semana">
        <button class="enlace suave" data-semana="-1" aria-label="Semana anterior">‹ Semana</button>
        <strong aria-label="Semana del ${e(rango)}">${e(rango)}</strong>
        <button class="enlace suave" data-semana="1" aria-label="Semana siguiente">Semana ›</button>
      </div>` : ''}
      ${lista}`;
  }

  function irASemana(clave) {
    estado.semana = clave;
    const p = partesFecha(clave);
    estado.mes = { anio: p.anio, mes: p.mes };
  }

  contenedor.onclick = (evento) => {
    const mover = evento.target.closest('[data-mover]');
    const modo = evento.target.closest('[data-modo]');
    const semana = evento.target.closest('[data-semana]');
    if (mover) {
      estado.mes = moverMes(estado.mes, Number(mover.dataset.mover));
      const inicioMes = `${claveMes(estado.mes.anio, estado.mes.mes)}-01`;
      estado.semana = hoy.startsWith(claveMes(estado.mes.anio, estado.mes.mes)) ? hoy : inicioMes;
    } else if (modo) {
      estado.modo = modo.dataset.modo;
    } else if (semana) {
      const base = partesFecha(estado.semana);
      const d = new Date(base.anio, base.mes, base.dia + 7 * Number(semana.dataset.semana));
      irASemana(claveHoy(d));
    } else {
      return;
    }
    pintar();
  };
  pintar();
}

// ---------- Elegir marca ----------
export async function vistaMarcas(contenedor, _params, sigueVigente) {
  const [marcas, piezas] = await Promise.all([obtenerMarcas(), obtenerPiezas()]);
  if (!sigueVigente()) return;
  const pendientes = (id) => piezas.filter((p) => p.marcaId === id && p.estado === 'por_aprobar').length;
  const activa = (id) => (estado.marcaId ?? '') === id;
  contenedor.innerHTML = `
    <div class="arriba-ficha"><a class="volver" href="#/cuenta">‹ Cuenta</a></div>
    <h1>Cambiar marca</h1>
    <p class="sub">Pendientes, Agenda y Subidas se filtran por la marca activa.</p>
    <div class="lista">
      <button class="tarjeta marca-cartera" data-marca="" aria-current="${activa('')}">
        <span class="cabecera"><h3>Todas las marcas</h3>${activa('') ? '<span class="etiqueta">Activa</span>' : ''}</span>
        <p class="meta">${marcas.length} marcas de Estudio Brote</p>
      </button>
      ${marcas.map((m) => `
      <button class="tarjeta marca-cartera" data-marca="${e(m.id)}" aria-current="${activa(m.id)}">
        <span class="cabecera"><h3>${e(m.nombre)}</h3>${activa(m.id) ? '<span class="etiqueta">Activa</span>' : ''}</span>
        <p class="meta">${e(m.rubro)} · ${e(m.redes.join(', '))}</p>
        <p class="meta">${pendientes(m.id)} por aprobar · Tono: ${e(m.tono)}</p>
      </button>`).join('')}
    </div>`;
  contenedor.onclick = (evento) => {
    const boton = evento.target.closest('[data-marca]');
    if (!boton) return;
    estado.marcaId = boton.dataset.marca || null;
    history.length > 1 ? history.back() : (location.hash = '#/pendientes');
  };
}

// ---------- Ficha de pieza ----------
export async function vistaPieza(contenedor, { id }, sigueVigente) {
  const [pieza, marcas] = await Promise.all([obtenerPieza(id), obtenerMarcas()]);
  if (!sigueVigente()) return;
  if (!pieza) {
    contenedor.innerHTML = '<div class="arriba-ficha"><a class="volver" href="#/pendientes">‹ Pendientes</a></div><h1>Pieza no encontrada</h1><p class="sub">Puede que se haya eliminado de la agenda.</p>';
    return;
  }
  contenedor.innerHTML = plantillaFicha(pieza, marcas.find((m) => m.id === pieza.marcaId));
  hidratarFicha(contenedor.querySelector('#ficha'));
}

// ---------- Historial de la pieza ----------
function fechaHistorial(iso) {
  const d = new Date(iso);
  const dos = (n) => String(n).padStart(2, '0');
  return `${d.getDate()}/${d.getMonth() + 1} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

function eventoHistorial(s, pendiente) {
  const titulo = s.tipo === 'aprobar' ? 'Aprobación' : 'Cambios pedidos';
  return `<li><span class="punto" aria-hidden="true"></span><div>
    <h3>${titulo}${pendiente ? ' · pendiente de envío' : ''}</h3>
    <p class="meta">${e(s.autor || 'Equipo')} · ${e(fechaHistorial(s.fecha))} · v1</p>
    ${s.texto ? `<p class="texto">${e(s.texto)}</p>` : `<p class="texto">${s.tipo === 'aprobar' ? 'Versión 1 aprobada' : ''}</p>`}
  </div></li>`;
}

export async function vistaHistorial(contenedor, { id }, sigueVigente) {
  const [pieza, delServidor, enCola] = await Promise.all([obtenerPieza(id), historialDelServidor(id), pendientesDe(id).catch(() => [])]);
  if (!sigueVigente()) return;
  const volver = `#/pieza/${encodeURIComponent(id)}`;
  if (!pieza) {
    contenedor.innerHTML = `<div class="arriba-ficha"><a class="volver" href="${volver}">‹ Pieza</a></div><h1>Historial</h1><p class="sub">No encontramos esta pieza.</p>`;
    return;
  }
  const eventos = [
    ...enCola.map((s) => eventoHistorial(s, true)),
    ...[...(delServidor ?? [])].sort((a, b) => b.fecha.localeCompare(a.fecha)).map((s) => eventoHistorial(s, false)),
  ];
  contenedor.innerHTML = `
    <div class="arriba-ficha">
      <a class="volver" href="${volver}" style="color:var(--texto-suave)">‹ Pieza</a>
      <span class="logo"><img class="avatar" src="./img/avatar.webp" alt="" width="30" height="30"><span>aelyr</span></span>
    </div>
    <h1>Historial</h1>
    <p class="sub">${e(pieza.titulo)} · ${e(ESTADOS[pieza.estado] ?? pieza.estado)}</p>
    ${delServidor === null ? '<p class="aviso">Sin conexión con el servidor: solo se muestra lo guardado en este dispositivo.</p>' : ''}
    <ul class="linea-tiempo">
      ${eventos.join('')}
      <li><span class="punto" aria-hidden="true"></span><div>
        <h3>Versión 1</h3>
        <p class="meta">Equipo de contenido · v1</p>
        <p class="texto">Pieza creada · ${e(pieza.formato)} para ${e(pieza.red)}</p>
      </div></li>
    </ul>`;
}

export async function vistaNoEncontrada(contenedor) {
  contenedor.innerHTML = '<h1>No encontrado</h1><p class="sub">Esta sección no existe.</p><a class="boton" href="#/">Ir a Cartera</a>';
}
