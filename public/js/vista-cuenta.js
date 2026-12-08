// Vista «Cuenta» (como en la app móvil) y tarjetas de la app: instalación (C6) y avisos push (C10).
import { obtenerMarcas } from './api.js';
import { escaparHtml as e } from './formato.js';
import { estadoInstalacion, pedirInstalacion } from './instalar.js';
import { activarAvisos, avisoDePrueba, permisoActual, soportaPush } from './notificaciones.js';
import { prefs } from './prefs.js';

const ORGANIZACION = 'Estudio Brote';
let mensajeAvisos = '';

const TEXTOS_AVISOS = {
  activado: 'Listo: este dispositivo recibirá los avisos de Aelyr.',
  denegado: 'Sin permiso no podemos avisarte. Puedes cambiarlo en la configuración del navegador.',
  'sin-servidor': 'Permiso concedido. Los avisos push necesitan el servidor de Aelyr; los avisos locales sí funcionan.',
  'no-soportado': 'Este navegador no admite notificaciones.',
};

export function tarjetaInstalacion() {
  const estadoActual = estadoInstalacion();
  if (estadoActual === 'instalada') return '';
  if (estadoActual === 'ios') {
    return `<div class="tarjeta" data-instalar>
      <h3>Instala Aelyr en tu iPhone</h3>
      <p class="meta">Toca <b>Compartir</b> en Safari y luego <b>Agregar a pantalla de inicio</b>.</p>
    </div>`;
  }
  return `<div class="tarjeta" data-instalar>
    <h3>Lleva Aelyr contigo</h3>
    <p class="meta">Instálala para abrirla como app, revisar la agenda sin conexión y recibir avisos.</p>
    <div class="acciones"><button class="boton primario bloque" data-accion="instalar" ${estadoActual === 'disponible' ? '' : 'disabled'}>Instalar Aelyr</button></div>
    ${estadoActual === 'disponible' ? '' : '<p class="nota">Si el botón está desactivado, usa «Instalar app» en el menú del navegador.</p>'}
  </div>`;
}

export function tarjetaAvisos() {
  if (!soportaPush()) {
    return '<div class="tarjeta"><h3>Avisos</h3><p class="meta">Este navegador no admite notificaciones push. En iPhone, instala Aelyr en la pantalla de inicio para activarlas.</p></div>';
  }
  const permiso = permisoActual();
  const activos = permiso === 'granted' && prefs.avisosActivados;
  return `<div class="tarjeta" data-avisos-tarjeta>
    <h3>Avisos de aprobación</h3>
    <p class="meta">${activos
      ? 'Activados. Te avisaremos cuando una pieza espere tu aprobación.'
      : permiso === 'denied'
        ? 'Bloqueaste las notificaciones. Puedes permitirlas en la configuración del sitio del navegador.'
        : 'Recibe un aviso cuando una pieza de tus marcas espere aprobación.'}</p>
    ${mensajeAvisos ? `<p class="aviso" role="status" style="margin:14px 0 0">${e(mensajeAvisos)}</p>` : ''}
    ${permiso === 'denied' ? '' : `<div class="acciones">${activos
      ? '<button class="boton bloque" data-accion="probar-aviso">Enviar aviso de prueba</button>'
      : '<button class="boton bloque" data-accion="avisos">Activar avisos</button>'}</div>`}
  </div>`;
}

// Atiende los botones de las tarjetas de la app. Devuelve true si hay que volver a pintar.
export async function manejarTarjetasApp(evento) {
  if (evento.target.closest('[data-accion="instalar"]')) {
    await pedirInstalacion();
    return true;
  }
  if (evento.target.closest('[data-accion="avisos"]')) {
    try {
      mensajeAvisos = TEXTOS_AVISOS[await activarAvisos()];
    } catch (error) {
      console.error(error);
      mensajeAvisos = 'No se pudieron activar los avisos. Intenta de nuevo.';
    }
    return true;
  }
  if (evento.target.closest('[data-accion="probar-aviso"]')) {
    await avisoDePrueba().catch(() => {});
  }
  return false;
}

export async function vistaCuenta(contenedor, _params, sigueVigente) {
  const marcas = await obtenerMarcas();
  if (!sigueVigente()) return;
  const sesion = prefs.sesion ?? { nombre: 'Invitado', correo: '' };
  const marca = marcas.find((m) => m.id === prefs.marcaActiva);
  let aviso = '';

  function pintar() {
    contenedor.innerHTML = `
      <h1>Cuenta</h1>
      <div class="tarjeta" style="margin-top:18px">
        <h3>${e(sesion.nombre)}</h3>
        ${sesion.correo ? `<p class="meta">${e(sesion.correo)}</p>` : ''}
      </div>

      <p class="sub" style="margin:26px 0 12px;font-size:15px">Espacio actual</p>
      <div class="tarjeta">
        <dl class="datos">
          <dt>Organización</dt><dd>${ORGANIZACION}</dd>
          <dt>Tu rol</dt><dd>Propietario</dd>
          <dt>Marca activa</dt><dd>${marca ? e(marca.nombre) : 'Todas las marcas'} · <a class="enlace" href="#/marcas" style="font-size:15px">Cambiar</a></dd>
        </dl>
      </div>

      <p class="sub" style="margin:22px 0 14px;font-size:15px">Equipo, marcas, conexiones y facturación se configuran en la web.</p>
      ${aviso ? `<p class="aviso" role="status">${e(aviso)}</p>` : ''}
      <div class="acciones pila">
        <button class="boton cuadrado bloque" data-accion="web">Abrir configuración en la web</button>
      </div>

      <h2>App</h2>
      <div class="lista">
        ${tarjetaInstalacion()}
        ${tarjetaAvisos()}
      </div>

      <div class="acciones pila" style="margin-top:28px">
        <button class="boton cuadrado bloque" data-accion="salir">Cerrar sesión</button>
      </div>`;
  }

  contenedor.onclick = async (evento) => {
    if (evento.target.closest('[data-accion="web"]')) {
      aviso = 'La configuración del equipo vive en la web de Aelyr; no forma parte de esta demo.';
      return pintar();
    }
    if (evento.target.closest('[data-accion="salir"]')) {
      prefs.sesion = null;
      location.hash = '#/acceso';
      return;
    }
    if (await manejarTarjetasApp(evento) && sigueVigente()) pintar();
  };
  const alCambiar = () => {
    if (!sigueVigente()) return removeEventListener('aelyr:instalacion', alCambiar);
    pintar();
  };
  addEventListener('aelyr:instalacion', alCambiar);
  pintar();
}
