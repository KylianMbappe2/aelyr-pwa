// Función de Vercel: la misma app Express de `npm start`.
// Vercel sirve public/ como estático y manda /api/* y /pieza/* aquí (ver vercel.json).
import { createApp } from '../server/index.js';

export default createApp();
