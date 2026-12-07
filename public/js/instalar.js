// Botón de instalación: guarda el evento beforeinstallprompt para lanzarlo desde Home.
let eventoDiferido = null;

export function yaInstalada() {
  return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

export function esIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
}

// 'instalada' | 'disponible' | 'ios' | 'no-disponible'
export function estadoInstalacion() {
  if (yaInstalada()) return 'instalada';
  if (eventoDiferido) return 'disponible';
  if (esIOS()) return 'ios';
  return 'no-disponible';
}

function avisar() {
  dispatchEvent(new CustomEvent('aelyr:instalacion', { detail: estadoInstalacion() }));
}

export async function pedirInstalacion() {
  if (!eventoDiferido) return 'no-disponible';
  eventoDiferido.prompt();
  const { outcome } = await eventoDiferido.userChoice;
  eventoDiferido = null;
  avisar();
  return outcome; // 'accepted' | 'dismissed'
}

export function iniciarInstalacion() {
  addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault();
    eventoDiferido = evento;
    avisar();
  });
  addEventListener('appinstalled', () => {
    eventoDiferido = null;
    avisar();
  });
}
