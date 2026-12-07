// Lectura de marcas y piezas (data/*.json es la fuente de verdad de la demo).
import { readFile } from 'node:fs/promises';

const carpeta = new URL('../data/', import.meta.url);

async function leerJson(nombre) {
  return JSON.parse(await readFile(new URL(nombre, carpeta), 'utf8'));
}

export async function obtenerMarcas() {
  return leerJson('marcas.json');
}

export async function obtenerPiezas({ marcaId = null, mes = null } = {}) {
  const piezas = await leerJson('piezas.json');
  return piezas.filter((p) =>
    (!marcaId || p.marcaId === marcaId) && (!mes || (p.fecha ?? '').startsWith(mes)));
}

export async function obtenerPieza(id) {
  const piezas = await leerJson('piezas.json');
  return piezas.find((p) => p.id === id) ?? null;
}
