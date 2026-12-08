import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

const leer = async (ruta) => JSON.parse(await readFile(new URL(`../public/${ruta}`, import.meta.url), 'utf8'));

test('el manifiesto es instalable y el Splash usa el fondo de la app', async () => {
  const m = await leer('manifest.json');
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, './');
  assert.equal(m.scope, './');
  for (const tamano of ['192x192', '512x512']) {
    const icono = m.icons.find((i) => i.sizes === tamano && i.purpose === 'any');
    assert.ok(icono, `falta ícono ${tamano}`);
    await stat(new URL(`../public/${icono.src}`, import.meta.url));
  }
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  const css = await readFile(new URL('../public/css/app.css', import.meta.url), 'utf8');
  const fondo = css.match(/--fondo:\s*(#[0-9a-f]{6})/i)[1].toLowerCase();
  assert.equal(m.background_color.toLowerCase(), fondo, 'background_color debe ser igual al fondo de la app');
});

test('index.html precarga todos los módulos que existen', async () => {
  const { readdir } = await import('node:fs/promises');
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const precargados = [...html.matchAll(/rel="modulepreload" href="\.\/js\/([^"]+)"/g)].map((m) => m[1]);
  const modulos = (await readdir(new URL('../public/js/', import.meta.url))).filter((f) => !['ficha.js', 'sw-utils.js'].includes(f));
  assert.deepEqual(precargados.sort(), modulos.sort());
});
