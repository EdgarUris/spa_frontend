import PagoService from '../../../services/PagoService.js';
import CitaService from '../../../services/CitaService.js';
import AuthService from '../../../services/AuthService.js';
import request from '../../../services/api.js';
import * as templates from '../templates.js';

/**
 * ============================================================
 *  pago.js — Controlador de pago.html
 * ============================================================
 * - Renderiza la tarjeta resumen con los datos que dejó reserva.js
 *   (sessionStorage.reservaActual). Si no hay borrador pero sí
 *   ?idCita=, busca la cita en GET /citas/mine.
 * - Si la cita aún no existe (sin idCita), la crea con los datos
 *   de la reserva antes de pagar.
 * - Pago en efectivo: selecciona el método y "Confirmar" llama a
 *   PagoService.pagarCita(idCita, idMetodoPago).
 *   PayPal queda intacto, sin funcionalidad, para después.
 * - Éxito: limpia el borrador y va a mis-reservaciones.html.
 * - Error: muestra el mensaje y devuelve a reserva.html.
 */

// Verificado contra la API real: idMetodoPago 1 = "Efectivo".
// Si en el futuro la API expone el catálogo de métodos, ese id se
// autodetecta por nombre y este respaldo queda como último recurso.
const ID_METODO_EFECTIVO_POR_DEFECTO = 1;
const ENDPOINTS_METODOS_PAGO = [
  '/metodos-pago',
  '/pagos/metodos',
  '/pagos/metodos-pago',
  '/metodo-pago',
  '/pago/metodos'
];

const estado = {
  borrador: null,
  idCita: null,
  metodoEfectivo: null,
  metodoSeleccionado: false,
  procesando: false,
  redirigiendo: false
};

let elementos = {};

document.addEventListener('DOMContentLoaded', () => {
  elementos = {
    cinta: document.getElementById('pago-cinta'),
    estado: document.getElementById('estado-pago'),
    resumen: document.getElementById('resumen-pago'),
    datosCliente: document.getElementById('datos-cliente'),
    btnEfectivo: document.getElementById('btn-efectivo'),
    btnConfirmar: document.getElementById('btn-confirmar-pago')
  };

  configurarEventos();
  iniciar();
});

function configurarEventos() {
  elementos.btnEfectivo?.addEventListener('click', () => {
    if (estado.procesando || estado.redirigiendo) return;

    estado.metodoSeleccionado = true;
    elementos.btnEfectivo.classList.add('seleccionado');
    elementos.btnEfectivo.setAttribute('aria-pressed', 'true');
    if (elementos.btnConfirmar) elementos.btnConfirmar.disabled = false;
    mostrarEstado('Pago en efectivo seleccionado. Pulsa Confirmar para completar tu pago.', false);
  });

  elementos.btnConfirmar?.addEventListener('click', confirmarPagoEfectivo);
}

async function iniciar() {
  if (!AuthService.isAuthenticated()) {
    mostrarEstado('Inicia sesión para continuar con tu pago.', true);
    redirigirAReserva();
    return;
  }

  estado.borrador = leerBorrador();
  estado.idCita = obtenerIdCita(estado.borrador);

  // Sin borrador en sessionStorage, buscamos la cita por su id.
  if (!estado.idCita || !tieneDatosParaTarjeta(estado.borrador)) {
    estado.borrador = await buscarCitaPorId(estado.idCita) || estado.borrador;
    estado.idCita = obtenerIdCita(estado.borrador) || estado.idCita;
  }

  if (!estado.idCita || !tieneDatosParaTarjeta(estado.borrador)) {
    mostrarEstado('No encontramos los datos de tu reservación. Vuelve a elegir tu cita.', true);
    redirigirAReserva();
    return;
  }

  renderizarTarjeta(estado.borrador);
  renderizarDatosCliente();
  // En segundo plano: si la API trae catálogo, resolvemos el id real.
  estado.metodoEfectivoPromise = descubrirIdMetodoEfectivo();
}

async function confirmarPagoEfectivo() {
  if (estado.procesando || estado.redirigiendo) return;

  if (!estado.metodoSeleccionado) {
    mostrarEstado('Primero selecciona el pago en efectivo.', true);
    return;
  }

  estado.procesando = true;
  deshabilitarBotones(true);
  mostrarEstado('Procesando tu pago en efectivo...', false);

  try {
    // Si la cita todavía no se creó, se crea con los datos de la reserva.
    estado.idCita = await asegurarCita();

    const idMetodoPago = await resolverIdMetodoEfectivo();
    await pagarConId(idMetodoPago);

    sessionStorage.removeItem('reservaActual');
    localStorage.removeItem('idCita');

    mostrarEstado('Pago realizado. Tu reservación quedó registrada.', false);
    estado.redirigiendo = true;
    setTimeout(() => {
      window.location.href = 'mis-reservaciones.html';
    }, 900);
  } catch (error) {
    deshabilitarBotones(false);
    estado.procesando = false;
    mostrarEstado(error.message || 'No se pudo procesar el pago.', true);
    redirigirAReserva();
  }
}

/** Crea la cita si falta; normaliza y devuelve el idCita. */
async function asegurarCita() {
  if (estado.idCita != null) return estado.idCita;

  const datos = estado.borrador;
  if (!datos?.idServicio || !datos?.idTerapeuta || !datos?.idSala
      || !datos?.fechaHoraInicio || !datos?.fechaHoraFin) {
    throw new Error('Faltan datos de la reservación para crear la cita.');
  }

  const respuesta = await CitaService.crearCita({
    idServicio: Number(datos.idServicio),
    idTerapeuta: Number(datos.idTerapeuta),
    idSala: Number(datos.idSala),
    fechaHoraInicio: datos.fechaHoraInicio,
    fechaHoraFin: datos.fechaHoraFin
  });

  if (respuesta?.idCita == null) {
    throw new Error('No se pudo obtener el folio de la reservación.');
  }

  estado.idCita = respuesta.idCita;
  estado.borrador = { ...datos, ...respuesta };
  sessionStorage.setItem('reservaActual', JSON.stringify(estado.borrador));
  localStorage.setItem('idCita', String(respuesta.idCita));
  renderizarTarjeta(estado.borrador);

  return estado.idCita;
}

/**
 * Paga con el método de efectivo. Si el id por defecto no existe en BD
 * (el backend lo dice en el mensaje) y no venía del catálogo, prueba
 * el otro candidato habitual una sola vez.
 */
async function pagarConId(idMetodoPago) {
  try {
    await PagoService.pagarCita(estado.idCita, idMetodoPago);
  } catch (error) {
    const mensaje = error.message || '';
    const veniaDelCatalogo = Number(estado.metodoEfectivo) === Number(idMetodoPago);
    const pareceErrorDeMetodo = /m[eé]todo|no existe|no encontr/i.test(mensaje);

    if (veniaDelCatalogo || !pareceErrorDeMetodo) throw error;

    const alternativo = Number(idMetodoPago) === 2 ? 1 : 2;
    await PagoService.pagarCita(estado.idCita, alternativo);
  }
}

async function resolverIdMetodoEfectivo() {
  const descubierto = estado.metodoEfectivo
    ?? await estado.metodoEfectivoPromise?.catch(() => null);
  estado.metodoEfectivo = descubierto;
  return descubierto ?? ID_METODO_EFECTIVO_POR_DEFECTO;
}

/** Busca el catálogo de métodos y devuelve el id cuyo nombre es efectivo. */
async function descubrirIdMetodoEfectivo() {
  for (const endpoint of ENDPOINTS_METODOS_PAGO) {
    try {
      const data = await request(endpoint);
      const lista = normalizarListaMetodos(data);
      const efectivo = lista.find((metodo) => /efectivo/i.test(
        String(metodo.nombre || metodo.metodo || metodo.descripcion || metodo.tipo || '')
      ));
      const id = efectivo?.idMetodoPago ?? efectivo?.idMetodo ?? efectivo?.id;
      if (id != null) return id;
    } catch {
      // Ese endpoint no existe o falló: se sigue con el respaldo.
    }
  }
  return null;
}

function normalizarListaMetodos(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.metodos)) return data.metodos;
  if (Array.isArray(data?.contenido)) return data.contenido;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

async function buscarCitaPorId(idCita) {
  if (idCita == null) return null;

  try {
    const citas = await CitaService.obtenerMisCitas();
    const cita = (Array.isArray(citas) ? citas : [])
      .find((item) => String(item.idCita) === String(idCita));
    return cita ? normalizarCitaApi(cita) : null;
  } catch {
    return null;
  }
}

/** Deja la cita de la API con la misma forma que el borrador de reserva. */
function normalizarCitaApi(cita) {
  return {
    ...cita,
    servicio: {
      idServicio: cita.idServicio,
      nombre: cita.nombreServicio,
      categoria: cita.categoriaServicio,
      duracion: cita.duracion,
      precio: cita.precioTotal
    },
    sucursal: { nombre: cita.nombreSucursal || '' },
    terapeuta: { nombre: cita.nombreTerapeuta || '' },
    sala: { numeroSala: cita.numeroSala || '' }
  };
}

function renderizarTarjeta(reserva) {
  if (!elementos.resumen) return;

  elementos.resumen.innerHTML = templates.tarjetaPagoTemplate(reserva);

  const categoria = reserva.servicio?.categoria;
  if (elementos.cinta) {
    elementos.cinta.textContent = categoria || 'Resumen de tu servicio';
  }
  document.title = `Spa Sewa Ta'a - Pagar ${reserva.servicio?.nombre || 'servicio'}`;
}

/** Datos del cliente: perfil si responde, si no el usuario de la sesión. */
async function renderizarDatosCliente() {
  if (!elementos.datosCliente) return;

  const usuarioSesion = AuthService.getUser() || 'Usuario';
  let nombre = usuarioSesion;
  let correo = '';

  try {
    const perfil = await request('/usuarios/me');
    nombre = perfil?.nombre || nombre;
    correo = perfil?.email || '';
  } catch {
    // Sin perfil disponible se muestra el usuario de la sesión.
  }

  const lineas = [`Usuario: ${nombre}`];
  if (correo) lineas.push(`Correo: ${correo}`);

  elementos.datosCliente.innerHTML = lineas
    .map((linea) => templates.escaparHtml(linea))
    .join('<br>');
}

function leerBorrador() {
  try {
    const texto = sessionStorage.getItem('reservaActual');
    return texto ? JSON.parse(texto) : null;
  } catch {
    return null;
  }
}

function obtenerIdCita(borrador) {
  const params = new URLSearchParams(window.location.search);
  return params.get('idCita') || borrador?.idCita || localStorage.getItem('idCita');
}

function tieneDatosParaTarjeta(reserva) {
  return Boolean(reserva?.servicio && (reserva?.fechaHoraInicio || reserva?.fecha));
}

function deshabilitarBotones(deshabilitar) {
  if (elementos.btnEfectivo) elementos.btnEfectivo.disabled = deshabilitar;
  if (elementos.btnConfirmar) elementos.btnConfirmar.disabled = deshabilitar;
}

/**
 * Ante cualquier error: se muestra el mensaje y, tras unos segundos
 * para que se alcance a leer, se regresa a reserva.html.
 */
function redirigirAReserva() {
  if (estado.redirigiendo) return;
  estado.redirigiendo = true;

  const idServicio = estado.borrador?.idServicio
    || estado.borrador?.servicio?.idServicio
    || localStorage.getItem('idServicio');
  const destino = idServicio
    ? `reserva.html?idServicio=${encodeURIComponent(idServicio)}`
    : 'reserva.html';

  setTimeout(() => {
    window.location.href = destino;
  }, 2000);
}

function mostrarEstado(texto, esError) {
  if (!elementos.estado) return;
  elementos.estado.textContent = texto;
  elementos.estado.classList.toggle('error', Boolean(esError));
  elementos.estado.hidden = false;
}
