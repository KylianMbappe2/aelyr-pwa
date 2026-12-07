# Aelyr PWA

Aelyr como Aplicación Web Progresiva: el equipo de una agencia revisa el **calendario de contenido**, abre la **ficha de cada pieza** (con SSR), la aprueba o pide cambios aunque no tenga conexión, y elige la **marca** con la que trabaja.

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
```
