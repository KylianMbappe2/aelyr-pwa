// Notificaciones push con VAPID. Suscripciones en data/suscripciones.json (fuera de Git).
import * as webpush from 'web-push';

export function pushConfigurado(env = process.env) {
  return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
}

export function crearPush({ coleccion, env = process.env, enviar = webpush.sendNotification }) {
  const detalles = () => ({
    subject: env.VAPID_SUBJECT || 'mailto:aelyr@example.com',
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
  });

  return {
    clavePublica: () => env.VAPID_PUBLIC_KEY ?? null,
    leer: () => coleccion.todos(),
    // La clave es el endpoint: suscribirse dos veces no duplica.
    suscribir: (s) => coleccion.poner(s.endpoint, { endpoint: s.endpoint, keys: s.keys }),
    baja: (endpoint) => coleccion.quitar(endpoint),
    // Envía a todas las suscripciones; borra las que el servicio push ya no reconoce (404/410).
    async enviarATodos(mensaje, { excluir = null } = {}) {
      const lista = (await coleccion.todos()).filter((s) => s.endpoint !== excluir);
      const resultados = await Promise.allSettled(
        lista.map((s) => enviar(s, JSON.stringify(mensaje), { vapidDetails: detalles(), TTL: 60 * 60 })),
      );
      const vencidas = lista.filter((_, i) => [404, 410].includes(resultados[i].reason?.statusCode));
      await coleccion.quitar(vencidas.map((v) => v.endpoint));
      return { enviadas: resultados.filter((r) => r.status === 'fulfilled').length, vencidas: vencidas.length, total: lista.length };
    },
  };
}

// Aviso al equipo cuando alguien aprueba o pide cambios en una pieza.
export function mensajeDeSolicitud(solicitud, pieza, marca) {
  const aprobada = solicitud.tipo === 'aprobar';
  const detalle = solicitud.texto ? `: ${solicitud.texto.length > 90 ? `${solicitud.texto.slice(0, 89)}…` : solicitud.texto}` : '.';
  return {
    titulo: aprobada ? 'Aelyr · Pieza aprobada' : 'Aelyr · Cambios pedidos',
    cuerpo: aprobada
      ? `${solicitud.autor} aprobó «${pieza.titulo}» de ${marca?.nombre ?? 'tu marca'}${detalle}`
      : `${solicitud.autor} pidió cambios en «${pieza.titulo}» de ${marca?.nombre ?? 'tu marca'}${detalle}`,
    url: `./#/pieza/${encodeURIComponent(pieza.id)}`,
    etiqueta: `pieza-${pieza.id}`,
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
