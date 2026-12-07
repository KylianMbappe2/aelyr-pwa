// Copia data/marcas.json y data/piezas.json a public/data/ para que GitHub Pages los sirva sin servidor.
import { copyFile, mkdir } from 'node:fs/promises';

const destino = new URL('../public/data/', import.meta.url);
await mkdir(destino, { recursive: true });
for (const nombre of ['marcas.json', 'piezas.json']) {
  await copyFile(new URL(`../data/${nombre}`, import.meta.url), new URL(nombre, destino));
}
console.log('Datos copiados a public/data/');
