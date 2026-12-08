// Lógica pura del calendario de contenido (sin DOM): filtra y agrupa piezas por día.
import { claveDia, partesFecha } from './formato.js';

const dos = (n) => String(n).padStart(2, '0');

export function claveMes(anio, mes) {
  return `${anio}-${dos(mes + 1)}`;
}

export function moverMes({ anio, mes }, delta) {
  const fecha = new Date(anio, mes + delta, 1);
  return { anio: fecha.getFullYear(), mes: fecha.getMonth() };
}

// Lunes a domingo de la semana que contiene la fecha "AAAA-MM-DD".
export function diasDeSemana(clave) {
  const p = partesFecha(clave);
  const fecha = new Date(p.anio, p.mes, p.dia);
  const desdeLunes = (fecha.getDay() + 6) % 7;
  fecha.setDate(fecha.getDate() - desdeLunes);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + i);
    return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  });
}

function ordenarPorFecha(a, b) {
  return (a.fecha ?? '').localeCompare(b.fecha ?? '') || a.titulo.localeCompare(b.titulo, 'es');
}

/**
 * Agrupa piezas por día. modo 'mes' usa el mes { anio, mes }; modo 'semana' usa los días de `dias`.
 * Las piezas sin fecha van al final en el grupo { clave: null } solo en la vista de mes.
 */
export function agruparPiezas(piezas, { modo = 'mes', anio, mes, dias = [], marcaId = null } = {}) {
  const deLaMarca = marcaId ? piezas.filter((p) => p.marcaId === marcaId) : piezas;
  const prefijo = claveMes(anio, mes);
  const visibles = deLaMarca.filter((p) => {
    if (!p.fecha) return modo === 'mes';
    return modo === 'mes' ? p.fecha.startsWith(prefijo) : dias.includes(claveDia(p.fecha));
  });
  const grupos = new Map();
  for (const pieza of [...visibles].sort(ordenarPorFecha)) {
    const clave = claveDia(pieza.fecha);
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(pieza);
  }
  const conFecha = [...grupos.entries()].filter(([c]) => c !== null);
  const sinFecha = grupos.get(null);
  return [...conFecha, ...(sinFecha ? [[null, sinFecha]] : [])].map(([clave, lista]) => ({ clave, piezas: lista }));
}

export function proximasPiezas(piezas, desdeClave, limite = 3, marcaId = null) {
  return piezas
    .filter((p) => p.fecha && claveDia(p.fecha) >= desdeClave && (!marcaId || p.marcaId === marcaId))
    .sort(ordenarPorFecha)
    .slice(0, limite);
}

// Bandeja de pendientes: primero las que esperan aprobación, luego las que tienen cambios pedidos;
// dentro de cada grupo, por fecha (las sin fecha al final).
export function bandejaPendientes(piezas, marcaId = null) {
  const orden = { por_aprobar: 0, cambios: 1 };
  return piezas
    .filter((p) => p.estado in orden && (!marcaId || p.marcaId === marcaId))
    .sort((a, b) => orden[a.estado] - orden[b.estado]
      || (a.fecha ?? '9999').localeCompare(b.fecha ?? '9999')
      || a.titulo.localeCompare(b.titulo, 'es'));
}

// Cartera: estado del mes por marca. Primero las que tienen cambios pedidos («Revisar»), luego las que esperan aprobación.
export function resumenCartera(marcas, piezas, { anio, mes }) {
  const prefijo = claveMes(anio, mes);
  const prioridad = { revisar: 0, por_aprobar: 1, al_dia: 2 };
  return marcas
    .map((marca) => {
      const propias = piezas.filter((p) => p.marcaId === marca.id);
      const delMes = propias.filter((p) => p.fecha?.startsWith(prefijo));
      const cambios = propias.filter((p) => p.estado === 'cambios').length;
      const porAprobar = propias.filter((p) => p.estado === 'por_aprobar').length;
      const estado = cambios ? 'revisar' : porAprobar ? 'por_aprobar' : 'al_dia';
      return { marca, total: delMes.length, cambios, porAprobar, estado };
    })
    .sort((a, b) => prioridad[a.estado] - prioridad[b.estado] || a.marca.nombre.localeCompare(b.marca.nombre, 'es'));
}

// Días naturales entre hoy y la fecha de publicación (negativo si ya pasó).
export function diasHasta(fechaIso, hoyClave) {
  const a = partesFecha(hoyClave);
  const b = partesFecha(fechaIso);
  if (!a || !b) return null;
  return Math.round((Date.UTC(b.anio, b.mes, b.dia) - Date.UTC(a.anio, a.mes, a.dia)) / 86400000);
}

export function textoVence(fechaIso, hoyClave) {
  const dias = diasHasta(fechaIso, hoyClave);
  if (dias === null) return 'Sin fecha';
  if (dias === 0) return 'Vence hoy';
  return dias > 0 ? `Vence en ${dias} d` : `Venció hace ${-dias} d`;
}
