// Esquema de IndexedDB compartido por la página (módulo) y el service worker (importScripts).
// Sin import/export para que funcione en los dos contextos.
(function (raiz) {
  function crearEsquema(db) {
    if (!db.objectStoreNames.contains('marcas')) db.createObjectStore('marcas', { keyPath: 'id' });
    if (!db.objectStoreNames.contains('piezas')) {
      db.createObjectStore('piezas', { keyPath: 'id' }).createIndex('marcaId', 'marcaId');
    }
    if (!db.objectStoreNames.contains('cola')) db.createObjectStore('cola', { keyPath: 'id' });
    if (!db.objectStoreNames.contains('materiales')) {
      db.createObjectStore('materiales', { keyPath: 'id' }).createIndex('piezaId', 'piezaId');
    }
  }
  raiz.AelyrDB = { NOMBRE: 'aelyr', VERSION: 1, crearEsquema };
})(typeof self !== 'undefined' ? self : globalThis);
