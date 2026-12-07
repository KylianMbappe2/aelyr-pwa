import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server/index.js';

export async function levantar() {
  const carpeta = await mkdtemp(path.join(tmpdir(), 'aelyr-pwa-'));
  const servidor = createApp({ archivoSolicitudes: path.join(carpeta, 'solicitudes.json') }).listen(0);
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

test('API de marcas y piezas, con filtro por marca y mes', async () => {
  const { base, cerrar } = await levantar();
  try {
    const marcas = await (await fetch(`${base}/api/marcas`)).json();
    assert.ok(marcas.length >= 3);
    const piezas = await (await fetch(`${base}/api/piezas?marca=cafe-luna&mes=2026-12`)).json();
    assert.ok(piezas.length > 0);
    assert.ok(piezas.every((p) => p.marcaId === 'cafe-luna' && p.fecha.startsWith('2026-12')));
    assert.equal((await fetch(`${base}/api/piezas/no-existe`)).status, 404);
  } finally {
    await cerrar();
  }
});

test('la ficha SSR llega renderizada desde el servidor', async () => {
  const { base, cerrar } = await levantar();
  try {
    const respuesta = await fetch(`${base}/pieza/luna-ponche-navideno`);
    assert.equal(respuesta.status, 200);
    const html = await respuesta.text();
    assert.match(html, /<article id="ficha" class="ficha" data-pieza-id="luna-ponche-navideno">/);
    assert.match(html, /Ponche navideño de la casa/);
    assert.match(html, /href="\.\.\/css\/app\.css"/);
    assert.match(html, /src="\.\.\/js\/ficha\.js"/);
    assert.equal((await fetch(`${base}/pieza/no-existe`)).status, 404);
  } finally {
    await cerrar();
  }
});

test('una solicitud repetida (sync + online) se guarda una sola vez y cambia el estado de la pieza', async () => {
  const { base, cerrar } = await levantar();
  try {
    const solicitud = {
      id: crypto.randomUUID(), piezaId: 'luna-ponche-navideno', tipo: 'aprobar', texto: '', autor: 'Jonathan', fecha: new Date().toISOString(),
    };
    const enviar = () => fetch(`${base}/api/solicitudes`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(solicitud),
    });
    const [a, b] = await Promise.all([enviar(), enviar()]);
    assert.deepEqual([a.status, b.status].sort(), [200, 201]);
    assert.equal((await enviar()).status, 200);
    const lista = await (await fetch(`${base}/api/piezas/luna-ponche-navideno/solicitudes`)).json();
    assert.equal(lista.length, 1);
    const pieza = await (await fetch(`${base}/api/piezas/luna-ponche-navideno`)).json();
    assert.equal(pieza.estado, 'aprobada');
  } finally {
    await cerrar();
  }
});

test('el servidor rechaza solicitudes inválidas', async () => {
  const { base, cerrar } = await levantar();
  try {
    const enviar = (cuerpo) => fetch(`${base}/api/solicitudes`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo),
    });
    const fecha = new Date().toISOString();
    assert.equal((await enviar({ id: 'x', piezaId: 'luna-ponche-navideno', tipo: 'aprobar', fecha })).status, 400);
    assert.equal((await enviar({ id: crypto.randomUUID(), piezaId: 'no-existe', tipo: 'aprobar', fecha })).status, 400);
    assert.equal((await enviar({ id: crypto.randomUUID(), piezaId: 'luna-ponche-navideno', tipo: 'cambios', texto: ' ', fecha })).status, 400);
  } finally {
    await cerrar();
  }
});

test('CORS solo para el origen de GitHub Pages', async () => {
  const { base, cerrar } = await levantar();
  try {
    const permitido = await fetch(`${base}/api/piezas`, { headers: { Origin: 'https://kylianmbappe2.github.io' } });
    assert.equal(permitido.headers.get('access-control-allow-origin'), 'https://kylianmbappe2.github.io');
    const ajeno = await fetch(`${base}/api/piezas`, { headers: { Origin: 'https://otro.example' } });
    assert.equal(ajeno.headers.get('access-control-allow-origin'), null);
    const previa = await fetch(`${base}/api/solicitudes`, { method: 'OPTIONS', headers: { Origin: 'https://kylianmbappe2.github.io' } });
    assert.equal(previa.status, 204);
  } finally {
    await cerrar();
  }
});
