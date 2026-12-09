import AuthService from '../../../services/AuthService.js';
import ServicioService from '../../../services/ServicioService.js';
import SucursalService from '../../../services/SucursalService.js';
import TerapeutaService from '../../../services/TerapeutaService.js';
import SalaService from '../../../services/SalaService.js';
import CitaService from '../../../services/CitaService.js';
import * as templates from '../templates.js';

/**
 * ============================================================
 *  reserva.js — Controlador de reserva.html
 * ============================================================
 * Carga todo desde la API:
 *  - servicio (por ?idServicio=, ?id= o localStorage.idServicio)
 *  - locales  -> GET /sucursales (horaApertura / horaCierre)
 *  - terapeutas -> GET /terapeutas (filtrados por local y especialidad)
 *  - salas    -> GET /sucursales/{id}/salas/activas
 *  - horarios -> desde horaApertura del local y duración del servicio,
 *                cruzados con GET /terapeutas/{id}/disponibilidad
 * Al reservar: POST /citas y va a pago.html?idCita=...
 */

const TOTAL_DIAS = 14;
const IMAGEN_POR_DEFECTO = 'img/img_servicio_trat_facial.png';

const estado = {
  servicio: null,
  sucursales: [],
  terapeutas: [],
  salas: [],
  dias: [],
  sucursal: null,
  terapeuta: null,
  sala: null,
  fecha: null,
  hora: null,
  cuposDisponibles: null
};

let elementos = {};
// Identifica la última consulta de disponibilidad para descartar respuestas viejas.
let disponibilidadToken = 0;

document.addEventListener('DOMContentLoaded', () => {
  elementos = {
    portada: document.getElementById('reserva-portada'),
    cinta: document.getElementById('reserva-cinta'),
    estado: document.getElementById('estado-reserva'),
    listaLocales: document.getElementById('lista-locales'),
    listaDias: document.getElementById('lista-dias'),
    horariosMatutino: document.getElementById('horarios-matutino'),
    horariosVespertino: document.getElementById('horarios-vespertino'),
    listaTerapeutas: document.getElementById('lista-terapeutas'),
    listaSalas: document.getElementById('lista-salas'),
    resumen: document.getElementById('resumen-reserva'),
    btnReservar: document.getElementById('btn-reservar')
  };

  configurarEventos();
  iniciar();
});

async function iniciar() {
  const idServicio = obtenerIdServicio();

  if (!idServicio) {
    if (elementos.cinta) elementos.cinta.textContent = 'Elige un servicio';
    mostrarEstado('No se indicó un servicio. Elige uno desde el catálogo.', true);
    return;
  }

  mostrarEstado('Cargando servicio...', false);

  try {
    const servicios = await ServicioService.obtenerTodos();
    estado.servicio = (Array.isArray(servicios) ? servicios : [])
      .find((servicio) => String(servicio.idServicio) === String(idServicio));

    if (!estado.servicio) {
      throw new Error('No se encontró el servicio solicitado.');
    }

    pintarServicio(estado.servicio);

    await Promise.all([cargarSucursales(), cargarTerapeutas()]);
    generarDias();

    // Local por defecto: así se cargan salas, terapeutas y horarios de inmediato.
    if (estado.sucursales.length > 0) {
      seleccionarSucursal(estado.sucursales[0].idSucursal);
    } else {
      ocultarEstado();
    }
  } catch (error) {
    mostrarEstado(error.message || 'No se pudo preparar la reserva.', true);
  }
}

function obtenerIdServicio() {
  // Solo del query param: rescatar un id anterior de localStorage
  // haría reservar el servicio equivocado sin que se note.
  const params = new URLSearchParams(window.location.search);
  return params.get('idServicio') || params.get('id');
}

function pintarServicio(servicio) {
  document.title = `Spa Sewa Ta'a - Reservar ${servicio.nombre || 'servicio'}`;

  if (elementos.cinta) {
    elementos.cinta.textContent = `${servicio.categoria || 'Servicio'} · ${servicio.nombre || ''}`;
  }
  if (elementos.portada) {
    elementos.portada.src = servicio.urlImagen || IMAGEN_POR_DEFECTO;
    elementos.portada.alt = servicio.nombre || 'Servicio del spa';
    elementos.portada.addEventListener('error', () => {
      elementos.portada.src = IMAGEN_POR_DEFECTO;
    }, { once: true });
  }
}

async function cargarSucursales() {
  const lista = await SucursalService.obtenerTodas();
  estado.sucursales = Array.isArray(lista) ? lista : [];

  if (!elementos.listaLocales) return;

  elementos.listaLocales.innerHTML = estado.sucursales.length
    ? estado.sucursales.map((sucursal, indice) =>
        templates.opcionLocalTemplate(sucursal, indice)).join('')
    : '<p class="form-mensaje">No hay locales disponibles.</p>';
}

async function cargarTerapeutas() {
  const lista = await TerapeutaService.obtenerTodos();
  estado.terapeutas = Array.isArray(lista) ? lista : [];
}

/**
 * Terapeutas del local que ofrecen el servicio elegido. La API devuelve
 * las especialidades como nombres de servicios (p. ej. "Masaje relajante"),
 * que es la misma relación que valida POST /citas. Si un terapeuta no
 * trae especialidades, se muestra (el backend validará al reservar).
 */
function renderizarTerapeutas() {
  if (!elementos.listaTerapeutas) return;

  const nombreServicio = normalizar(estado.servicio?.nombre);
  const categoria = normalizar(estado.servicio?.categoria);
  const terapeutas = estado.terapeutas.filter((terapeuta) => {
    if (estado.sucursal && Number(terapeuta.idSucursal) !== Number(estado.sucursal.idSucursal)) {
      return false;
    }

    const especialidades = templates.especialidadesDeTerapeuta(terapeuta)
      .map((texto) => normalizar(texto));
    if (especialidades.length === 0) return true;

    return especialidades.some((especialidad) =>
      especialidad === nombreServicio
      || especialidad === categoria
      || (nombreServicio && especialidad.includes(nombreServicio)));
  });

  elementos.listaTerapeutas.innerHTML = terapeutas.length
    ? terapeutas.map((terapeuta, indice) =>
        templates.opcionTerapeutaTemplate(terapeuta, indice, estado.servicio?.categoria)).join('')
    : '<p class="form-mensaje">No hay terapeutas disponibles en este local.</p>';
}

function normalizar(texto) {
  return String(texto || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

async function cargarSalas(idSucursal) {
  if (!elementos.listaSalas) return;

  try {
    const lista = await SalaService.obtenerActivasPorSucursal(idSucursal);
    estado.salas = Array.isArray(lista) ? lista : [];
  } catch {
    // Respaldo: todas las salas del local y filtramos las activas en cliente.
    const lista = await SalaService.obtenerPorSucursal(idSucursal);
    estado.salas = (Array.isArray(lista) ? lista : []).filter((sala) => sala.activa !== false);
  }

  elementos.listaSalas.innerHTML = estado.salas.length
    ? estado.salas.map((sala, indice) => templates.opcionSalaTemplate(sala, indice)).join('')
    : '<p class="form-mensaje">No hay salas activas en este local.</p>';
}

function generarDias() {
  if (!elementos.listaDias) return;

  estado.dias = [];
  const hoy = new Date();
  hoy.setHours(12, 0, 0, 0);

  for (let indice = 0; indice < TOTAL_DIAS; indice += 1) {
    const fecha = new Date(hoy);
    fecha.setDate(hoy.getDate() + indice);
    estado.dias.push(fecha);
  }

  estado.fecha = templates.formatoFecha(estado.dias[0]);
  elementos.listaDias.innerHTML = estado.dias
    .map((fecha, indice) => templates.diaTemplate(fecha, indice, indice === 0)).join('');
}

async function seleccionarSucursal(idSucursal) {
  const radioLocal = elementos.listaLocales?.querySelector(`input[value="${idSucursal}"]`);
  if (radioLocal) radioLocal.checked = true;

  estado.sucursal = estado.sucursales.find(
    (sucursal) => String(sucursal.idSucursal) === String(idSucursal)) || null;
  estado.sala = null;
  estado.terapeuta = null;
  estado.hora = null;
  estado.cuposDisponibles = null;

  renderizarTerapeutas();
  generarHorarios();
  actualizarResumen();

  try {
    await cargarSalas(idSucursal);
    ocultarEstado();
  } catch (error) {
    mostrarEstado(error.message || 'No se pudieron cargar las salas.', true);
  }
}

/**
 * Horarios desde la apertura del local, avanzando de a `duracion` minutos
 * (si el servicio dura 60 min: 9:00, 10:00, 11:00...). Se descartan los
 * pasados y, si hay respuesta de disponibilidad, los que no estén libres.
 */
function generarHorarios() {
  if (!elementos.horariosMatutino || !elementos.horariosVespertino) return;

  const horaApertura = estado.sucursal?.horaApertura;
  const horaCierre = estado.sucursal?.horaCierre;
  const duracion = Number(estado.servicio?.duracion);
  const apertura = templates.minutosDesdeHora(horaApertura);
  const cierre = templates.minutosDesdeHora(horaCierre);

  // Se valida el texto original: "00:00" es una hora válida aunque valga 0.
  if (!horaApertura || !horaCierre || !duracion || duracion <= 0
      || !(cierre > apertura)) {
    elementos.horariosMatutino.innerHTML = '';
    elementos.horariosVespertino.innerHTML = '<p class="form-mensaje">Horarios no disponibles.</p>';
    return;
  }

  const ahora = new Date();
  const slots = [];

  for (let minuto = apertura; minuto + duracion <= cierre; minuto += duracion) {
    const hora = templates.horaDesdeMinutos(minuto);
    if (estado.cuposDisponibles && !estado.cuposDisponibles.has(hora)) continue;

    const inicio = new Date(`${estado.fecha}T${hora}:00`);
    if (inicio <= ahora) continue;

    slots.push(hora);
  }

  const manana = slots.filter((hora) => Number(hora.slice(0, 2)) < 12);
  const tarde = slots.filter((hora) => Number(hora.slice(0, 2)) >= 12);

  elementos.horariosMatutino.innerHTML = manana.length
    ? manana.map((hora, indice) => templates.slotTemplate(hora, `m${indice}`)).join('')
    : '<p class="form-mensaje">Sin horarios por la mañana.</p>';

  elementos.horariosVespertino.innerHTML = tarde.length
    ? tarde.map((hora, indice) => templates.slotTemplate(hora, `t${indice}`)).join('')
    : '<p class="form-mensaje">Sin horarios por la tarde.</p>';

  if (estado.hora && !slots.includes(estado.hora)) {
    estado.hora = null;
  }
}

/**
 * Cruza los horarios generados con la disponibilidad real del terapeuta.
 */
async function verificarDisponibilidad() {
  if (!estado.terapeuta || !estado.fecha) return;

  const token = ++disponibilidadToken;
  const idTerapeuta = estado.terapeuta.idTerapeuta;
  const fecha = estado.fecha;

  try {
    const cupos = await TerapeutaService.obtenerDisponibilidad(
      idTerapeuta,
      fecha,
      estado.servicio?.duracion
    );
    // Si mientras tanto se eligió otro terapeuta/día, esta respuesta ya no sirve.
    if (!respuestaVigente(token, idTerapeuta, fecha)) return;
    estado.cuposDisponibles = new Set(
      (Array.isArray(cupos) ? cupos : []).map((hora) => String(hora).slice(0, 5))
    );
  } catch {
    // Si la API no responde, se mantienen los horarios calculados del local.
    if (!respuestaVigente(token, idTerapeuta, fecha)) return;
    estado.cuposDisponibles = null;
  }

  generarHorarios();
}

function respuestaVigente(token, idTerapeuta, fecha) {
  return token === disponibilidadToken
    && estado.fecha === fecha
    && String(estado.terapeuta?.idTerapeuta) === String(idTerapeuta);
}

function configurarEventos() {
  elementos.listaLocales?.addEventListener('change', (evento) => {
    if (evento.target.name === 'local') seleccionarSucursal(evento.target.value);
  });

  elementos.listaDias?.addEventListener('change', (evento) => {
    if (evento.target.name !== 'dia') return;
    estado.fecha = evento.target.value;
    estado.hora = null;
    verificarDisponibilidad();
    actualizarResumen();
  });

  elementos.listaTerapeutas?.addEventListener('change', (evento) => {
    if (evento.target.name !== 'terapeuta') return;
    estado.terapeuta = estado.terapeutas.find(
      (terapeuta) => String(terapeuta.idTerapeuta) === evento.target.value) || null;
    estado.hora = null;
    verificarDisponibilidad().then(actualizarResumen);
  });

  elementos.listaSalas?.addEventListener('change', (evento) => {
    if (evento.target.name !== 'sala') return;
    estado.sala = estado.salas.find((sala) => String(sala.idSala) === evento.target.value) || null;
    actualizarResumen();
  });

  document.querySelector('.reserva')?.addEventListener('change', (evento) => {
    if (evento.target.name !== 'hora') return;
    estado.hora = evento.target.value;
    actualizarResumen();
  });

  elementos.btnReservar?.addEventListener('click', reservar);
}

function actualizarResumen() {
  if (!elementos.resumen) return;

  const listo = estado.servicio && estado.sucursal && estado.terapeuta
    && estado.sala && estado.fecha && estado.hora;

  if (!listo) {
    elementos.resumen.hidden = true;
    elementos.resumen.innerHTML = '';
    return;
  }

  const inicio = new Date(`${estado.fecha}T${estado.hora}:00`);
  const fin = new Date(inicio.getTime() + Number(estado.servicio.duracion) * 60000);

  elementos.resumen.innerHTML = templates.resumenReservaTemplate({
    servicio: estado.servicio,
    sucursal: estado.sucursal,
    terapeuta: estado.terapeuta,
    sala: estado.sala,
    fecha: estado.fecha,
    hora: estado.hora,
    // Se pasa la hora cruda HH:mm; resumenReservaTemplate la formatea.
    fechaFin: `${String(fin.getHours()).padStart(2, '0')}:${String(fin.getMinutes()).padStart(2, '0')}`
  });
  elementos.resumen.hidden = false;
}

async function reservar() {
  if (!AuthService.isAuthenticated()) {
    const destino = `reserva.html${window.location.search}`;
    window.location.href = `inicio-sesion.html?redirect=${encodeURIComponent(destino)}`;
    return;
  }

  if (!estado.servicio || !estado.sucursal || !estado.terapeuta || !estado.sala || !estado.hora) {
    mostrarEstado('Selecciona local, fecha, hora, terapeuta y sala antes de reservar.', true);
    return;
  }

  const inicio = new Date(`${estado.fecha}T${estado.hora}:00`);
  const fin = new Date(inicio.getTime() + Number(estado.servicio.duracion) * 60000);

  const cita = {
    idServicio: Number(estado.servicio.idServicio),
    idTerapeuta: Number(estado.terapeuta.idTerapeuta),
    idSala: Number(estado.sala.idSala),
    fechaHoraInicio: formatoLocal(inicio),
    fechaHoraFin: formatoLocal(fin)
  };

  elementos.btnReservar.disabled = true;
  elementos.btnReservar.textContent = 'Reservando...';
  mostrarEstado('Creando tu reservación...', false);

  try {
    const respuesta = await CitaService.crearCita(cita);
    const idCita = respuesta?.idCita;

    if (idCita == null) {
      throw new Error('No se pudo obtener el folio de la reservación.');
    }

    sessionStorage.setItem('reservaActual', JSON.stringify({
      ...cita,
      idCita,
      servicio: estado.servicio,
      sucursal: estado.sucursal,
      terapeuta: estado.terapeuta,
      sala: estado.sala
    }));

    window.location.href = `pago.html?idCita=${encodeURIComponent(idCita)}`;
  } catch (error) {
    const mensaje = /no ofrece/i.test(error.message || '')
      ? 'El terapeuta elegido no ofrece este servicio. Selecciona otro.'
      : (error.message || 'No se pudo crear la reservación.');
    mostrarEstado(mensaje, true);
    elementos.btnReservar.disabled = false;
    elementos.btnReservar.textContent = 'Reservar';
  }
}

/** YYYY-MM-DDTHH:mm:ss sin zona, que es lo que espera POST /citas. */
function formatoLocal(fecha) {
  const dos = (numero) => String(numero).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`
    + `T${dos(fecha.getHours())}:${dos(fecha.getMinutes())}:${dos(fecha.getSeconds())}`;
}

function mostrarEstado(texto, esError) {
  if (!elementos.estado) return;
  elementos.estado.textContent = texto;
  elementos.estado.classList.toggle('error', Boolean(esError));
  elementos.estado.hidden = false;
}

function ocultarEstado() {
  if (!elementos.estado) return;
  elementos.estado.textContent = '';
  elementos.estado.classList.remove('error');
  elementos.estado.hidden = true;
}
