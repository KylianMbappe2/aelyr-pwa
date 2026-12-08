// Material de la pieza: fotos tomadas con la cámara o elegidas de la galería, guardadas en IndexedDB.
import { borrar, guardar, leerPorIndice } from './db.js';
import { MENSAJES_CAMARA, abrirCamara, capturarFoto, clasificarErrorCamara } from './dispositivo.js';
import { escaparHtml as e } from './formato.js';

// opciones.mostrarFotos = false: solo guarda y confirma (pantalla «Subir material»).
export function hidratarMaterial(articulo, { mostrarFotos = true } = {}) {
  const piezaId = articulo.dataset.piezaId;
  const caja = articulo.querySelector('[data-material]');
  if (!caja || caja.dataset.hidratado) return;
  caja.dataset.hidratado = '1';
  caja.innerHTML = `
    <div data-fotos class="material"></div>
    <div data-camara class="camara" hidden>
      <video playsinline muted aria-label="Vista de la cámara"></video>
      <div class="acciones dos">
        <button class="boton" type="button" data-accion="cancelar-camara">Cancelar</button>
        <button class="boton primario" type="button" data-accion="capturar">Capturar</button>
      </div>
    </div>
    <p data-mensaje-camara hidden></p>
    <div class="acciones pila" data-botones-material>
      <button class="boton cuadrado bloque" type="button" data-accion="camara">Tomar foto</button>
      <label class="boton cuadrado bloque" style="margin:0;color:inherit">Elegir de la galería
        <input type="file" accept="image/jpeg,image/png,image/webp" data-archivo hidden>
      </label>
    </div>`;

  const fotos = caja.querySelector('[data-fotos]');
  const camara = caja.querySelector('[data-camara]');
  const video = camara.querySelector('video');
  const mensaje = caja.querySelector('[data-mensaje-camara]');
  const botones = caja.querySelector('[data-botones-material]');
  let detener = null;
  const urls = [];

  function decir(texto, tipo = 'alerta') {
    mensaje.hidden = !texto;
    mensaje.className = `aviso ${tipo}`;
    mensaje.textContent = texto;
  }

  async function pintarFotos() {
    if (!mostrarFotos) return;
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    const lista = (await leerPorIndice('materiales', 'piezaId', piezaId)).sort((a, b) => a.fecha.localeCompare(b.fecha));
    fotos.innerHTML = lista.length
      ? lista.map((m) => {
        const url = URL.createObjectURL(m.blob);
        urls.push(url);
        return `<figure style="margin:0"><img src="${url}" alt="Material de la pieza" loading="lazy">
          <figcaption class="sub" style="display:flex;justify-content:space-between;align-items:center;margin:6px 0 0;font-size:14px">
            ${e(new Date(m.fecha).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }))} · ${e(m.origen)}
            <button class="boton" type="button" style="min-height:36px" data-quitar="${e(m.id)}">Quitar</button>
          </figcaption></figure>`;
      }).join('')
      : '<p class="sub" style="margin:0">Esta pieza todavía no tiene material. Toma una foto del producto o del lugar para el equipo.</p>';
  }

  async function guardarFoto(blob, origen) {
    await guardar('materiales', { id: crypto.randomUUID(), piezaId, blob, tipo: blob.type, origen, fecha: new Date().toISOString() });
    await pintarFotos();
    if (!mostrarFotos) decir('Guardado en este teléfono. Lo verás en Subidas.', 'ok');
  }

  function cerrarCamara() {
    detener?.();
    detener = null;
    camara.hidden = true;
    botones.hidden = false;
  }

  caja.addEventListener('click', async (evento) => {
    const accion = evento.target.closest('[data-accion]')?.dataset.accion;
    const quitar = evento.target.closest('[data-quitar]')?.dataset.quitar;
    if (quitar) {
      await borrar('materiales', quitar);
      await pintarFotos();
    } else if (accion === 'camara') {
      decir('');
      try {
        camara.hidden = false;
        botones.hidden = true;
        detener = await abrirCamara(video);
      } catch (error) {
        cerrarCamara();
        // Alternativa si se niega el permiso o no hay cámara: elegir archivo.
        decir(MENSAJES_CAMARA[clasificarErrorCamara(error)]);
        caja.querySelector('[data-accion="camara"]').hidden = true;
      }
    } else if (accion === 'capturar') {
      try {
        const blob = await capturarFoto(video);
        cerrarCamara();
        await guardarFoto(blob, 'cámara');
        navigator.vibrate?.(30);
      } catch {
        cerrarCamara();
        decir(MENSAJES_CAMARA.otro);
      }
    } else if (accion === 'cancelar-camara') {
      cerrarCamara();
    }
  });

  caja.querySelector('[data-archivo]').addEventListener('change', async (evento) => {
    const archivo = evento.target.files?.[0];
    if (!archivo) return;
    if (!archivo.type.startsWith('image/')) return decir('Elige una imagen (JPG, PNG o WebP).');
    if (archivo.size > 8 * 1024 * 1024) return decir('La imagen pesa más de 8 MB. Elige una más ligera.');
    decir('');
    await guardarFoto(archivo, 'galería');
    evento.target.value = '';
  });

  // Al salir de la ficha se apaga la cámara.
  addEventListener('hashchange', cerrarCamara, { once: true });
  pintarFotos();
}
