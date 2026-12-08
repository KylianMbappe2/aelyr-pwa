// Arranque de Aelyr PWA: registra el service worker y monta el enrutador de vistas CSR.
import { iniciarRouter } from './router.js';
import { iniciarInstalacion } from './instalar.js';
import { ocultarSplash } from './splash.js';
import { iniciarReintentos } from './solicitudes.js';
import { iniciarIndicadorConexion } from './conexion.js';
import { vigilarActualizaciones } from './actualizacion.js';
import { vistaPendientes } from './vista-pendientes.js';
import { vistaInicio, vistaCalendario, vistaMarcas, vistaPieza, vistaNoEncontrada } from './vistas.js';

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
  pieza: vistaPieza,
  'no-encontrada': vistaNoEncontrada,
}, document.getElementById('contenido')).finally(ocultarSplash);
iniciarIndicadorConexion();
registrarServiceWorker().then((registro) => {
  vigilarActualizaciones(registro);
  iniciarReintentos();
});
