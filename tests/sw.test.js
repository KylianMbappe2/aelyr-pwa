import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const codigo = await readFile(new URL('../public/js/sw-utils.js', import.meta.url), 'utf8');
const contexto = { self: {} };
vm.runInNewContext(codigo, contexto);
const { estrategiaPara, cachesObsoletas, nombresCache } = contexto.self.AelyrSW;

test('estrategias de caché por tipo de recurso (C4)', () => {
  assert.equal(estrategiaPara({ ruta: 'css/app.css' }), 'cache-first');
  assert.equal(estrategiaPara({ ruta: 'js/vistas.js' }), 'cache-first');
  assert.equal(estrategiaPara({ ruta: '' }), 'cache-first');
  assert.equal(estrategiaPara({ ruta: 'api/piezas' }), 'network-first');
  assert.equal(estrategiaPara({ ruta: 'data/piezas.json' }), 'network-first');
  assert.equal(estrategiaPara({ ruta: 'pieza/luna-ponche-navideno', modo: 'navigate' }), 'pagina');
  assert.equal(estrategiaPara({ ruta: 'icons/icon-192.png' }), 'swr');
  assert.equal(estrategiaPara({ ruta: '', modo: 'navigate' }), 'navegacion');
});

test('no se interceptan escrituras, push, solicitudes ni otros orígenes', () => {
  assert.equal(estrategiaPara({ ruta: 'api/solicitudes', metodo: 'POST' }), 'red');
  assert.equal(estrategiaPara({ ruta: 'api/solicitudes' }), 'red');
  assert.equal(estrategiaPara({ ruta: 'api/push/clave' }), 'red');
  assert.equal(estrategiaPara({ ruta: 'x.js', mismoOrigen: false }), 'red');
});

test('al activar solo se borran las cachés de Aelyr de otras versiones', () => {
  const actuales = Object.values(nombresCache('v3'));
  const nombres = [...actuales, 'aelyr-shell-v2', 'aelyr-datos-v1', 'otra-app-v1'];
  assert.deepEqual([...cachesObsoletas(nombres, 'v3')], ['aelyr-shell-v2', 'aelyr-datos-v1']);
});

test('todos los archivos del shell precargado existen', async () => {
  const sw = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
  const lista = sw.match(/const SHELL = \[([\s\S]*?)\];/)[1].match(/'\.\/([^']*)'/g).map((s) => s.slice(3, -1));
  for (const archivo of lista.filter(Boolean)) {
    await readFile(new URL(`../public/${archivo}`, import.meta.url));
  }
  const modulos = (await import('node:fs')).readdirSync(new URL('../public/js/', import.meta.url));
  for (const m of modulos) assert.ok(lista.includes(`js/${m}`), `falta precargar js/${m}`);
});

test('la versión nueva espera al usuario: skipWaiting solo con el mensaje SKIP_WAITING', async () => {
  const sw = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
  const install = sw.slice(sw.indexOf("addEventListener('install'"), sw.indexOf("addEventListener('message'"));
  assert.doesNotMatch(install, /skipWaiting/);
  assert.match(sw, /SKIP_WAITING'\) self\.skipWaiting\(\)/);
  assert.match(sw, /const VERSION = 'v\d+'/);
});
