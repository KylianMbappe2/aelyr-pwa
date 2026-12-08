// SSR de la ficha de pieza: documento completo con el shell de Aelyr y la misma plantilla del cliente.
import { plantillaFicha } from '../public/js/plantilla-ficha.js';
import { escaparHtml } from '../public/js/formato.js';

function documento({ titulo, cuerpo }) {
  // Rutas relativas (../) para funcionar también si la app vive en una subruta.
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#000000">
  <title>${escaparHtml(titulo)} · Aelyr</title>
  <link rel="manifest" href="../manifest.json">
  <link rel="icon" type="image/png" sizes="32x32" href="../icons/favicon-32.png">
  <link rel="apple-touch-icon" href="../icons/apple-touch-icon.png">
  <link rel="stylesheet" href="../css/app.css">
</head>
<body data-vista="pieza">
  <header id="barra">
    <a class="logo" href="../#/" aria-label="Aelyr, cartera"><img class="avatar" src="../img/avatar.webp" alt="" width="30" height="30"><span>aelyr</span></a>
    <span id="estado-conexion" class="estado" role="status" aria-live="polite"></span>
  </header>
  <main id="contenido" tabindex="-1">${cuerpo}</main>
  <nav id="menu" aria-label="Secciones">
    <a href="../#/" data-seccion="inicio"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M3 12.5h18"/></svg><span>Cartera</span></a>
    <a href="../#/pendientes" data-seccion="pendientes" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13.5 6.5 5h11l2.5 8.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13.5h4.5l1 2h5l1-2H20"/></svg><span>Pendientes</span></a>
    <a href="../#/calendario" data-seccion="calendario"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg><span>Agenda</span></a>
    <a href="../#/subidas" data-seccion="subidas"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4 14v4.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V14"/></svg><span>Subidas</span></a>
    <a href="../#/cuenta" data-seccion="cuenta"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5"/></svg><span>Cuenta</span></a>
  </nav>
  <script type="module" src="../js/ficha.js"></script>
</body>
</html>`;
}

export function paginaFicha(pieza, marca) {
  return documento({ titulo: pieza.titulo, cuerpo: plantillaFicha(pieza, marca, { volver: '../#/pendientes' }) });
}

export function paginaNoEncontrada() {
  return documento({
    titulo: 'Pieza no encontrada',
    cuerpo: '<h1>Pieza no encontrada</h1><p class="sub">Puede que se haya eliminado de la agenda.</p><a class="boton" href="../#/pendientes">Ir a Pendientes</a>',
  });
}
