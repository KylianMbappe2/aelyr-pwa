// Servidor de Aelyr PWA: sirve la app estática (public/), la API JSON y la ficha SSR.
import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/salud', (_req, res) => res.json({ ok: true }));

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
