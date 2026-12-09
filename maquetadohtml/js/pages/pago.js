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
 *   (sessionStorage.reservaActual). Al llegar desde Mis reservaciones
 *   (botón Pagar) no hay borrador: busca la cita en GET /citas/mine.
 *   Si el borrador es de otra cita (idCita distinto al de la URL),
 *   se descarta para no mezclar reservas.
 * - Pago en efectivo: selecciona el método y "Confirmar" llama UNA
 *   sola vez a PagoService.pagarCita(idCita, ID_METODO_EFECTIVO).
 *   Sin reintentos con otros métodos (riesgo de pago duplicado).
 *   PayPal queda intacto, sin funcionalidad, para después.
 * - Éxito: limpia el borrador y va a mis-reservaciones.html.
 * - Error al pagar: muestra el mensaje y se queda en esta página
 *   para reintentar sobre la MISMA cita (no regresa a reserva,
 *   eso duplicaba la reservación). La redirección a reserva solo
 *   aplica a errores de carga (sin sesión o sin datos de la cita).
 */

// Verificado contra la API real: idMetodoPago 1 = "Efectivo".
// La API no expone catálogo de métodos de pago.
const ID_METODO_EFECTIVO = 1;

const estado = {
  borrador: null,
  idCita: null,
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

  // Si llegamos con ?idCita= (p. ej. botón Pagar en Mis reservaciones)
  // y el borrador es de otra cita, se descarta: mandarían datos distintos
  // a los de la cita que se va a pagar.
  const idCitaUrl = new URLSearchParams(window.location.search).get('idCita');
  if (idCitaUrl && estado.borrador
      && String(estado.borrador.idCita ?? '') !== String(idCitaUrl)) {
    estado.borrador = null;
  }

  estado.idCita = obtenerIdCita(estado.borrador);

  // Sin borrador válido, buscamos la cita por su id (flujo "Pagar").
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
  renderizarBotonPayPal();
}

function renderizarBotonPayPal() {
  const contenedor = document.getElementById('paypal-button-container');
  if (!contenedor || !estado.idCita || !window.paypal?.Buttons) return;

  contenedor.innerHTML = '';

  window.paypal.Buttons({
    createOrder: async () => {
      if (estado.procesando || estado.redirigiendo) {
        throw new Error('Hay un pago en proceso.');
      }
      try {
        const data = await request(`/paypal/orders/${encodeURIComponent(estado.idCita)}`, {
          method: 'POST'
        });
        if (!data?.orderId) {
          throw new Error('No se pudo iniciar el pago con PayPal.');
        }
        return data.orderId;
      } catch (error) {
        mostrarEstado(error.message || 'No se pudo iniciar el pago con PayPal.', true);
        throw error;
      }
    },
    onApprove: async (data) => {
      if (estado.procesando || estado.redirigiendo) return;
      estado.procesando = true;
      deshabilitarBotones(true);
      mostrarEstado('Confirmando tu pago con PayPal...', false);

      try {
        await request(
          `/paypal/orders/${encodeURIComponent(data.orderID)}/capture?idCita=${encodeURIComponent(estado.idCita)}`,
          { method: 'POST' }
        );

        sessionStorage.removeItem('reservaActual');
        localStorage.removeItem('idCita');
        mostrarEstado('Pago con PayPal realizado. Tu reservación quedó registrada.', false);
        estado.redirigiendo = true;
        setTimeout(() => {
          window.location.href = 'mis-reservaciones.html';
        }, 900);
      } catch (error) {
        deshabilitarBotones(false);
        estado.procesando = false;
        mostrarEstado(error.message || 'Error al confirmar el pago con PayPal.', true);
      }
    },
    onError: (err) => {
      if (!estado.procesando && !estado.redirigiendo) {
        mostrarEstado(err?.message || 'Ocurrió un error al abrir o procesar PayPal.', true);
      }
    }
  }).render('#paypal-button-container');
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
    if (estado.idCita == null) {
      throw new Error('No encontramos los datos de tu reservación.');
    }

    // Un solo intento, sin reintentos con otros métodos: si el pago
    // llegó a crearse pero la respuesta se perdió, reintentar podría
    // duplicarlo. Ante error se queda aquí para reintentar a mano.
    await PagoService.pagarCita(estado.idCita, ID_METODO_EFECTIVO);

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
  }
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
  // Sin respaldo en localStorage: un idCita viejo mezclaría reservas.
  return params.get('idCita') || borrador?.idCita || null;
}

function tieneDatosParaTarjeta(reserva) {
  return Boolean(reserva?.servicio && (reserva?.fechaHoraInicio || reserva?.fecha));
}

function deshabilitarBotones(deshabilitar) {
  if (elementos.btnEfectivo) elementos.btnEfectivo.disabled = deshabilitar;
  if (elementos.btnConfirmar) elementos.btnConfirmar.disabled = deshabilitar;

  const contenedorPayPal = document.getElementById('paypal-button-container');
  if (contenedorPayPal) {
    contenedorPayPal.style.pointerEvents = deshabilitar ? 'none' : '';
    contenedorPayPal.style.opacity = deshabilitar ? '0.6' : '';
  }
}

/**
 * Solo para errores de carga (sin sesión o sin datos de la cita):
 * se muestra el mensaje y, tras unos segundos para que se alcance
 * a leer, se regresa a reserva.html. Los errores AL PAGAR no usan
 * esta ruta: se quedan en pago para reintentar la misma cita.
 */
function redirigirAReserva() {
  if (estado.redirigiendo) return;
  estado.redirigiendo = true;

  const idServicio = estado.borrador?.idServicio
    || estado.borrador?.servicio?.idServicio;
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
