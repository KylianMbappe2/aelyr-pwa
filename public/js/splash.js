// Splash dentro de la app: mismo fondo negro y logo que el Splash del sistema (C2/C6).
const MINIMO_MS = 900;
const inicio = performance.now();

export function ocultarSplash() {
  const splash = document.getElementById('splash');
  if (!splash) return;
  const espera = Math.max(0, MINIMO_MS - (performance.now() - inicio));
  setTimeout(() => {
    splash.classList.add('oculto');
    splash.addEventListener('transitionend', () => splash.remove(), { once: true });
    setTimeout(() => splash.remove(), 600);
  }, espera);
}
