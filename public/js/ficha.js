// Punto de entrada de la ficha SSR (/pieza/:id). La hidratación completa llega en la Fase 11.
import { iniciarIndicadorConexion } from './conexion.js';

iniciarIndicadorConexion();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => {});
