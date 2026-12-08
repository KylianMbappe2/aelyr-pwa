# Aelyr PWA

Aelyr como Aplicación Web Progresiva: el equipo de una agencia revisa el **calendario de contenido** y su bandeja de **pendientes**, abre la **ficha de cada pieza** (con SSR), la aprueba o pide cambios aunque no tenga conexión, y elige la **marca** con la que trabaja.

Proyecto integrador de la asignatura Aplicaciones Web Progresivas (UTSJR), construido por fases 0–13 con al menos un commit por fase.

## Herramientas

- Node 22.22, npm 10.9, Git 2.50.
- Express 5 (servidor, API y SSR), `web-push` (notificaciones), JavaScript en módulos ES sin frameworks ni bundler.
- Solo desarrollo: `sharp` (íconos), `fake-indexeddb` (pruebas), `node:test`.

## Uso

```sh
npm install
npm start          # http://localhost:4360
npm test
npm run pages:local  # simula GitHub Pages en http://localhost:4361/aelyr-pwa/
npm run vapid        # crea .env con claves VAPID (no se sube a Git)
npm run push:demo    # push de prueba con una pieza por aprobar
```

## Documentos

- Tabla de correspondencia C1–C12: [docs/correspondencia.md](docs/correspondencia.md)
- Reporte de pruebas: [docs/pruebas.md](docs/pruebas.md)
- Publicación: [docs/publicacion.md](docs/publicacion.md)

## Estructura

```
server/   index.js (Express), datos.js, solicitudes.js, push.js, ficha.js (SSR)
public/   index.html, offline.html, manifest.json, sw.js, css/, icons/, data/
public/js app.js, router.js, vistas.js, vista-pendientes.js, componentes.js, plantilla-ficha.js (compartida con el SSR),
          ficha.js + ficha-acciones.js (hidratación), db.js, prefs.js, cola.js,
          solicitudes.js, notificaciones.js, dispositivo.js, material.js, actualizacion.js
tests/    node:test
```
