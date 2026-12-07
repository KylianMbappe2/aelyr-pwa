import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coleccionRedis, configRedis } from '../server/coleccion.js';
import { crearAlmacenSolicitudes } from '../server/solicitudes.js';

// Redis falso que entiende los comandos REST de Upstash usados por la colección.
function redisFalso() {
  const hashes = new Map();
  return async (_url, { body }) => {
    const [cmd, clave, ...resto] = JSON.parse(body);
    const h = hashes.get(clave) ?? new Map();
    hashes.set(clave, h);
    let result;
    if (cmd === 'HSETNX') result = h.has(resto[0]) ? 0 : (h.set(resto[0], resto[1]), 1);
    else if (cmd === 'HSET') { h.set(resto[0], resto[1]); result = 1; }
    else if (cmd === 'HGET') result = h.get(resto[0]) ?? null;
    else if (cmd === 'HVALS') result = [...h.values()];
    else if (cmd === 'HDEL') result = resto.filter((c) => h.delete(c)).length;
    return new Response(JSON.stringify({ result }), { status: 200 });
  };
}

test('configRedis acepta variables de Vercel KV o de Upstash', () => {
  assert.equal(configRedis({}), null);
  assert.deepEqual(configRedis({ KV_REST_API_URL: 'u', KV_REST_API_TOKEN: 't' }), { url: 'u', token: 't' });
  assert.deepEqual(configRedis({ UPSTASH_REDIS_REST_URL: 'u', UPSTASH_REDIS_REST_TOKEN: 't' }), { url: 'u', token: 't' });
});

test('con Redis, la misma solicitud enviada dos veces se guarda una sola vez', async () => {
  const almacen = crearAlmacenSolicitudes(coleccionRedis('solicitudes', { url: 'x', token: 't' }, redisFalso()));
  const s = { id: 'a', piezaId: 'p', tipo: 'aprobar', fecha: '2026-12-07T00:00:00Z' };
  const [uno, dos] = await Promise.all([almacen.agregar(s), almacen.agregar({ ...s, texto: 'otra' })]);
  assert.deepEqual([uno.creada, dos.creada].sort(), [false, true]);
  assert.equal((await almacen.leerTodas()).length, 1);
});

test('con Redis, suscripciones se reemplazan por endpoint y se pueden quitar', async () => {
  const c = coleccionRedis('suscripciones', { url: 'x', token: 't' }, redisFalso());
  await c.poner('e1', { endpoint: 'e1' });
  await c.poner('e1', { endpoint: 'e1', v: 2 });
  await c.poner('e2', { endpoint: 'e2' });
  assert.equal((await c.todos()).length, 2);
  await c.quitar(['e1', 'e2']);
  await c.quitar([]);
  assert.equal((await c.todos()).length, 0);
});
