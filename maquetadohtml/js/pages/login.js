import AuthService from '../../../services/AuthService.js';

document.addEventListener('DOMContentLoaded', () => {
  const destino = obtenerRedirect();

  if (AuthService.isAuthenticated()) {
    window.location.href = destino;
    return;
  }

  const form = document.getElementById('form-login') || document.querySelector('.auth-form');
  const mensaje = document.getElementById('login-mensaje');
  const boton = document.getElementById('btn-login') || form?.querySelector('button[type="submit"]');

  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    ocultarMensaje(mensaje);

    const usernameInput = document.getElementById('username') || document.getElementById('correo');
    const passwordInput = document.getElementById('password');

    const username = usernameInput?.value.trim() || '';
    const password = passwordInput?.value || '';

    if (!username || !password) {
      mostrarMensaje(mensaje, 'Ingresa tu usuario y contraseña.', true);
      return;
    }

    if (boton) {
      boton.disabled = true;
      boton.textContent = 'Iniciando sesión...';
    }

    try {
      await AuthService.login(username, password);
      window.location.href = destino;
    } catch (error) {
      mostrarMensaje(mensaje, error.message || 'No se pudo iniciar sesión.', true);
      if (boton) {
        boton.disabled = false;
        boton.textContent = 'Iniciar sesión';
      }
    }
  });
});

/** Solo permite rutas del mismo origen para evitar redirecciones externas
 *  y URLs peligrosas como `javascript:` o `data:`. */
function obtenerRedirect() {
  const destino = new URLSearchParams(window.location.search).get('redirect');
  if (!destino) return 'index.html';

  try {
    const url = new URL(destino, window.location.href);
    const mismoOrigen = url.origin === window.location.origin;
    const protocoloWeb = url.protocol === 'http:' || url.protocol === 'https:';
    if (!mismoOrigen || !protocoloWeb) return 'index.html';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return 'index.html';
  }
}

function mostrarMensaje(el, texto, esError) {
  if (!el) return;
  el.textContent = texto;
  el.classList.toggle('error', Boolean(esError));
  el.hidden = false;
}

function ocultarMensaje(el) {
  if (!el) return;
  el.textContent = '';
  el.classList.remove('error');
  el.hidden = true;
}