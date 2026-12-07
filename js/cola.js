// Envío de la cola de solicitudes. Lo usan la página (import) y el service worker (importScripts, evento sync).
// Cada solicitud lleva un id creado en el cliente: si llega dos veces, el servidor la ignora (C8 sin duplicados).
(function (raiz) {
  const TAG_SYNC = 'enviar-solicitudes';
  let enCurso = null;

  function abrir() {
    const { NOMBRE, VERSION, crearEsquema } = raiz.AelyrDB;
    return new Promise((resolver, rechazar) => {
      const peticion = indexedDB.open(NOMBRE, VERSION);
      peticion.onupgradeneeded = () => crearEsquema(peticion.result);
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
  }

  function operar(modo, accion) {
    return abrir().then((db) => new Promise((resolver, rechazar) => {
      const tx = db.transaction('cola', modo);
      const peticion = accion(tx.objectStore('cola'));
      tx.oncomplete = () => { db.close(); resolver(peticion && peticion.result); };
      tx.onerror = () => { db.close(); rechazar(tx.error); };
    }));
  }

  const pendientes = () => operar('readonly', (s) => s.getAll());
  const agregar = (solicitud) => operar('readwrite', (s) => s.put(solicitud));
  const quitar = (id) => operar('readwrite', (s) => s.delete(id));

  /**
   * Envía todo lo pendiente a `url` (…/api/solicitudes). Devuelve { enviadas, pendientes, rechazadas }.
   * - 200/201: confirmada (201 nueva, 200 ya existía): se quita de la cola.
   * - 400/422: datos inválidos: se quita y se reporta como rechazada.
   * - Error de red, 404/405 (sin servidor) o 5xx: se queda para el siguiente intento.
   * Si ya hay un envío en curso, se reutiliza para no mandar la misma solicitud en paralelo.
   */
  function enviarPendientes(url) {
    if (enCurso) return enCurso;
    enCurso = (async () => {
      const resultado = { enviadas: [], pendientes: [], rechazadas: [] };
      for (const solicitud of await pendientes()) {
        let estado = 0;
        try {
          const respuesta = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(solicitud),
          });
          estado = respuesta.status;
        } catch {
          estado = 0;
        }
        if (estado === 200 || estado === 201) {
          await quitar(solicitud.id);
          resultado.enviadas.push(solicitud);
        } else if (estado === 400 || estado === 422) {
          await quitar(solicitud.id);
          resultado.rechazadas.push(solicitud);
        } else {
          resultado.pendientes.push(solicitud);
        }
      }
      return resultado;
    })().finally(() => { enCurso = null; });
    return enCurso;
  }

  raiz.AelyrCola = { TAG_SYNC, pendientes, agregar, quitar, enviarPendientes };
})(typeof self !== 'undefined' ? self : globalThis);
