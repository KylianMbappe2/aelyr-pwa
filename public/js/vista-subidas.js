// Vistas «Subidas» y «Subir material» (como en la app móvil). El material se guarda primero en IndexedDB;
// en esta PWA se queda en el teléfono (la biblioteca de la marca vive en la app completa de Aelyr).
import { obtenerMarcas, obtenerPiezas } from './api.js';
import { borrar, leerTodos } from './db.js';
import { escaparHtml as e } from './formato.js';
import { hidratarMaterial } from './material.js';
import { prefs } from './prefs.js';

export const claveMarca = (marcaId) => `marca:${marcaId ?? 'todas'}`;

// Material visible para la marca activa: el subido a la marca y el de sus piezas.
export function materialDeMarca(materiales, piezas, marcaId) {
  const deLaMarca = new Set(piezas.filter((p) => !marcaId || p.marcaId === marcaId).map((p) => p.id));
  return materiales
    .filter((m) => (marcaId ? m.piezaId === claveMarca(marcaId) : m.piezaId.startsWith('marca:')) || deLaMarca.has(m.piezaId))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export async function vistaSubidas(contenedor, _params, sigueVigente) {
  const [marcas, piezas, materiales] = await Promise.all([obtenerMarcas(), obtenerPiezas(), leerTodos('materiales').catch(() => [])]);
  if (!sigueVigente()) return;
  const marcaId = prefs.marcaActiva;
  const marca = marcas.find((m) => m.id === marcaId);
  const titulos = Object.fromEntries(piezas.map((p) => [p.id, p.titulo]));
  let lista = materialDeMarca(materiales, piezas, marcaId);
  let aviso = '';
  const urls = [];

  function pintar() {
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    contenedor.innerHTML = `
      <h1>Subidas</h1>
      <p class="sub">${marca ? e(marca.nombre) : 'Todas las marcas'}</p>
      <div class="acciones dos">
        <a class="boton primario" href="#/subir">Subir material</a>
        <button class="boton cuadrado" type="button" data-accion="subir-ahora" ${lista.length ? '' : 'disabled'}>Subir ahora</button>
      </div>
      ${aviso ? `<p class="aviso" role="status" style="margin-top:16px">${e(aviso)}</p>` : ''}
      <div class="lista" style="margin-top:20px">
        ${lista.length ? lista.map((m) => {
          const url = URL.createObjectURL(m.blob);
          urls.push(url);
          const destino = m.piezaId.startsWith('marca:') ? 'Biblioteca de la marca' : `Pieza: ${titulos[m.piezaId] ?? m.piezaId}`;
          return `<div class="tarjeta subida">
            <img src="${url}" alt="" loading="lazy">
            <div>
              <h3 style="font-size:16px">${e(destino)}</h3>
              <p class="meta">${e(new Date(m.fecha).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }))} · ${e(m.origen)}</p>
              <p class="meta">Guardado en el teléfono · <button class="enlace" style="font-size:15px" data-quitar="${e(m.id)}">Quitar</button></p>
            </div>
          </div>`;
        }).join('') : `
        <div class="tarjeta">
          <h3>Sin subidas para esta marca</h3>
          <p class="meta" style="line-height:1.6">Lo que captures se guarda primero en el teléfono y se sube solo a la biblioteca, aunque no tengas conexión en ese momento.</p>
        </div>`}
      </div>`;
  }

  contenedor.onclick = async (evento) => {
    const quitar = evento.target.closest('[data-quitar]')?.dataset.quitar;
    if (quitar) {
      await borrar('materiales', quitar);
      lista = lista.filter((m) => m.id !== quitar);
      aviso = '';
    } else if (evento.target.closest('[data-accion="subir-ahora"]')) {
      aviso = 'En esta demo el material se queda en el teléfono; la biblioteca compartida está en la app completa de Aelyr.';
    } else {
      return;
    }
    if (sigueVigente()) pintar();
  };
  addEventListener('hashchange', () => urls.splice(0).forEach((u) => URL.revokeObjectURL(u)), { once: true });
  pintar();
}

export async function vistaSubir(contenedor, _params, sigueVigente) {
  const marcas = await obtenerMarcas();
  if (!sigueVigente()) return;
  const marca = marcas.find((m) => m.id === prefs.marcaActiva);
  contenedor.innerHTML = `
    <div class="arriba-ficha"><a class="volver" href="#/subidas">‹ Volver</a></div>
    <h1>Subir material</h1>
    <p class="sub">${marca ? e(marca.nombre) : 'Todas las marcas'} · a la biblioteca de la marca</p>
    <div id="subir" data-pieza-id="${e(claveMarca(prefs.marcaActiva))}">
      <div data-material></div>
    </div>
    <p class="sub" style="margin:18px 0">JPG, PNG o WebP. Máximo 8 MB.</p>
    <a class="boton cuadrado bloque" href="#/subidas">Ver subidas</a>`;
  hidratarMaterial(contenedor.querySelector('#subir'), { mostrarFotos: false });
}
