import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reemplazarTodos, leerTodos, leer, guardar, borrar, leerPorIndice, cerrarDB } from '../public/js/db.js';

test('IndexedDB guarda y reemplaza piezas, y busca materiales por pieza', async () => {
  await reemplazarTodos('piezas', [{ id: 'a', marcaId: 'm1' }, { id: 'b', marcaId: 'm2' }]);
  assert.equal((await leerTodos('piezas')).length, 2);
  await reemplazarTodos('piezas', [{ id: 'c', marcaId: 'm1' }]);
  assert.deepEqual((await leerTodos('piezas')).map((p) => p.id), ['c']);
  assert.equal(await leer('piezas', 'a'), null);

  await guardar('materiales', { id: 'f1', piezaId: 'c', tipo: 'image/jpeg' });
  await guardar('materiales', { id: 'f2', piezaId: 'x', tipo: 'image/jpeg' });
  assert.deepEqual((await leerPorIndice('materiales', 'piezaId', 'c')).map((m) => m.id), ['f1']);
  await borrar('materiales', 'f1');
  assert.equal(await leer('materiales', 'f1'), null);
  await cerrarDB();
});

test('prefs usa localStorage y tolera que no exista', async () => {
  const memoria = new Map();
  globalThis.localStorage = {
    getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
    setItem: (k, v) => memoria.set(k, String(v)),
    removeItem: (k) => memoria.delete(k),
  };
  const { prefs } = await import('../public/js/prefs.js');
  assert.equal(prefs.marcaActiva, null);
  prefs.marcaActiva = 'cafe-luna';
  assert.equal(prefs.marcaActiva, 'cafe-luna');
  prefs.modoCalendario = 'otro';
  assert.equal(prefs.modoCalendario, 'mes');
  prefs.mesVisto = { anio: 2026, mes: 11 };
  assert.deepEqual(prefs.mesVisto, { anio: 2026, mes: 11 });
  prefs.marcaActiva = null;
  assert.equal(memoria.has('aelyr:marcaActiva'), false);

  globalThis.localStorage = { getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('bloqueado'); }, removeItem() {} };
  assert.equal(prefs.modoCalendario, 'mes');
  prefs.marcaActiva = 'x'; // no lanza
  delete globalThis.localStorage;
});
