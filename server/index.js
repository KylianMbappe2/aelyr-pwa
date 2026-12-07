// Servidor de Aelyr PWA: sirve la app estática (public/), la API JSON y la ficha SSR.
import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { obtenerMarcas, obtenerPiezas, obtenerPieza } from './datos.js';
import { paginaFicha, paginaNoEncontrada } from './ficha.js';

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/salud', (_req, res) => res.json({ ok: true }));

  app.get('/api/marcas', async (_req, res) => res.json(await obtenerMarcas()));

  app.get('/api/piezas', async (req, res) => {
    const mes = /^\d{4}-\d{2}$/.test(req.query.mes ?? '') ? req.query.mes : null;
    res.json(await obtenerPiezas({ marcaId: req.query.marca || null, mes }));
  });

  app.get('/api/piezas/:id', async (req, res) => {
    const pieza = await obtenerPieza(req.params.id);
    if (!pieza) return res.status(404).json({ error: 'Pieza no encontrada' });
    res.json(pieza);
  });

  // Ficha SSR: el servidor entrega la pieza ya renderizada; el cliente la hidrata.
  app.get('/pieza/:id', async (req, res) => {
    const pieza = await obtenerPieza(req.params.id);
    if (!pieza) return res.status(404).type('html').send(paginaNoEncontrada());
    const marca = (await obtenerMarcas()).find((m) => m.id === pieza.marcaId);
    res.type('html').send(paginaFicha(pieza, marca));
  });

  // El service worker nunca se guarda en la caché HTTP: así el navegador detecta versiones nuevas.
  app.get('/sw.js', (_req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(raiz, 'public', 'sw.js'));
  });
  app.use(express.static(path.join(raiz, 'public')));
  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const puerto = Number(process.env.PORT) || 4360;
  createApp().listen(puerto, () => console.log(`Aelyr PWA en http://localhost:${puerto}`));
}
