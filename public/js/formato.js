// Utilidades de texto y fechas compartidas por el cliente y el servidor (SSR). Sin DOM.
export const ESTADOS = {
  borrador: 'Borrador',
  por_aprobar: 'Por aprobar',
  cambios: 'Cambios pedidos',
  aprobada: 'Aprobada',
  publicada: 'Publicada',
};

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

export function escaparHtml(texto) {
  return String(texto ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Las fechas de las piezas son locales ("2026-12-09T18:00"), sin zona: se leen por partes
// para que el servidor y el teléfono muestren lo mismo.
export function partesFecha(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso ?? '');
  if (!m) return null;
  return { anio: +m[1], mes: +m[2] - 1, dia: +m[3], hora: m[4] ?? '00', minuto: m[5] ?? '00' };
}

export function formatoHora(iso) {
  const p = partesFecha(iso);
  return p ? `${p.hora}:${p.minuto}` : '—';
}

export function formatoFecha(iso) {
  const p = partesFecha(iso);
  if (!p) return 'Sin fecha';
  return `${p.dia} ${MESES_CORTOS[p.mes]} ${p.anio}, ${p.hora}:${p.minuto}`;
}

export function claveDia(iso) {
  return iso ? iso.slice(0, 10) : null;
}

export function nombreDia(clave, hoy = null) {
  const p = partesFecha(clave);
  const semana = DIAS[new Date(p.anio, p.mes, p.dia).getDay()];
  const texto = `${semana} ${p.dia} de ${MESES[p.mes]}`;
  return clave === hoy ? `${texto} · hoy` : texto;
}

export function claveHoy(fecha = new Date()) {
  const dos = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}
