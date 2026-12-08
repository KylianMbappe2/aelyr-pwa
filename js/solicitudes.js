// Solicitudes sobre una pieza (aprobar / pedir cambios) con cola offline y Background Sync.
import './esquema-db.js';
import './cola.js';
import { urlApi } from './servidor.js';

const cola = globalThis.AelyrCola;
// Mismo servidor desde index.html, la ficha SSR (/pieza/:id) y GitHub Pages (ver config.js).
export const URL_SOLICITUDES = urlApi('solicitudes');
export const MAX_TEXTO = 500;

export function crearSolicitud({ piezaId, tipo, texto = '', autor = '' }, ahora = new Date()) {
  if (!['aprobar', 'cambios'].includes(tipo)) throw new Error('Tipo de solicitud inválido');
  const limpio = String(texto).trim().slice(0, MAX_TEXTO);
  if (tipo === 'cambios' && !limpio) throw new Error('Describe los cambios que necesitas.');
  return {
    id: crypto.randomUUID(),
    piezaId,
    tipo,
    texto: limpio,
    autor: String(autor).trim().slice(0, 60) || 'Equipo',
    fecha: ahora.toISOString(),
  };
}

export const pendientes = () => cola.pendientes();

export async function pendientesDe(piezaId) {
  return (await cola.pendientes()).filter((s) => s.piezaId === piezaId);
}

function avisar(resultado) {
  dispatchEvent(new CustomEvent('aelyr:solicitudes', { detail: resultado }));
}

export async function enviarPendientes() {
  const resultado = await cola.enviarPendientes(URL_SOLICITUDES);
  avisar(resultado);
  return resultado;
}

/**
 * Guarda la solicitud en IndexedDB y programa su envío:
 * con Background Sync si existe (Chrome/Android); si no (Safari), al volver el evento `online`.
 * Si hay red, además intenta enviarla de inmediato. El servidor ignora ids repetidos.
 */
export async function encolarSolicitud(solicitud, entorno = globalThis) {
  // Si este dispositivo recibe push, se manda su endpoint para que el servidor no le avise a quien la envió.
  const endpoint = await endpointPropio(entorno);
  await cola.agregar(endpoint ? { ...solicitud, endpoint } : solicitud);
  let mecanismo = 'online';
  try {
    const listo = entorno.navigator?.serviceWorker?.ready;
    // `ready` no se resuelve nunca si el SW no se registró: se limita la espera.
    const registro = listo && await Promise.race([listo, new Promise((r) => setTimeout(() => r(null), 1500))]);
    if (registro && 'sync' in registro && 'SyncManager' in entorno) {
      await registro.sync.register(cola.TAG_SYNC);
      mecanismo = 'sync';
    }
  } catch {
    mecanismo = 'online';
  }
  if (entorno.navigator?.onLine !== false) await enviarPendientes();
  return mecanismo;
}

async function endpointPropio(entorno) {
  try {
    const registro = await entorno.navigator?.serviceWorker?.getRegistration?.();
    return (await registro?.pushManager?.getSubscription())?.endpoint ?? null;
  } catch {
    return null;
  }
}

let escuchando = false;
export function iniciarReintentos() {
  if (escuchando) return;
  escuchando = true;
  // Respaldo para navegadores sin SyncManager y para cuando la app está abierta al volver la red.
  addEventListener('online', () => enviarPendientes());
  navigator.serviceWorker?.addEventListener('message', (evento) => {
    if (evento.data?.tipo === 'solicitudes-enviadas') avisar(evento.data.resultado);
  });
  if (navigator.onLine) enviarPendientes();
}
