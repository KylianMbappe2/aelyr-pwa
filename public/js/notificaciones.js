// Notificaciones: permiso, suscripción push (VAPID) y aviso local de prueba.
import { prefs } from './prefs.js';

const urlApi = (ruta) => new URL(`../api/${ruta}`, import.meta.url).href;

export function soportaPush() {
  return 'Notification' in globalThis && 'serviceWorker' in navigator && 'PushManager' in globalThis;
}

export function permisoActual() {
  return 'Notification' in globalThis ? Notification.permission : 'no-soportado';
}

export function base64UrlABytes(base64) {
  const relleno = '='.repeat((4 - (base64.length % 4)) % 4);
  const binario = atob((base64 + relleno).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binario, (c) => c.charCodeAt(0));
}

/**
 * Pide permiso y suscribe al servidor. Devuelve:
 * 'activado' | 'denegado' | 'sin-servidor' (permiso concedido, pero no hay servidor push) | 'no-soportado'.
 */
export async function activarAvisos() {
  if (!soportaPush()) return 'no-soportado';
  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') {
    prefs.avisosActivados = false;
    return 'denegado';
  }
  const registro = await navigator.serviceWorker.ready;
  let clave;
  try {
    const respuesta = await fetch(urlApi('push/clave'));
    if (!respuesta.ok || !(respuesta.headers.get('content-type') ?? '').includes('json')) throw new Error('sin servidor');
    clave = (await respuesta.json()).clave;
  } catch {
    prefs.avisosActivados = true; // los avisos locales sí funcionan
    return 'sin-servidor';
  }
  let suscripcion = await registro.pushManager.getSubscription();
  if (!suscripcion) {
    suscripcion = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlABytes(clave) });
  }
  const guardada = await fetch(urlApi('push/suscribir'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(suscripcion),
  });
  if (!guardada.ok) return 'sin-servidor';
  prefs.avisosActivados = true;
  return 'activado';
}

export async function avisoDePrueba() {
  const registro = await navigator.serviceWorker.ready;
  await registro.showNotification('Aelyr · Avisos activados', {
    body: 'Te avisaremos cuando una pieza de tus marcas espere aprobación.',
    icon: new URL('../icons/icon-192.png', import.meta.url).href,
    badge: new URL('../icons/favicon-32.png', import.meta.url).href,
    tag: 'aelyr-prueba',
    data: { url: './#/' },
  });
}
