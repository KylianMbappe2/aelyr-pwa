// IndexedDB de Aelyr: copia local de marcas y piezas, cola de solicitudes y fotos de material.
export const NOMBRE_DB = 'aelyr';
export const VERSION_DB = 1;

function promesa(peticion) {
  return new Promise((resolver, rechazar) => {
    peticion.onsuccess = () => resolver(peticion.result);
    peticion.onerror = () => rechazar(peticion.error);
  });
}

function terminar(transaccion) {
  return new Promise((resolver, rechazar) => {
    transaccion.oncomplete = () => resolver();
    transaccion.onerror = () => rechazar(transaccion.error);
    transaccion.onabort = () => rechazar(transaccion.error);
  });
}

let conexion = null;

export function abrirDB() {
  if (conexion) return conexion;
  const peticion = indexedDB.open(NOMBRE_DB, VERSION_DB);
  peticion.onupgradeneeded = () => {
    const db = peticion.result;
    if (!db.objectStoreNames.contains('marcas')) db.createObjectStore('marcas', { keyPath: 'id' });
    if (!db.objectStoreNames.contains('piezas')) {
      db.createObjectStore('piezas', { keyPath: 'id' }).createIndex('marcaId', 'marcaId');
    }
    if (!db.objectStoreNames.contains('cola')) db.createObjectStore('cola', { keyPath: 'id' });
    if (!db.objectStoreNames.contains('materiales')) {
      db.createObjectStore('materiales', { keyPath: 'id' }).createIndex('piezaId', 'piezaId');
    }
  };
  conexion = promesa(peticion);
  conexion.catch(() => { conexion = null; });
  return conexion;
}

// Para pruebas: cierra y olvida la conexión.
export async function cerrarDB() {
  if (!conexion) return;
  (await conexion).close();
  conexion = null;
}

export async function reemplazarTodos(almacen, elementos) {
  const db = await abrirDB();
  const tx = db.transaction(almacen, 'readwrite');
  const store = tx.objectStore(almacen);
  store.clear();
  for (const elemento of elementos) store.put(elemento);
  await terminar(tx);
}

export async function leerTodos(almacen) {
  const db = await abrirDB();
  return promesa(db.transaction(almacen).objectStore(almacen).getAll());
}

export async function leer(almacen, clave) {
  const db = await abrirDB();
  return (await promesa(db.transaction(almacen).objectStore(almacen).get(clave))) ?? null;
}

export async function leerPorIndice(almacen, indice, valor) {
  const db = await abrirDB();
  return promesa(db.transaction(almacen).objectStore(almacen).index(indice).getAll(valor));
}

export async function guardar(almacen, elemento) {
  const db = await abrirDB();
  const tx = db.transaction(almacen, 'readwrite');
  tx.objectStore(almacen).put(elemento);
  await terminar(tx);
}

export async function borrar(almacen, clave) {
  const db = await abrirDB();
  const tx = db.transaction(almacen, 'readwrite');
  tx.objectStore(almacen).delete(clave);
  await terminar(tx);
}
