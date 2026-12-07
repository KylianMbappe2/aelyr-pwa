// Ciclo de vida del service worker: avisa cuando hay una versión nueva y la activa al aceptar (C9).
let recargando = false;

function mostrarAviso(registro) {
  if (document.getElementById('aviso-version')) return;
  const aviso = document.createElement('div');
  aviso.id = 'aviso-version';
  aviso.setAttribute('role', 'alert');
  aviso.innerHTML = '<span>Hay una versión nueva de Aelyr.</span><button class="boton" type="button">Actualizar</button>';
  aviso.querySelector('button').addEventListener('click', () => {
    aviso.querySelector('button').disabled = true;
    registro.waiting?.postMessage({ tipo: 'SKIP_WAITING' });
  });
  document.body.append(aviso);
}

export function vigilarActualizaciones(registro) {
  if (!registro) return;
  // Ya había una versión esperando (por ejemplo, se cerró la pestaña sin actualizar).
  if (registro.waiting && navigator.serviceWorker.controller) mostrarAviso(registro);

  registro.addEventListener('updatefound', () => {
    const nuevo = registro.installing;
    nuevo?.addEventListener('statechange', () => {
      // Solo se avisa si ya había un SW controlando: en la primera instalación no hay "versión nueva".
      if (nuevo.state === 'installed' && navigator.serviceWorker.controller) mostrarAviso(registro);
    });
  });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recargando) return;
    recargando = true;
    location.reload();
  });

  // Busca actualizaciones al volver a la app y cada 30 minutos.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registro.update().catch(() => {});
  });
  setInterval(() => registro.update().catch(() => {}), 30 * 60 * 1000);
}
