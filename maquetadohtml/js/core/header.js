import AuthService from '../../../services/AuthService.js';
import { botonAuthHeaderTemplate } from '../templates.js';

/**
 * ============================================================
 *  header.js — Botón de sesión del header (compartido)
 * ============================================================
 * Cada página incluye en su topbar el slot:
 *   <span class="topbar-auth" id="header-auth"></span>
 * y este módulo lo rellena según haya sesión o no:
 *   - sin sesión -> botón "Registrarse" (registro.html)
 *   - con sesión  -> botón "Mi perfil" (mi-perfil.html)
 *
 * Uso en una página nueva: basta agregar el slot en su header y
 *   <script type="module" src="js/core/header.js"></script>
 */

export function inicializarHeaderAuth() {
  const slot = document.getElementById('header-auth');
  if (!slot) return;
  slot.innerHTML = botonAuthHeaderTemplate(AuthService.isAuthenticated());
}

document.addEventListener('DOMContentLoaded', inicializarHeaderAuth);
