import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clasificarErrorCamara, MENSAJES_CAMARA, compartir } from '../public/js/dispositivo.js';

test('permiso de cámara negado o sin cámara: mensaje claro con alternativa de archivo', () => {
  assert.equal(clasificarErrorCamara({ name: 'NotAllowedError' }), 'denegado');
  assert.equal(clasificarErrorCamara({ name: 'NotFoundError' }), 'sin-camara');
  assert.equal(clasificarErrorCamara({ name: 'NotReadableError' }), 'ocupada');
  assert.equal(clasificarErrorCamara({ name: 'NoSoportado' }), 'no-soportado');
  assert.equal(clasificarErrorCamara(new Error('x')), 'otro');
  for (const texto of Object.values(MENSAJES_CAMARA)) assert.match(texto, /galería/);
});

test('compartir usa Web Share y, sin ella, copia el enlace', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const usar = (nav) => Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true });
  try {
    usar({ share: async () => {} });
    assert.equal(await compartir({ titulo: 't', texto: 'x', url: 'https://a' }), 'compartido');
    usar({ share: async () => { throw Object.assign(new Error(), { name: 'AbortError' }); } });
    assert.equal(await compartir({ titulo: 't', texto: 'x', url: 'https://a' }), 'cancelado');
    let copiado = null;
    usar({ clipboard: { writeText: async (t) => { copiado = t; } } });
    assert.equal(await compartir({ titulo: 't', texto: 'x', url: 'https://a' }), 'copiado');
    assert.equal(copiado, 'https://a');
  } finally {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
  }
});
