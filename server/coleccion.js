// Colecciones clave → objeto para solicitudes y suscripciones push.
// - Con Upstash Redis (KV_REST_API_URL/TOKEN o UPSTASH_REDIS_REST_URL/TOKEN): un hash por colección.
//   HSETNX es atómico: aunque dos instancias reciban el mismo id a la vez, solo una lo guarda.
// - Sin Redis: archivo JSON (local en data/; en Vercel sin Redis, /tmp, que es temporal).
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import path from 'node:path';

export function configRedis(env = process.env) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

export function coleccionArchivo(archivo) {
  let cadena = Promise.resolve();
  const enSerie = (tarea) => (cadena = cadena.then(tarea, tarea));
  async function leer() {
    try {
      return JSON.parse(await readFile(archivo, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return {};
      throw error;
    }
  }
  async function escribir(mapa) {
    await mkdir(path.dirname(archivo), { recursive: true });
    await writeFile(`${archivo}.tmp`, JSON.stringify(mapa, null, 2));
    await rename(`${archivo}.tmp`, archivo);
  }
  return {
    tipo: 'archivo',
    async todos() { return Object.values(await leer()); },
    agregarSiNoExiste(clave, valor) {
      return enSerie(async () => {
        const mapa = await leer();
        if (clave in mapa) return { creado: false, valor: mapa[clave] };
        mapa[clave] = valor;
        await escribir(mapa);
        return { creado: true, valor };
      });
    },
    poner(clave, valor) { return enSerie(async () => escribir({ ...(await leer()), [clave]: valor })); },
    quitar(claves) {
      return enSerie(async () => {
        const mapa = await leer();
        for (const c of [].concat(claves)) delete mapa[c];
        await escribir(mapa);
      });
    },
  };
}

export function coleccionRedis(nombre, { url, token }, fetchFn = fetch) {
  const hash = `aelyr-pwa:${nombre}`;
  async function comando(args) {
    const respuesta = await fetchFn(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    if (!respuesta.ok) throw new Error(`Redis respondió ${respuesta.status}`);
    return (await respuesta.json()).result;
  }
  return {
    tipo: 'redis',
    async todos() { return ((await comando(['HVALS', hash])) ?? []).map((v) => JSON.parse(v)); },
    async agregarSiNoExiste(clave, valor) {
      const creado = (await comando(['HSETNX', hash, clave, JSON.stringify(valor)])) === 1;
      if (creado) return { creado, valor };
      return { creado, valor: JSON.parse(await comando(['HGET', hash, clave])) };
    },
    async poner(clave, valor) { await comando(['HSET', hash, clave, JSON.stringify(valor)]); },
    async quitar(claves) {
      const lista = [].concat(claves);
      if (lista.length) await comando(['HDEL', hash, ...lista]);
    },
  };
}

export function crearColeccion(nombre, { archivo, env = process.env, fetchFn } = {}) {
  const redis = configRedis(env);
  return redis ? coleccionRedis(nombre, redis, fetchFn) : coleccionArchivo(archivo);
}
