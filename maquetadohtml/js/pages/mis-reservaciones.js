import CitaService from '../../../services/CitaService.js';
import PagoService from '../../../services/PagoService.js';
import { modalConfirmacionTemplate } from '../templates.js';

const DIAS_CORTOS = ['DOM', 'LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB'];

// Cita esperando confirmacion en el modal (null = modal cerrado)
let citaPendienteCancelar = null;
let botonOrigenModal = null;

document.addEventListener('DOMContentLoaded', () => {
  configurarModalCancelar();
  cargarMisReservaciones();
});

async function cargarMisReservaciones() {
  const estadoEl = document.getElementById('estado-reservaciones');
  const contPendientes = document.getElementById('lista-pendientes');
  const contCompletados = document.getElementById('lista-completados');
  const contCancelados = document.getElementById('lista-cancelados');

  if (!localStorage.getItem('token')) {
    mostrarEstado(estadoEl, 'Inicia sesión para consultar tus reservaciones.', true);
    if (contPendientes) {
      contPendientes.innerHTML = '<p class="form-mensaje">No hay sesión activa. <a href="inicio-sesion.html">Ir a iniciar sesión</a></p>';
    }
    return;
  }

  mostrarEstado(estadoEl, 'Cargando tus reservaciones...', false);

  try {
    const citas = await CitaService.obtenerMisCitas();
    const lista = Array.isArray(citas) ? citas : [];

    // Para distinguir pendientes pagadas de las que aún se pueden pagar.
    // Si este apoyo falla, no se ofrece pagar: evita cobrar dos veces una
    // cita cuyo pago ya existe pero no se pudo consultar.
    let idsPagados = new Set();
    let pagosConocidos = false;
    try {
      const pagos = await PagoService.verMisPagos();
      idsPagados = new Set(
        (Array.isArray(pagos) ? pagos : []).map((pago) => String(pago.idCita)));
      pagosConocidos = true;
    } catch {
      idsPagados = new Set();
      pagosConocidos = false;
    }

    ocultarEstado(estadoEl);
    renderizarSecciones(lista, {
      contPendientes, contCompletados, contCancelados, idsPagados, pagosConocidos
    });
  } catch (error) {
    mostrarEstado(
      estadoEl,
      error.message || 'No se pudieron cargar tus reservaciones.',
      true
    );
  }
}

function renderizarSecciones(citas, { contPendientes, contCompletados, contCancelados, idsPagados = new Set(), pagosConocidos = false }) {
  const pendientes = [];
  const completados = [];
  const cancelados = [];

  for (const cita of citas) {
    const estado = String(cita.estado || '').toUpperCase();
    if (estado === 'CANCELADA') {
      cancelados.push(cita);
    } else if (estado === 'COMPLETADA') {
      completados.push(cita);
    } else {
      pendientes.push(cita);
    }
  }

  if (contPendientes) {
    contPendientes.innerHTML = '';
    if (pendientes.length === 0) {
      contPendientes.innerHTML = '<p class="form-mensaje">No tienes reservaciones pendientes o confirmadas.</p>';
    } else {
      pendientes.forEach((cita) => contPendientes.append(
        crearTarjetaCita(cita, true, idsPagados.has(String(cita.idCita)), pagosConocidos)));
    }
  }

  if (contCompletados) {
    contCompletados.innerHTML = '';
    if (completados.length === 0) {
      contCompletados.innerHTML = '<p class="form-mensaje">No tienes servicios completados aún.</p>';
    } else {
      completados.forEach((cita) => contCompletados.append(
        crearTarjetaCita(cita, false, idsPagados.has(String(cita.idCita)), pagosConocidos)));
    }
  }

  if (contCancelados) {
    contCancelados.innerHTML = '';
    if (cancelados.length === 0) {
      contCancelados.innerHTML = '<p class="form-mensaje">No tienes servicios cancelados.</p>';
    } else {
      cancelados.forEach((cita) => contCancelados.append(
        crearTarjetaCita(cita, false, idsPagados.has(String(cita.idCita)), pagosConocidos)));
    }
  }
}

function crearTarjetaCita(cita, puedeCancelar, pagada = false, pagosConocidos = false) {
  const card = document.createElement('div');
  card.className = 'reserva-card reserva-amplia';

  const inicio = cita.fechaHoraInicio ? new Date(cita.fechaHoraInicio) : null;
  const fin = cita.fechaHoraFin ? new Date(cita.fechaHoraFin) : null;

  const badge = document.createElement('div');
  badge.className = 'fecha-badge';
  if (inicio && !Number.isNaN(inicio.getTime())) {
    const diaTexto = DIAS_CORTOS[inicio.getDay()];
    const diaNum = String(inicio.getDate()).padStart(2, '0');
    badge.innerHTML = `${diaTexto}<br>${diaNum}`;
  } else {
    badge.innerHTML = '--<br>--';
  }

  const tipo = document.createElement('div');
  tipo.className = 'reserva-tipo';
  const strong = document.createElement('strong');
  strong.textContent = cita.categoriaServicio || 'Servicio';
  tipo.append(strong, document.createTextNode(cita.nombreServicio || 'Tratamiento'));

  const info = document.createElement('div');
  info.className = 'reserva-info';

  const salaTexto = cita.numeroSala ? `cuarto ${cita.numeroSala}` : 'Sala asignada';
  const rangoHora = formatearRangoHora(inicio, fin);
  const precioTexto = cita.precioTotal != null ? `$${cita.precioTotal} mxn` : '';
  const duracionTexto = cita.duracion != null ? `${cita.duracion}min` : '';
  // Si no se pudo consultar el estado de pagos, no se afirma nada.
  const pagoTexto = pagosConocidos ? (pagada ? 'Pagado' : 'Sin pagar') : '';

  const lineasInfo = [salaTexto, rangoHora, precioTexto, duracionTexto, pagoTexto].filter(Boolean);
  lineasInfo.forEach((linea, idx) => {
    if (idx > 0) info.append(document.createElement('br'));
    info.append(document.createTextNode(linea));
  });

  const side = document.createElement('div');
  side.className = 'reserva-side';

  const estadoP = document.createElement('p');
  estadoP.className = 'estado';
  estadoP.append(
    document.createTextNode('Estado'),
    document.createElement('br'),
    document.createTextNode(formatearEstado(cita.estado))
  );
  side.append(estadoP);

  if (puedeCancelar && cita.idCita != null) {
    // Pendiente sin pagar: se puede pagar ahora (pago.html reconstruye
    // la tarjeta desde /citas/mine, no necesita el borrador de reserva).
    // Solo si se pudo verificar que no está pagada.
    if (!pagada && pagosConocidos) {
      const btnPagar = document.createElement('button');
      btnPagar.type = 'button';
      btnPagar.className = 'btn-ir-pagar';
      btnPagar.textContent = 'Pagar';

      btnPagar.addEventListener('click', () => {
        sessionStorage.removeItem('reservaActual');
        window.location.href = `pago.html?idCita=${encodeURIComponent(cita.idCita)}`;
      });

      side.append(btnPagar);
    }

    const btnCancelar = document.createElement('button');
    btnCancelar.type = 'button';
    btnCancelar.className = 'btn-cancelar';
    btnCancelar.textContent = 'Cancelar';

    btnCancelar.addEventListener('click', () => {
      abrirModalCancelar(cita, btnCancelar);
    });

    side.append(btnCancelar);
  }

  card.append(badge, tipo, info, side);
  return card;
}

/**
 * Modal de confirmacion: se abre antes de cancelar y solo al
 * confirmar se llama a manejarCancelacion. Se cierra con el
 * boton "No, volver", con Escape o con un clic fuera de la tarjeta.
 */
function configurarModalCancelar() {
  const contenedor = document.getElementById('modal-cancelar');
  if (!contenedor) return;

  contenedor.addEventListener('click', (evento) => {
    if (evento.target.closest('#modal-btn-confirmar')) {
      confirmarCancelacionModal();
    } else if (evento.target.closest('#modal-btn-volver')
               || evento.target.classList?.contains('modal-overlay')) {
      cerrarModalCancelar();
    }
  });

  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && !contenedor.hidden) cerrarModalCancelar();
  });
}

function abrirModalCancelar(cita, boton) {
  const contenedor = document.getElementById('modal-cancelar');
  if (!contenedor) return;

  citaPendienteCancelar = cita;
  botonOrigenModal = boton;

  const inicio = cita.fechaHoraInicio ? new Date(cita.fechaHoraInicio) : null;
  const fin = cita.fechaHoraFin ? new Date(cita.fechaHoraFin) : null;
  const fechaTexto = inicio && !Number.isNaN(inicio.getTime())
    ? `${capitalizar(inicio.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }))} · ${formatearRangoHora(inicio, fin)}`
    : '';

  contenedor.innerHTML = modalConfirmacionTemplate({
    titulo: 'Cancelar reservación',
    mensaje: `Vas a cancelar "${cita.nombreServicio || 'tu servicio'}"${fechaTexto ? ` (${fechaTexto})` : ''}. Esta acción no se podrá deshacer.`,
    textoConfirmar: 'Sí, cancelar',
    textoCancelar: 'No, volver'
  });
  contenedor.hidden = false;

  // El foco va a la opcion segura ("No, volver") por si es cancelacion accidental.
  contenedor.querySelector('#modal-btn-volver')?.focus();
}

function cerrarModalCancelar(devolverFoco = true) {
  const contenedor = document.getElementById('modal-cancelar');
  if (!contenedor) return;

  contenedor.innerHTML = '';
  contenedor.hidden = true;
  citaPendienteCancelar = null;

  if (devolverFoco && botonOrigenModal?.isConnected) botonOrigenModal.focus();
  botonOrigenModal = null;
}

async function confirmarCancelacionModal() {
  if (!citaPendienteCancelar) return;

  const { idCita } = citaPendienteCancelar;
  const boton = botonOrigenModal;
  cerrarModalCancelar(false);

  await manejarCancelacion(idCita, boton);
}

function capitalizar(texto) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

async function manejarCancelacion(idCita, boton) {
  const estadoEl = document.getElementById('estado-reservaciones');
  boton.disabled = true;
  mostrarEstado(estadoEl, 'Cancelando reservación...', false);

  try {
    await CitaService.cancelarCita(idCita);
    await cargarMisReservaciones();
    mostrarEstado(estadoEl, 'Reservación cancelada.', false);
  } catch (error) {
    boton.disabled = false;
    mostrarEstado(
      estadoEl,
      error.message || 'No se pudo cancelar la reservación.',
      true
    );
  }
}

function formatearRangoHora(inicio, fin) {
  if (!inicio || Number.isNaN(inicio.getTime())) return '';
  const hInicio = formatearHora12(inicio);
  if (!fin || Number.isNaN(fin.getTime())) return hInicio;
  return `${hInicio} - ${formatearHora12(fin)}`;
}

function formatearHora12(fecha) {
  let horas = fecha.getHours();
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  const sufijo = horas >= 12 ? 'pm' : 'am';
  if (horas === 0) horas = 12;
  else if (horas > 12) horas -= 12;
  return `${horas}:${minutos}${sufijo}`;
}

function formatearEstado(estado) {
  const limpio = String(estado || 'PENDIENTE').replaceAll('_', ' ').toLowerCase();
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

function mostrarEstado(el, texto, esError) {
  if (!el) return;
  el.textContent = texto;
  el.classList.toggle('error', Boolean(esError));
  el.hidden = false;
}

function ocultarEstado(el) {
  if (!el) return;
  el.textContent = '';
  el.classList.remove('error');
  el.hidden = true;
}