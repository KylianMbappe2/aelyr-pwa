// Notificaciones push con VAPID. Suscripciones en data/suscripciones.json (fuera de Git).
import * as webpush from 'web-push';
import { readFile, writeFile, rename } from 'node:fs/promises';

export function pushConfigurado(env = process.env) {
  return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
}

export function crearPush({ archivo, env = process.env, enviar = webpush.sendNotification }) {
  let cadena = Promise.resolve();
  const enSerie = (tarea) => (cadena = cadena.then(tarea, tarea));
  const detalles = () => ({
    subject: env.VAPID_SUBJECT || 'mailto:aelyr@example.com',
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
  });

  async function leer() {
    try { return JSON.parse(await readFile(archivo, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  }
  async function escribir(lista) {
    await writeFile(`${archivo}.tmp`, JSON.stringify(lista, null, 2));
    await rename(`${archivo}.tmp`, archivo);
  }

  return {
    clavePublica: () => env.VAPID_PUBLIC_KEY ?? null,
    leer,
    suscribir(suscripcion) {
      return enSerie(async () => {
        const lista = (await leer()).filter((s) => s.endpoint !== suscripcion.endpoint);
        lista.push({ endpoint: suscripcion.endpoint, keys: suscripcion.keys });
        await escribir(lista);
        return lista.length;
      });
    },
    baja(endpoint) {
      return enSerie(async () => escribir((await leer()).filter((s) => s.endpoint !== endpoint)));
    },
    // Envía a todas las suscripciones; borra las que el servicio push ya no reconoce (404/410).
    async enviarATodos(mensaje) {
      const lista = await leer();
      const resultados = await Promise.allSettled(
        lista.map((s) => enviar(s, JSON.stringify(mensaje), { vapidDetails: detalles(), TTL: 60 * 60 })),
      );
      const vencidas = lista.filter((_, i) => [404, 410].includes(resultados[i].reason?.statusCode));
      if (vencidas.length) {
        await enSerie(async () => escribir((await leer()).filter((s) => !vencidas.some((v) => v.endpoint === s.endpoint))));
      }
      return { enviadas: resultados.filter((r) => r.status === 'fulfilled').length, vencidas: vencidas.length, total: lista.length };
    },
  };
}

// Texto del aviso con datos reales del proyecto: marca y título de la pieza por aprobar.
export function mensajeDePieza(pieza, marca) {
  return {
    titulo: 'Aelyr · Pieza por aprobar',
    cuerpo: `${marca?.nombre ?? 'Tu marca'}: «${pieza.titulo}» (${pieza.formato} en ${pieza.red}) espera tu aprobación.`,
    url: `./#/pieza/${encodeURIComponent(pieza.id)}`,
    etiqueta: `pieza-${pieza.id}`,
  };
}
