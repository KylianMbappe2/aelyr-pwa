// Indicador de conexión en la barra superior.
export function iniciarIndicadorConexion(elemento = document.getElementById('estado-conexion')) {
  if (!elemento) return;
  const pintar = () => {
    const enLinea = navigator.onLine;
    elemento.classList.toggle('sin-red', !enLinea);
    elemento.textContent = enLinea ? '' : 'Sin conexión';
    elemento.title = enLinea ? 'En línea' : 'Sin conexión: trabajas con la copia guardada';
  };
  addEventListener('online', pintar);
  addEventListener('offline', pintar);
  pintar();
}
