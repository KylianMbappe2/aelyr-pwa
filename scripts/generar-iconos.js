// Genera los íconos de la PWA a partir del logo de Aelyr (assets/logo-aelyr.svg).
// Fondo #000000, el mismo de la app y del Splash (C2).
import sharp from 'sharp';
import { readFile, mkdir } from 'node:fs/promises';

const fuente = await readFile(new URL('../assets/logo-aelyr.svg', import.meta.url), 'utf8');
// Recorta al cuadro negro del logo y quita las esquinas redondeadas: el sistema aplica su propia máscara.
const cuadrado = Buffer.from(
  fuente
    .replace('viewBox="0 0 1024 1024"', 'viewBox="100 100 824 824"')
    .replaceAll(' rx="185"', ''),
);
const destino = new URL('../public/icons/', import.meta.url);
await mkdir(destino, { recursive: true });

async function icono(tamano, nombre) {
  await sharp(cuadrado, { density: 300 }).resize(tamano, tamano).png().toFile(new URL(nombre, destino).pathname);
}

// Maskable: el dibujo ocupa el 78 % centrado para quedar dentro de la zona segura.
async function maskable(tamano, nombre) {
  const interior = Math.round(tamano * 0.78);
  const dibujo = await sharp(cuadrado, { density: 300 }).resize(interior, interior).png().toBuffer();
  await sharp({ create: { width: tamano, height: tamano, channels: 4, background: '#000000' } })
    .composite([{ input: dibujo, gravity: 'center' }])
    .png()
    .toFile(new URL(nombre, destino).pathname);
}

await icono(192, 'icon-192.png');
await icono(512, 'icon-512.png');
await icono(180, 'apple-touch-icon.png');
await icono(32, 'favicon-32.png');
await maskable(512, 'maskable-512.png');
console.log('Íconos generados en public/icons/');
