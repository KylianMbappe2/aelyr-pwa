import 'fake-indexeddb/auto';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { crearSolicitud, encolarSolicitud, pendientes, enviarPendientes } from '../public/js/solicitudes.js';

globalThis.addEventListener ??= () => {};
globalThis.dispatchEvent ??= () => {};
globalThis.CustomEvent ??= class extends Event { constructor(tipo, o) { super(tipo); this.detail = o?.detail; } };

let recibidas;
beforeEach(async () => {
  recibidas = [];
  for (const s of await pendientes()) await globalThis.AelyrCola.quitar(s.id);
});

function servidorFalso(estado) {
  globalThis.fetch = async (_url, opciones) => {
    if (estado === 'sin-red') throw new TypeError('Failed to fetch');
    recibidas.push(JSON.parse(opciones.body));
    return new Response('{}', { status: estado });
  };
}

test('crearSolicitud genera un id de cliente y exige texto para cambios', () => {
  const s = crearSolicitud({ piezaId: 'p', tipo: 'aprobar' });
  assert.match(s.id, /^[0-9a-f-]{36}$/);
  assert.throws(() => crearSolicitud({ piezaId: 'p', tipo: 'cambios', texto: '  ' }));
  assert.equal(crearSolicitud({ piezaId: 'p', tipo: 'cambios', texto: 'x'.repeat(900) }).texto.length, 500);
});

test('sin red la solicitud queda en la cola y se envía al volver', async () => {
  servidorFalso('sin-red');
  const s = crearSolicitud({ piezaId: 'p', tipo: 'aprobar' });
  await encolarSolicitud(s, { navigator: { onLine: false } });
  assert.equal((await pendientes()).length, 1);

  servidorFalso(201);
  const resultado = await enviarPendientes();
  assert.equal(resultado.enviadas.length, 1);
  assert.equal((await pendientes()).length, 0);
});

test('sin SyncManager (Safari) se usa el respaldo online', async () => {
  servidorFalso(201);
  const registro = { sync: { register: async () => assert.fail('no debe usarse sync') } };
  const entorno = { navigator: { onLine: true, serviceWorker: { ready: Promise.resolve(registro) } } };
  const mecanismo = await encolarSolicitud(crearSolicitud({ piezaId: 'p', tipo: 'aprobar' }), entorno);
  assert.equal(mecanismo, 'online');
});

test('con SyncManager se registra el sync', async () => {
  servidorFalso('sin-red');
  let etiqueta = null;
  const registro = { sync: { register: async (t) => { etiqueta = t; } } };
  const entorno = { SyncManager: class {}, navigator: { onLine: false, serviceWorker: { ready: Promise.resolve(registro) } } };
  assert.equal(await encolarSolicitud(crearSolicitud({ piezaId: 'p', tipo: 'aprobar' }), entorno), 'sync');
  assert.equal(etiqueta, 'enviar-solicitudes');
});

test('dos envíos simultáneos no mandan la misma solicitud dos veces', async () => {
  servidorFalso('sin-red');
  await encolarSolicitud(crearSolicitud({ piezaId: 'p', tipo: 'aprobar' }), { navigator: { onLine: false } });
  servidorFalso(201);
  await Promise.all([enviarPendientes(), enviarPendientes()]);
  assert.equal(recibidas.length, 1);
});

test('sin servidor (404/405 en GitHub Pages) la solicitud se conserva; 400 la descarta', async () => {
  servidorFalso('sin-red');
  await encolarSolicitud(crearSolicitud({ piezaId: 'p', tipo: 'aprobar' }), { navigator: { onLine: false } });
  servidorFalso(405);
  assert.equal((await enviarPendientes()).pendientes.length, 1);
  servidorFalso(400);
  assert.equal((await enviarPendientes()).rechazadas.length, 1);
  assert.equal((await pendientes()).length, 0);
});
