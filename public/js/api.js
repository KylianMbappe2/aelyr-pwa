// Acceso a datos. Con servidor (npm start) usa /api; en GitHub Pages usa los JSON estáticos de data/.
// Cada respuesta buena se copia a IndexedDB; si no hay red, se lee de ahí (C7).
import { leer, leerTodos, reemplazarTodos, guardar } from './db.js';
import { urlApi, urlDatos } from './servidor.js';

let origenUltimo = 'red';
export const origenDatos = () => origenUltimo; // 'red' | 'local'

async function json(url) {
  const respuesta = await fetch(url, { headers: { Accept: 'application/json' } });
  const tipo = respuesta.headers.get('content-type') ?? '';
  if (!respuesta.ok || !tipo.includes('json')) throw new Error(`${url}: ${respuesta.status}`);
  // El service worker marca con X-Aelyr-Cache las respuestas que salen de su caché (Network First sin red).
  if (respuesta.headers.get('X-Aelyr-Cache')) origenUltimo = 'local';
  return respuesta.json();
}

async function primeroQueResponda(urls) {
  let ultimo;
  for (const url of urls) {
    try { return await json(url); } catch (error) { ultimo = error; }
  }
  throw ultimo;
}

async function conRespaldo(almacen, urls) {
  try {
    origenUltimo = 'red';
    const datos = await primeroQueResponda(urls);
    reemplazarTodos(almacen, datos).catch((error) => console.warn('No se guardó en IndexedDB', error));
    return datos;
  } catch (error) {
    const locales = await leerTodos(almacen).catch(() => []);
    if (!locales.length) throw error;
    origenUltimo = 'local';
    return locales;
  }
}

export function obtenerMarcas() {
  return conRespaldo('marcas', [urlApi('marcas'), urlDatos('marcas.json')]);
}

export function obtenerPiezas() {
  return conRespaldo('piezas', [urlApi('piezas'), urlDatos('piezas.json')]);
}

export async function obtenerPieza(id) {
  try {
    const pieza = await json(urlApi(`piezas/${encodeURIComponent(id)}`));
    guardar('piezas', pieza).catch(() => {});
    return pieza;
  } catch {
    try {
      const piezas = await json(urlDatos('piezas.json'));
      return piezas.find((p) => p.id === id) ?? null;
    } catch {
      return leer('piezas', id);
    }
  }
}
