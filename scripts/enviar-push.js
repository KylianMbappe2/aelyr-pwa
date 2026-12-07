// Envía un push de prueba con la primera pieza por aprobar (o la indicada: npm run push:demo -- <piezaId>).
// Usa el servidor en marcha: POST /api/push/enviar con el token de .env.
import '../server/entorno.js';

const base = process.env.AELYR_URL || `http://localhost:${process.env.PORT || 4360}`;
const respuesta = await fetch(`${base}/api/push/enviar`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.PUSH_ADMIN_TOKEN ?? ''}` },
  body: JSON.stringify({ piezaId: process.argv[2] ?? null }),
});
console.log(respuesta.status, await respuesta.text());
