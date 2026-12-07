// Simula GitHub Pages: sirve public/ (sin API ni SSR) bajo /aelyr-pwa/ para comprobar las rutas relativas.
import express from 'express';

const app = express();
const subruta = '/aelyr-pwa';
app.use(subruta, express.static(new URL('../public/', import.meta.url).pathname));
app.get('/', (_req, res) => res.redirect(`${subruta}/`));
const puerto = Number(process.env.PORT_PAGES) || 4361;
app.listen(puerto, () => console.log(`Simulación de Pages en http://localhost:${puerto}${subruta}/`));
