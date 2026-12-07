// Punto de entrada de la ficha SSR (/pieza/:id): el HTML ya viene del servidor; aquí solo se hidrata.
import { iniciarIndicadorConexion } from './conexion.js';
import { hidratarFicha } from './ficha-acciones.js';
import { iniciarReintentos } from './solicitudes.js';

iniciarIndicadorConexion();
hidratarFicha(document.getElementById('ficha'));
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('../sw.js', { scope: '../' }).then(iniciarReintentos).catch(() => {});
}
