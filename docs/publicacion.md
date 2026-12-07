# Publicación — Aelyr PWA (Fase 13)

## Dos partes

| Parte | Dónde | Qué funciona |
|---|---|---|
| App estática (`public/`) | GitHub Pages: `https://<usuario>.github.io/aelyr-pwa/` | Shell, Splash, Home con instalación, Calendario, Marcas, ficha CSR, offline, IndexedDB/localStorage, cámara y compartir, aviso de versión. Los datos salen de `data/*.json`. |
| Servidor Node (`server/`) | `npm start` (local, puerto 4360). Pendiente elegir hosting. | API, ficha SSR `/pieza/:id`, recepción de solicitudes (Background Sync) e historial, push. |

En Pages las solicitudes se guardan en la cola del dispositivo y se envían cuando la app se abre desde el servidor; los avisos push piden el servidor.

## GitHub Pages

Repositorio: https://github.com/KylianMbappe2/aelyr-pwa · App: https://kylianmbappe2.github.io/aelyr-pwa/

1. Pages publica la rama `gh-pages` (Settings → Pages → Deploy from a branch → `gh-pages` / root).
2. `npm run pages:publicar` corre las pruebas, copia los datos (`npm run datos`) y sube el contenido de `public/` a `gh-pages` con `git subtree split`.
3. El workflow `.github/workflows/pruebas.yml` corre `npm test` en cada push a `main`.
4. Todas las rutas de la app son relativas (`./`), por eso funciona en la subruta `/aelyr-pwa/` (comprobado con `npm run pages:local`).

## Servidor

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
