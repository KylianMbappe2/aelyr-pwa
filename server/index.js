// Servidor de Aelyr PWA: sirve la app estática (public/), la API JSON y la ficha SSR.
import './entorno.js';
import express from 'express';
import { timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { crearDatos } from './datos.js';
import { crearAlmacenSolicitudes, validarSolicitud } from './solicitudes.js';
import { paginaFicha, paginaNoEncontrada } from './ficha.js';
import { crearPush, mensajeDePieza, mensajeDeSolicitud, pushConfigurado } from './push.js';
import { crearColeccion } from './coleccion.js';

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
// En Vercel el disco es de solo lectura salvo /tmp.
const carpetaDatos = process.env.VERCEL ? '/tmp/aelyr-pwa' : path.join(raiz, 'data');
const ORIGENES_POR_DEFECTO = 'https://kylianmbappe2.github.io';

function tokenValido(recibido, esperado) {
  if (!esperado || !recibido) return false;
  const a = Buffer.from(recibido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createApp({
  archivoSolicitudes = path.join(carpetaDatos, 'solicitudes.json'),
  archivoSuscripciones = path.join(carpetaDatos, 'suscripciones.json'),
  env = process.env,
  enviarPush,
} = {}) {
  const app = express();
  const push = crearPush({
    coleccion: crearColeccion('suscripciones', { archivo: archivoSuscripciones, env }),
    env,
    ...(enviarPush ? { enviar: enviarPush } : {}),
  });
  const solicitudes = crearAlmacenSolicitudes(crearColeccion('solicitudes', { archivo: archivoSolicitudes, env }));
  const origenes = new Set((env.ORIGENES_PERMITIDOS || ORIGENES_POR_DEFECTO).split(',').map((o) => o.trim()).filter(Boolean));
  const datos = crearDatos(solicitudes);

  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // CORS solo para la API y solo para los orígenes permitidos (la app publicada en GitHub Pages).
  app.use('/api', (req, res, siguiente) => {
    const origen = req.get('origin');
    if (origen && origenes.has(origen)) {
      res.set({ 'Access-Control-Allow-Origin': origen, Vary: 'Origin', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' });
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    siguiente();
  });

  app.get('/api/salud', (_req, res) => res.json({ ok: true }));

  app.get('/api/marcas', async (_req, res) => res.json(await datos.obtenerMarcas()));

  app.get('/api/piezas', async (req, res) => {
    const mes = /^\d{4}-\d{2}$/.test(req.query.mes ?? '') ? req.query.mes : null;
    res.json(await datos.obtenerPiezas({ marcaId: req.query.marca || null, mes }));
  });

  app.get('/api/piezas/:id', async (req, res) => {
    const pieza = await datos.obtenerPieza(req.params.id);
    if (!pieza) return res.status(404).json({ error: 'Pieza no encontrada' });
    res.json(pieza);
  });

  app.get('/api/piezas/:id/solicitudes', async (req, res) => {
    const lista = await solicitudes.dePieza(req.params.id);
    res.set('Cache-Control', 'no-store').json(lista.sort((a, b) => b.fecha.localeCompare(a.fecha)));
  });

  // 201 si es nueva; 200 si el id ya se había recibido (reintento de Background Sync): nunca se duplica.
  app.post('/api/solicitudes', async (req, res) => {
    const piezas = await datos.obtenerPiezas();
    const { solicitud, errores } = validarSolicitud(req.body, new Set(piezas.map((p) => p.id)));
    if (errores) return res.status(400).json({ errores });
    const resultado = await solicitudes.agregar(solicitud);
    // Solo la primera vez que llega se avisa al equipo (un reintento de sync no repite el push).
    // Se espera el envío antes de responder: en Vercel la función se congela al responder.
    if (resultado.creada && pushConfigurado(env)) {
      try {
        const pieza = piezas.find((p) => p.id === solicitud.piezaId);
        const marca = (await datos.obtenerMarcas()).find((m) => m.id === pieza.marcaId);
        const excluir = typeof req.body.endpoint === 'string' ? req.body.endpoint : null;
        await push.enviarATodos(mensajeDeSolicitud(solicitud, pieza, marca), { excluir });
      } catch (error) {
        console.error('No se pudo enviar el push de la solicitud', error);
      }
    }
    res.status(resultado.creada ? 201 : 200).json({ ...resultado.solicitud, duplicada: !resultado.creada });
  });

  // ---- Notificaciones push ----
  app.get('/api/push/clave', (_req, res) => {
    if (!pushConfigurado(env)) return res.status(503).json({ error: 'Push sin configurar: ejecuta npm run vapid' });
    res.json({ clave: push.clavePublica() });
  });

  app.post('/api/push/suscribir', async (req, res) => {
    const s = req.body;
    if (typeof s?.endpoint !== 'string' || !s.endpoint.startsWith('https://') || !s.keys?.p256dh || !s.keys?.auth) {
      return res.status(400).json({ error: 'Suscripción inválida' });
    }
    await push.suscribir(s);
    res.status(201).json({ ok: true });
  });

  app.post('/api/push/baja', async (req, res) => {
    if (typeof req.body?.endpoint === 'string') await push.baja(req.body.endpoint);
    res.json({ ok: true });
  });

  // Protegido con PUSH_ADMIN_TOKEN (solo en .env del servidor).
  app.post('/api/push/enviar', async (req, res) => {
    const token = (req.get('authorization') ?? '').replace(/^Bearer /, '');
    if (!tokenValido(token, env.PUSH_ADMIN_TOKEN)) return res.status(401).json({ error: 'No autorizado' });
    if (!pushConfigurado(env)) return res.status(503).json({ error: 'Push sin configurar' });
    const piezas = await datos.obtenerPiezas();
    const pieza = req.body?.piezaId
      ? piezas.find((p) => p.id === req.body.piezaId)
      : piezas.find((p) => p.estado === 'por_aprobar');
    if (!pieza) return res.status(404).json({ error: 'No hay pieza para avisar' });
    const marca = (await datos.obtenerMarcas()).find((m) => m.id === pieza.marcaId);
    const mensaje = mensajeDePieza(pieza, marca);
    res.json({ mensaje, ...(await push.enviarATodos(mensaje)) });
  });

  // Ficha SSR: el servidor entrega la pieza ya renderizada; el cliente la hidrata.
  app.get('/pieza/:id', async (req, res) => {
    const pieza = await datos.obtenerPieza(req.params.id);
    if (!pieza) return res.status(404).type('html').send(paginaNoEncontrada());
    const marca = (await datos.obtenerMarcas()).find((m) => m.id === pieza.marcaId);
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
