// Preferencias pequeñas en localStorage. Si el navegador lo bloquea, la app sigue funcionando con valores por defecto.
const PREFIJO = 'aelyr:';

function leerValor(clave, porDefecto) {
  try {
    const crudo = localStorage.getItem(PREFIJO + clave);
    return crudo === null ? porDefecto : JSON.parse(crudo);
  } catch {
    return porDefecto;
  }
}

function guardarValor(clave, valor) {
  try {
    if (valor === null || valor === undefined) localStorage.removeItem(PREFIJO + clave);
    else localStorage.setItem(PREFIJO + clave, JSON.stringify(valor));
  } catch {
    /* almacenamiento no disponible: se ignora */
  }
}

export const prefs = {
  get marcaActiva() { return leerValor('marcaActiva', null); },
  set marcaActiva(id) { guardarValor('marcaActiva', id); },
  get modoCalendario() { return leerValor('modoCalendario', 'mes'); },
  set modoCalendario(modo) { guardarValor('modoCalendario', modo === 'semana' ? 'semana' : 'mes'); },
  get mesVisto() { return leerValor('mesVisto', null); },
  set mesVisto(mes) { guardarValor('mesVisto', mes); },
  get avisosActivados() { return leerValor('avisosActivados', false); },
  set avisosActivados(valor) { guardarValor('avisosActivados', Boolean(valor)); },
  get sesion() { return leerValor('sesion', null); },
  set sesion(datos) { guardarValor('sesion', datos ? { nombre: String(datos.nombre ?? '').slice(0, 60), correo: String(datos.correo ?? '').slice(0, 120) } : null); },
  get semanaVista() { return leerValor('semanaVista', null); },
  set semanaVista(clave) { guardarValor('semanaVista', clave); },
  get autor() { return leerValor('autor', ''); },
  set autor(nombre) { guardarValor('autor', String(nombre ?? '').slice(0, 60)); },
};
