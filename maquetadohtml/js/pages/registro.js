import UsuarioService from '../../services/UsuarioService.js';

/**
 * ============================================================
 *  registro.js — Controlador de registro.html
 * ============================================================
 * Envía el formulario a la API con UsuarioService y, si el alta
 * es correcta, redirige al index.html.
 *
 * El endpoint POST /api/usuario espera { username, email, password }.
 */

// Referencias a elementos del DOM
const form = document.getElementById('form-registro');
const mensaje = document.getElementById('form-mensaje');
const boton = document.getElementById('btn-registro');

const campos = {
  username: form.elements.username,
  correo: form.elements.correo,
  password: form.elements.password,
  password2: form.elements.password2,
  terminos: form.elements.terminos
};

/**
 * Punto de entrada de la página.
 */
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
});

/**
 * Registra los eventos de la página.
 */
function setupEventListeners() {
  form.addEventListener('submit', registrarUsuario);
}

/**
 * Valida y envía el registro.
 */
async function registrarUsuario(evento) {
  evento.preventDefault();
  limpiarEstado();

  const username = campos.username.value.trim();
  const correo = campos.correo.value.trim();
  const password = campos.password.value;
  const password2 = campos.password2.value;

  if (!validar(username, correo, password, password2)) return;

  boton.disabled = true;
  boton.textContent = 'Creando cuenta...';

  try {
    await UsuarioService.registrar({ username, email: correo, password });
    window.location.href = 'inicio-sesion.html';
  } catch (error) {
    // api.js ya extrae el mensaje del ErrorDTO del backend
    mostrarMensaje(error.message || 'No se pudo completar el registro.', true);
    boton.disabled = false;
    boton.textContent = 'Crear cuenta';
  }
}

/**
 * Validación básica en el cliente. La API vuelve a validar los datos.
 */
function validar(username, correo, password, password2) {
  if (username.length < 3) {
    marcarInvalido(campos.username, 'El nombre de usuario debe tener al menos 3 caracteres.');
    return false;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    marcarInvalido(campos.correo, 'Escribe un correo electrónico válido.');
    return false;
  }

  if (!password) {
    marcarInvalido(campos.password, 'Escribe una contraseña.');
    return false;
  }

  if (password !== password2) {
    marcarInvalido(campos.password2, 'Las contraseñas no coinciden.');
    return false;
  }

  if (!campos.terminos.checked) {
    campos.terminos.closest('.check').classList.add('is-invalid');
    mostrarMensaje('Debes aceptar los términos y condiciones.', true);
    return false;
  }

  return true;
}

function marcarInvalido(input, texto) {
  input.classList.add('is-invalid');
  input.focus();
  mostrarMensaje(texto, true);
}

function limpiarEstado() {
  Object.values(campos).forEach((campo) => campo.classList.remove('is-invalid'));
  campos.terminos.closest('.check').classList.remove('is-invalid');
  ocultarMensaje();
}

function mostrarMensaje(texto, esError) {
  mensaje.textContent = texto;
  mensaje.classList.toggle('error', Boolean(esError));
  mensaje.hidden = false;
}

function ocultarMensaje() {
  mensaje.textContent = '';
  mensaje.classList.remove('error');
  mensaje.hidden = true;
}
