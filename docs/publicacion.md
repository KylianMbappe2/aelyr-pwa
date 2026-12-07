# Publicación — Aelyr PWA (Fase 13)

## Dos partes

| Parte | Dónde | Qué funciona |
|---|---|---|
| App estática (`public/`) | GitHub Pages: `https://<usuario>.github.io/aelyr-pwa/` | Shell, Splash, Home con instalación, Calendario, Marcas, ficha CSR, offline, IndexedDB/localStorage, cámara y compartir, aviso de versión. Los datos salen de `data/*.json`. |
| Servidor Node (`server/`) | Vercel: `https://aelyr-pwa.vercel.app` (función `api/index.js`, la misma app Express). En local: `npm start`, puerto 4360. | API, ficha SSR `/pieza/:id`, recepción de solicitudes (Background Sync) e historial, push. En Vercel también se sirve la app completa. |

La app de Pages llama al servidor de Vercel (`public/js/config.js`, `SERVIDOR_PUBLICADO`). El servidor acepta CORS solo del origen de Pages (`ORIGENES_PERMITIDOS`, por defecto `https://kylianmbappe2.github.io`).

## GitHub Pages

Repositorio: https://github.com/KylianMbappe2/aelyr-pwa · App: https://kylianmbappe2.github.io/aelyr-pwa/

1. Pages publica la rama `gh-pages` (Settings → Pages → Deploy from a branch → `gh-pages` / root).
2. `npm run pages:publicar` corre las pruebas, copia los datos (`npm run datos`) y sube el contenido de `public/` a `gh-pages` con `git subtree split`.
3. El workflow `.github/workflows/pruebas.yml` corre `npm test` en cada push a `main`.
4. Todas las rutas de la app son relativas (`./`), por eso funciona en la subruta `/aelyr-pwa/` (comprobado con `npm run pages:local`).

## Servidor en Vercel

- `vercel.json`: sirve `public/` como estático y manda `/api/*` y `/pieza/*` a `api/index.js`.
- El proyecto de Vercel está conectado al repositorio: cada push a `main` despliega.
- **Almacenamiento:** Vercel no conserva archivos entre ejecuciones. Con Upstash Redis (Vercel → Storage → Upstash → Connect, que agrega `KV_REST_API_URL` y `KV_REST_API_TOKEN`) las solicitudes y suscripciones se guardan en hashes de Redis; `HSETNX` evita duplicados aunque dos instancias reciban la misma solicitud. Sin Redis se usa `/tmp`, que es temporal.
- **Variables:** `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `PUSH_ADMIN_TOKEN` (Settings → Environment Variables, con los valores del `.env` local) y, opcional, `ORIGENES_PERMITIDOS`.

## Servidor local

```sh
npm install
npm run vapid       # crea .env con claves VAPID y PUSH_ADMIN_TOKEN (no se sube)
npm start           # http://localhost:4360
npm run push:demo   # envía «Aelyr · Pieza por aprobar» a los dispositivos suscritos
```

Variables (ver `.env.example`): `PORT`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `PUSH_ADMIN_TOKEN`. En un hosting se configuran como variables de entorno, nunca en el repositorio.

`sw.js` se sirve con `Cache-Control: no-cache` para que el navegador detecte versiones nuevas.

## Publicar una versión nueva (C9)

1. Cambiar algo visible y subir `VERSION` en `public/sw.js` (por ejemplo `v6` → `v7`).
2. `git push` y `npm run pages:publicar`. Al abrir la app instalada aparece «Hay una versión nueva de Aelyr · Actualizar».
