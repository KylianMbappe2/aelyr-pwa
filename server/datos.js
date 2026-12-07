// Lectura de marcas y piezas (data/*.json es la fuente de verdad de la demo).
// El estado de cada pieza refleja la última solicitud recibida.
import { readFile } from 'node:fs/promises';
import { aplicarEstados } from './solicitudes.js';

const carpeta = new URL('../data/', import.meta.url);

async function leerJson(nombre) {
  return JSON.parse(await readFile(new URL(nombre, carpeta), 'utf8'));
}

export function crearDatos(almacen) {
  async function todasLasPiezas() {
    return aplicarEstados(await leerJson('piezas.json'), await almacen.leerTodas());
  }
  return {
    obtenerMarcas: () => leerJson('marcas.json'),
    async obtenerPiezas({ marcaId = null, mes = null } = {}) {
      return (await todasLasPiezas()).filter((p) =>
        (!marcaId || p.marcaId === marcaId) && (!mes || (p.fecha ?? '').startsWith(mes)));
    },
    async obtenerPieza(id) {
      return (await todasLasPiezas()).find((p) => p.id === id) ?? null;
    },
  };
}
