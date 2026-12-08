import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server/index.js';
import { base64UrlABytes } from '../public/js/notificaciones.js';

const env = { VAPID_PUBLIC_KEY: 'BPubLica', VAPID_PRIVATE_KEY: 'privada', PUSH_ADMIN_TOKEN: 'token-de-prueba' };

async function levantar(opciones) {
  const carpeta = await mkdtemp(path.join(tmpdir(), 'aelyr-push-'));
  const servidor = createApp({
    archivoSolicitudes: path.join(carpeta, 's.json'), archivoSuscripciones: path.join(carpeta, 'p.json'), ...opciones,
  }).listen(0);
  await new Promise((r) => servidor.once('listening', r));
  return { base: `http://127.0.0.1:${servidor.address().port}`, cerrar: () => new Promise((r) => servidor.close(r)) };
}

const post = (url, cuerpo, encabezados = {}) => fetch(url, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...encabezados }, body: JSON.stringify(cuerpo),
});

test('sin claves VAPID el push responde 503', async () => {
  const { base, cerrar } = await levantar({ env: {} });
  try { assert.equal((await fetch(`${base}/api/push/clave`)).status, 503); } finally { await cerrar(); }
});

test('suscribir, enviar con token y limpiar suscripciones vencidas', async () => {
  const enviados = [];
  const enviarPush = async (sub, cuerpo) => {
    if (sub.endpoint.includes('vencida')) throw Object.assign(new Error('gone'), { statusCode: 410 });
    enviados.push(JSON.parse(cuerpo));
  };
  const { base, cerrar } = await levantar({ env, enviarPush });
  try {
    assert.deepEqual(await (await fetch(`${base}/api/push/clave`)).json(), { clave: 'BPubLica' });
    const keys = { p256dh: 'x', auth: 'y' };
    assert.equal((await post(`${base}/api/push/suscribir`, { endpoint: 'https://push.example/1', keys })).status, 201);
    await post(`${base}/api/push/suscribir`, { endpoint: 'https://push.example/1', keys }); // repetida
    await post(`${base}/api/push/suscribir`, { endpoint: 'https://push.example/vencida', keys });
    assert.equal((await post(`${base}/api/push/suscribir`, { endpoint: 'http://inseguro', keys })).status, 400);

    assert.equal((await post(`${base}/api/push/enviar`, {})).status, 401);
    const r = await (await post(`${base}/api/push/enviar`, { piezaId: 'luna-ponche-navideno' }, { Authorization: 'Bearer token-de-prueba' })).json();
    assert.equal(r.enviadas, 1);
    assert.equal(r.vencidas, 1);
    assert.equal(enviados[0].titulo, 'Aelyr · Pieza por aprobar');
    assert.match(enviados[0].cuerpo, /Café Luna: «Ponche navideño de la casa»/);
    assert.equal(enviados[0].url, './#/pieza/luna-ponche-navideno');

    const r2 = await (await post(`${base}/api/push/enviar`, {}, { Authorization: 'Bearer token-de-prueba' })).json();
    assert.equal(r2.total, 1, 'la suscripción vencida se borró');
  } finally {
    await cerrar();
  }
});

test('base64UrlABytes convierte la clave VAPID', () => {
  assert.deepEqual([...base64UrlABytes('AQID_-8')], [1, 2, 3, 255, 239]);
});

test('al recibir una solicitud nueva se avisa al equipo, sin repetir en reintentos ni avisar a quien la envió', async () => {
  const enviados = [];
  const enviarPush = async (sub, cuerpo) => { enviados.push({ a: sub.endpoint, ...JSON.parse(cuerpo) }); };
  const { base, cerrar } = await levantar({ env, enviarPush });
  try {
    const keys = { p256dh: 'x', auth: 'y' };
    await post(`${base}/api/push/suscribir`, { endpoint: 'https://push.example/autor', keys });
    await post(`${base}/api/push/suscribir`, { endpoint: 'https://push.example/equipo', keys });
    const solicitud = {
      id: crypto.randomUUID(), piezaId: 'forja-anualidad', tipo: 'cambios', texto: 'Falta el precio.',
      autor: 'Ana', fecha: new Date().toISOString(), endpoint: 'https://push.example/autor',
    };
    assert.equal((await post(`${base}/api/solicitudes`, solicitud)).status, 201);
    assert.equal((await post(`${base}/api/solicitudes`, solicitud)).status, 200);
    assert.equal(enviados.length, 1);
    assert.equal(enviados[0].a, 'https://push.example/equipo');
    assert.equal(enviados[0].titulo, 'Aelyr · Cambios pedidos');
    assert.equal(enviados[0].cuerpo, 'Ana pidió cambios en «Anualidad con 2 meses de regalo» de Forja Gym: Falta el precio.');
    const guardada = await (await fetch(`${base}/api/piezas/forja-anualidad/solicitudes`)).json();
    assert.equal(guardada[0].endpoint, undefined, 'el endpoint no se guarda con la solicitud');
  } finally {
    await cerrar();
  }
});
