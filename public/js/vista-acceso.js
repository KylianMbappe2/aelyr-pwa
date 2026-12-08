// Vista «Acceso» con el diseño de la app móvil. Es una sesión de demostración:
// la contraseña no se envía ni se guarda; solo se recuerda el nombre y el correo en este dispositivo.
import { escaparHtml as e } from './formato.js';
import { prefs } from './prefs.js';

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function nombreDesdeCorreo(correo) {
  const usuario = String(correo ?? '').split('@')[0].split(/[._-]/)[0] ?? '';
  return usuario ? usuario.charAt(0).toUpperCase() + usuario.slice(1).toLowerCase() : 'Invitado';
}

export async function vistaAcceso(contenedor) {
  let aviso = '';

  function pintar(correo = '') {
    contenedor.innerHTML = `
      <section class="acceso">
        <div>
          <form class="acceso-tarjeta" data-form-acceso novalidate>
            <div class="acceso-cuerpo">
              <img class="avatar" src="./img/avatar.webp" alt="" width="64" height="64">
              <p class="marca-nombre">aelyr</p>
              <h1>Vuelve a tus ideas.</h1>
              <div class="proveedores">
                <button class="boton cuadrado" type="button" data-proveedor="Google">Google</button>
                <button class="boton cuadrado" type="button" data-proveedor="Microsoft">Microsoft</button>
              </div>
              <p class="separador">o con tu correo</p>
              ${aviso ? `<p class="aviso" role="status">${e(aviso)}</p>` : ''}
              <label class="campo-icono">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/></svg>
                <input type="email" name="correo" placeholder="tu@agencia.com" autocomplete="email" aria-label="Correo" value="${e(correo)}" required>
              </label>
              <label class="campo-icono">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>
                <input type="password" name="clave" placeholder="Tu contraseña" autocomplete="current-password" aria-label="Contraseña" required>
              </label>
              <div class="olvide"><button class="enlace" type="button" data-proveedor="recuperar">Olvidé mi contraseña</button></div>
              <button class="boton primario bloque" type="submit" data-entrar disabled>Entrar</button>
              <p class="nota">Demo de la PWA: entra con cualquier correo. La contraseña no se envía ni se guarda.</p>
            </div>
            <div class="acceso-pie">¿No tienes cuenta? <button class="enlace" type="button" data-proveedor="crear">Crear cuenta</button></div>
          </form>
          <p class="acceso-lema">Un espacio para tus ideas y tu equipo.</p>
        </div>
      </section>`;

    const form = contenedor.querySelector('[data-form-acceso]');
    const entrar = form.querySelector('[data-entrar]');
    const revisar = () => { entrar.disabled = !(CORREO.test(form.correo.value.trim()) && form.clave.value.length > 0); };
    form.addEventListener('input', revisar);
    revisar();

    form.addEventListener('submit', (evento) => {
      evento.preventDefault();
      const correo = form.correo.value.trim();
      if (!CORREO.test(correo) || !form.clave.value) return;
      form.clave.value = '';
      prefs.sesion = { nombre: nombreDesdeCorreo(correo), correo };
      prefs.autor = prefs.autor || nombreDesdeCorreo(correo);
      // Desde #/acceso se va a la Cartera; si se pidió otra sección, se muestra esa.
      if (location.hash === '#/acceso') location.hash = '#/';
      else dispatchEvent(new Event('aelyr:recargar-vista'));
    });

    form.addEventListener('click', (evento) => {
      const proveedor = evento.target.closest('[data-proveedor]')?.dataset.proveedor;
      if (!proveedor) return;
      aviso = {
        Google: 'El acceso con Google está en la app de Aelyr. En esta demo entra con tu correo.',
        Microsoft: 'El acceso con Microsoft está en la app de Aelyr. En esta demo entra con tu correo.',
        recuperar: 'La recuperación de contraseña está en la app de Aelyr. En esta demo cualquier contraseña sirve.',
        crear: 'Las cuentas se crean en la web de Aelyr. En esta demo entra con cualquier correo.',
      }[proveedor];
      pintar(form.correo.value);
    });
  }

  pintar();
}
