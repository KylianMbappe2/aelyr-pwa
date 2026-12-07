import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/index.js';

export async function levantar() {
  const servidor = createApp().listen(0);
  await new Promise((r) => servidor.once('listening', r));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  return { base, cerrar: () => new Promise((r) => servidor.close(r)) };
}

test('GET / responde HTML y /api/salud responde ok', async () => {
  const { base, cerrar } = await levantar();
  try {
    const inicio = await fetch(`${base}/`);
    assert.equal(inicio.status, 200);
    assert.match(inicio.headers.get('content-type'), /text\/html/);
    const salud = await (await fetch(`${base}/api/salud`)).json();
    assert.deepEqual(salud, { ok: true });
  } finally {
    await cerrar();
  }
});

test('sw.js se sirve sin caché HTTP y offline.html existe', async () => {
  const { base, cerrar } = await levantar();
  try {
    const sw = await fetch(`${base}/sw.js`);
    assert.equal(sw.status, 200);
    assert.equal(sw.headers.get('cache-control'), 'no-cache');
    assert.equal((await fetch(`${base}/offline.html`)).status, 200);
  } finally {
    await cerrar();
  }
});
