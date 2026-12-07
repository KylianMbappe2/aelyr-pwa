// Solicitudes de aprobación o cambios. Se guardan en data/solicitudes.json (fuera de Git).
// El id lo genera el cliente: un id repetido no se guarda dos veces (Background Sync sin duplicados).
import { readFile, writeFile, rename } from 'node:fs/promises';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validarSolicitud(cuerpo, piezasValidas) {
  const errores = [];
  if (!UUID.test(cuerpo?.id ?? '')) errores.push('id debe ser un UUID generado por el cliente');
  if (!piezasValidas.has(cuerpo?.piezaId)) errores.push('piezaId no existe');
  if (!['aprobar', 'cambios'].includes(cuerpo?.tipo)) errores.push('tipo debe ser aprobar o cambios');
  const texto = typeof cuerpo?.texto === 'string' ? cuerpo.texto.trim() : '';
  if (texto.length > 500) errores.push('texto admite 500 caracteres');
  if (cuerpo?.tipo === 'cambios' && !texto) errores.push('los cambios necesitan una descripción');
  if (Number.isNaN(Date.parse(cuerpo?.fecha ?? ''))) errores.push('fecha inválida');
  if (errores.length) return { errores };
  return {
    solicitud: {
      id: cuerpo.id.toLowerCase(),
      piezaId: cuerpo.piezaId,
      tipo: cuerpo.tipo,
      texto,
      autor: String(cuerpo.autor ?? '').trim().slice(0, 60) || 'Equipo',
      fecha: new Date(cuerpo.fecha).toISOString(),
      recibida: new Date().toISOString(),
    },
  };
}

export function crearAlmacenSolicitudes(archivo) {
  let cadena = Promise.resolve();
  const enSerie = (tarea) => (cadena = cadena.then(tarea, tarea));

  async function leerTodas() {
    try {
      return JSON.parse(await readFile(archivo, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  }

  return {
    leerTodas,
    async dePieza(piezaId) {
      return (await leerTodas()).filter((s) => s.piezaId === piezaId);
    },
    // Devuelve { creada: boolean, solicitud }.
    agregar(solicitud) {
      return enSerie(async () => {
        const todas = await leerTodas();
        const existente = todas.find((s) => s.id === solicitud.id);
        if (existente) return { creada: false, solicitud: existente };
        todas.push(solicitud);
        const temporal = `${archivo}.tmp`;
        await writeFile(temporal, JSON.stringify(todas, null, 2));
        await rename(temporal, archivo);
        return { creada: true, solicitud };
      });
    },
  };
}

// La última solicitud de cada pieza define su estado: aprobar → aprobada, cambios → cambios.
export function aplicarEstados(piezas, solicitudes) {
  const ultima = new Map();
  for (const s of [...solicitudes].sort((a, b) => a.fecha.localeCompare(b.fecha))) ultima.set(s.piezaId, s);
  return piezas.map((p) => {
    const s = ultima.get(p.id);
    if (!s || p.estado === 'publicada') return p;
    return { ...p, estado: s.tipo === 'aprobar' ? 'aprobada' : 'cambios' };
  });
}
