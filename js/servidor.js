// URLs del servidor para los módulos de la página.
import './config.js';

const raizApp = new URL('../', import.meta.url).href;

export const urlApi = (ruta) => new URL(ruta, globalThis.AelyrConfig.baseApi(raizApp)).href;
export const urlDatos = (archivo) => new URL(`data/${archivo}`, raizApp).href;
export const urlFichaSSR = (piezaId) => globalThis.AelyrConfig.urlFichaSSR(raizApp, piezaId);
