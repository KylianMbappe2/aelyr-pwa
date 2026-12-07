// Acceso a datos. Con servidor (npm start) usa /api; en GitHub Pages usa los JSON estáticos de data/.
async function json(url) {
  const respuesta = await fetch(url, { headers: { Accept: 'application/json' } });
  const tipo = respuesta.headers.get('content-type') ?? '';
  if (!respuesta.ok || !tipo.includes('json')) throw new Error(`${url}: ${respuesta.status}`);
  return respuesta.json();
}

async function primeroQueResponda(urls) {
  let ultimo;
  for (const url of urls) {
    try { return await json(url); } catch (error) { ultimo = error; }
  }
  throw ultimo;
}

export function obtenerMarcas() {
  return primeroQueResponda(['./api/marcas', './data/marcas.json']);
}

export function obtenerPiezas() {
  return primeroQueResponda(['./api/piezas', './data/piezas.json']);
}

export async function obtenerPieza(id) {
  try {
    return await json(`./api/piezas/${encodeURIComponent(id)}`);
  } catch {
    const piezas = await json('./data/piezas.json');
    return piezas.find((p) => p.id === id) ?? null;
  }
}
