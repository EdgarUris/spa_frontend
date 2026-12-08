import request from '../../../services/api.js';
import AuthService from '../../../services/AuthService.js';

document.addEventListener('DOMContentLoaded', () => {
  configurarCerrarSesion();
  cargarPerfil();
});

function configurarCerrarSesion() {
  const btnCerrar = document.getElementById('btn-cerrar-sesion');
  btnCerrar?.addEventListener('click', (e) => {
    e.preventDefault();
    AuthService.logout();
    window.location.href = 'inicio-sesion.html';
  });
}

function pintarLineas(contenedor, lineas) {
  if (!contenedor) return;
  contenedor.innerHTML = '';
  lineas.forEach((texto, idx) => {
    if (idx > 0) contenedor.append(document.createElement('br'));
    contenedor.append(document.createTextNode(texto));
  });
}

async function cargarPerfil() {
  const estadoEl = document.getElementById('estado-perfil');
  const nombreEl = document.getElementById('perfil-nombre');
  const usuarioEl = document.getElementById('perfil-usuario');
  const datosEl = document.getElementById('perfil-datos');
  const avatarEl = document.getElementById('perfil-avatar');

  ocultarEstado(estadoEl);

  if (!AuthService.isAuthenticated()) {
    if (avatarEl) avatarEl.textContent = ':D';
    if (nombreEl) nombreEl.textContent = 'Invitado';
    if (usuarioEl) usuarioEl.textContent = '';
    if (datosEl) {
      datosEl.innerHTML = 'No has iniciado sesión.<br><a href="inicio-sesion.html">Ir a iniciar sesión</a>';
    }
    return;
  }

  const usuarioSesion = AuthService.getUser() || 'Usuario';
  const etiquetaUsuario = usuarioSesion.startsWith('@') ? usuarioSesion : `@${usuarioSesion}`;

  if (avatarEl) avatarEl.textContent = usuarioSesion.trim().charAt(0).toUpperCase() || 'U';
  if (nombreEl) nombreEl.textContent = usuarioSesion;
  if (usuarioEl) usuarioEl.textContent = etiquetaUsuario;

  try {
    const perfil = await request('/usuarios/me');
    const nombre = perfil?.nombre || usuarioSesion;
    const fechaTexto = perfil?.fechaRegistro
      ? new Date(perfil.fechaRegistro).toLocaleDateString('es-MX', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        })
      : '-';

    if (nombreEl) nombreEl.textContent = nombre;
    if (avatarEl && nombre) {
      avatarEl.textContent = nombre.trim().charAt(0).toUpperCase();
    }

    pintarLineas(datosEl, [
      `Nombre: ${perfil?.nombre || '-'}`,
      `Correo: ${perfil?.email || '-'}`,
      `Miembro desde: ${fechaTexto}`
    ]);
  } catch {
    pintarLineas(datosEl, [
      `Usuario: ${usuarioSesion}`,
      'Estado: Sesión activa'
    ]);
  }
}

function ocultarEstado(el) {
  if (!el) return;
  el.textContent = '';
  el.classList.remove('error');
  el.hidden = true;
}