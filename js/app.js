// Arranque de Aelyr PWA: registra el service worker y monta el enrutador de vistas CSR.
import { iniciarRouter } from './router.js';
import { iniciarInstalacion } from './instalar.js';
import { ocultarSplash } from './splash.js';
import { iniciarReintentos } from './solicitudes.js';
import { iniciarIndicadorConexion } from './conexion.js';
import { vigilarActualizaciones } from './actualizacion.js';
import { vistaPendientes } from './vista-pendientes.js';
import { vistaAcceso } from './vista-acceso.js';
import { vistaCuenta } from './vista-cuenta.js';
import { vistaSubidas, vistaSubir } from './vista-subidas.js';
import { vistaInicio, vistaCalendario, vistaMarcas, vistaPieza, vistaHistorial, vistaNoEncontrada } from './vistas.js';
import { prefs } from './prefs.js';

async function registrarServiceWorker() {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('./sw.js', { scope: './' });
  } catch (error) {
    console.warn('No se pudo registrar el service worker', error);
    return null;
  }
}

iniciarInstalacion();
iniciarRouter({
  inicio: vistaInicio,
  calendario: vistaCalendario,
  pendientes: vistaPendientes,
  marcas: vistaMarcas,
  subidas: vistaSubidas,
  subir: vistaSubir,
  cuenta: vistaCuenta,
  acceso: vistaAcceso,
  pieza: vistaPieza,
  historial: vistaHistorial,
  'no-encontrada': vistaNoEncontrada,
}, document.getElementById('contenido'), { haySesion: () => Boolean(prefs.sesion) }).finally(ocultarSplash);
iniciarIndicadorConexion();
registrarServiceWorker().then((registro) => {
  vigilarActualizaciones(registro);
  iniciarReintentos();
});
