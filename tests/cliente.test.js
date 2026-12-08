import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRuta } from '../public/js/router.js';
import { agruparPiezas, diasDeSemana, moverMes, proximasPiezas } from '../public/js/calendario.js';
import { escaparHtml, formatoFecha, nombreDia } from '../public/js/formato.js';
import { plantillaFicha } from '../public/js/plantilla-ficha.js';

test('parseRuta reconoce las vistas de Aelyr', () => {
  assert.deepEqual(parseRuta(''), { vista: 'inicio', params: {} });
  assert.deepEqual(parseRuta('#/'), { vista: 'inicio', params: {} });
  assert.deepEqual(parseRuta('#/calendario'), { vista: 'calendario', params: {} });
  assert.deepEqual(parseRuta('#/marcas'), { vista: 'marcas', params: {} });
  assert.deepEqual(parseRuta('#/pieza/luna-ponche-navideno'), { vista: 'pieza', params: { id: 'luna-ponche-navideno' } });
  assert.equal(parseRuta('#/otra').vista, 'no-encontrada');
});

const piezas = [
  { id: 'a', marcaId: 'm1', titulo: 'A', fecha: '2026-12-09T18:00' },
  { id: 'b', marcaId: 'm1', titulo: 'B', fecha: '2026-12-09T10:00' },
  { id: 'c', marcaId: 'm2', titulo: 'C', fecha: '2026-12-15T10:00' },
  { id: 'd', marcaId: 'm1', titulo: 'D', fecha: '2027-01-02T10:00' },
  { id: 'e', marcaId: 'm1', titulo: 'E', fecha: null },
];

test('agruparPiezas por mes ordena por hora y deja «Sin fecha» al final', () => {
  const grupos = agruparPiezas(piezas, { modo: 'mes', anio: 2026, mes: 11 });
  assert.deepEqual(grupos.map((g) => g.clave), ['2026-12-09', '2026-12-15', null]);
  assert.deepEqual(grupos[0].piezas.map((p) => p.id), ['b', 'a']);
});

test('agruparPiezas filtra por marca y por semana', () => {
  const porMarca = agruparPiezas(piezas, { modo: 'mes', anio: 2026, mes: 11, marcaId: 'm2' });
  assert.deepEqual(porMarca.flatMap((g) => g.piezas.map((p) => p.id)), ['c']);
  const semana = agruparPiezas(piezas, { modo: 'semana', anio: 2026, mes: 11, dias: diasDeSemana('2026-12-10') });
  assert.deepEqual(semana.flatMap((g) => g.piezas.map((p) => p.id)), ['b', 'a']);
});

test('diasDeSemana va de lunes a domingo y moverMes cruza el año', () => {
  assert.deepEqual(diasDeSemana('2026-12-10'), ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
  assert.deepEqual(moverMes({ anio: 2026, mes: 11 }, 1), { anio: 2027, mes: 0 });
  assert.deepEqual(proximasPiezas(piezas, '2026-12-10').map((p) => p.id), ['c', 'd']);
});

test('formato de fechas y escape de HTML', () => {
  assert.equal(formatoFecha('2026-12-09T18:00'), '9 dic 2026, 18:00');
  assert.equal(formatoFecha(null), 'Sin fecha');
  assert.equal(nombreDia('2026-12-07', '2026-12-07'), 'Lunes 7 de diciembre · hoy');
  assert.equal(escaparHtml('<b>"x"</b>'), '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
});

test('plantillaFicha escapa el contenido y marca el artículo para hidratar', () => {
  const html = plantillaFicha({ id: 'p1', titulo: '<script>x</script>', formato: 'Post', red: 'Instagram', estado: 'por_aprobar', fecha: null, texto: 't', hashtags: [] }, { nombre: 'M' });
  assert.match(html, /<article id="ficha" class="ficha" data-pieza-id="p1">/);
  assert.doesNotMatch(html, /<script>x/);
});

test('bandejaPendientes: por aprobar primero, luego cambios; por fecha; filtra por marca', async () => {
  const { bandejaPendientes } = await import('../public/js/calendario.js');
  const lista = [
    { id: 'c1', marcaId: 'm1', titulo: 'C1', estado: 'cambios', fecha: '2026-12-01T10:00' },
    { id: 'p2', marcaId: 'm1', titulo: 'P2', estado: 'por_aprobar', fecha: null },
    { id: 'p1', marcaId: 'm2', titulo: 'P1', estado: 'por_aprobar', fecha: '2026-12-20T10:00' },
    { id: 'a1', marcaId: 'm1', titulo: 'A1', estado: 'aprobada', fecha: '2026-12-02T10:00' },
  ];
  assert.deepEqual(bandejaPendientes(lista).map((p) => p.id), ['p1', 'p2', 'c1']);
  assert.deepEqual(bandejaPendientes(lista, 'm1').map((p) => p.id), ['p2', 'c1']);
  assert.equal(parseRuta('#/pendientes').vista, 'pendientes');
});

test('resumenCartera: estado por marca y orden por atención', async () => {
  const { resumenCartera } = await import('../public/js/calendario.js');
  const marcas = [{ id: 'a', nombre: 'Alfa' }, { id: 'b', nombre: 'Beta' }, { id: 'c', nombre: 'Café' }];
  const piezas = [
    { marcaId: 'a', estado: 'aprobada', fecha: '2026-12-02T10:00' },
    { marcaId: 'b', estado: 'por_aprobar', fecha: '2026-12-03T10:00' },
    { marcaId: 'c', estado: 'cambios', fecha: '2026-12-04T10:00' },
    { marcaId: 'c', estado: 'por_aprobar', fecha: '2027-01-04T10:00' },
  ];
  const r = resumenCartera(marcas, piezas, { anio: 2026, mes: 11 });
  assert.deepEqual(r.map((x) => [x.marca.id, x.estado, x.total]), [['c', 'revisar', 1], ['b', 'por_aprobar', 1], ['a', 'al_dia', 1]]);
  assert.equal(r[0].porAprobar, 1);
});

test('textoVence cuenta días naturales', async () => {
  const { textoVence } = await import('../public/js/calendario.js');
  assert.equal(textoVence('2026-12-09T18:00', '2026-12-08'), 'Vence en 1 d');
  assert.equal(textoVence('2026-12-08T09:00', '2026-12-08'), 'Vence hoy');
  assert.equal(textoVence('2026-12-01T09:00', '2026-12-08'), 'Venció hace 7 d');
  assert.equal(textoVence(null, '2026-12-08'), 'Sin fecha');
});

test('rutas nuevas: historial, subidas, cuenta y acceso obligatorio sin sesión', async () => {
  const { necesitaAcceso } = await import('../public/js/router.js');
  assert.deepEqual(parseRuta('#/pieza/p1/historial'), { vista: 'historial', params: { id: 'p1' } });
  assert.equal(parseRuta('#/subidas').vista, 'subidas');
  assert.equal(parseRuta('#/subir').vista, 'subir');
  assert.equal(parseRuta('#/cuenta').vista, 'cuenta');
  assert.equal(parseRuta('#/pieza/p1/otra').vista, 'no-encontrada');
  assert.equal(necesitaAcceso('inicio', false), true);
  assert.equal(necesitaAcceso('pieza', false), false);
  assert.equal(necesitaAcceso('inicio', true), false);
});
