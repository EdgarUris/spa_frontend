/**
 * ============================================================
 *  templates.js — HTML reutilizable del spa
 * ============================================================
 * Funciones puras que devuelven strings HTML. Los controladores
 * (js/pages/*.js) se encargan de inyectarlos en el DOM.
 *
 * Convención: escapar siempre el texto que viene de la API.
 */

const IMAGEN_POR_DEFECTO = 'img/img_servicio_trat_facial.png';

const DIAS_SEMANA = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];

export function escaparHtml(valor) {
  return String(valor ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Botón de sesión del header: Registrarse si no hay sesión,
 * Mi perfil si el usuario ya inició sesión. Va dentro del slot
 * #header-auth del topbar (ver js/core/header.js).
 */
export function botonAuthHeaderTemplate(autenticado) {
  return autenticado
    ? '<a href="mi-perfil.html" class="btn btn-header-auth">Mi perfil</a>'
    : '<a href="registro.html" class="btn btn-header-auth">Registrarse</a>';
}

/**
 * Tarjeta de servicio reutilizable (catálogo / resultados de búsqueda).
 */
export function tarjetaServicioTemplate(servicio, opciones = {}) {
  const {
    imagenPorDefecto = IMAGEN_POR_DEFECTO,
    href = `servicio.html?id=${encodeURIComponent(servicio?.idServicio ?? '')}`,
    includeReservar = false
  } = opciones;

  const nombre = escaparHtml(servicio?.nombre || 'Servicio');
  const categoria = escaparHtml(servicio?.categoria || 'General');
  const descripcion = escaparHtml(servicio?.descripcion || 'Tratamiento disponible en el spa.');
  const duracion = servicio?.duracion != null ? `${escaparHtml(servicio.duracion)} min` : 'Duración variable';
  const precio = servicio?.precio != null ? `$${escaparHtml(servicio.precio)} mxn` : '';
  const imagen = escaparHtml(servicio?.urlImagen || imagenPorDefecto);

  const botonReservar = includeReservar
    ? `<a href="reserva.html?idServicio=${encodeURIComponent(servicio?.idServicio ?? '')}" class="btn btn-outline">Reservar</a>`
    : '';

  return `
    <article class="tarjeta-servicio">
      <img src="${imagen}" alt="${nombre}" class="tarjeta-img" onerror="this.src='${imagenPorDefecto}'">
      <span class="tarjeta-categoria">${categoria}</span>
      <h3>${nombre}</h3>
      <p class="tarjeta-desc">${descripcion}</p>
      <div class="tarjeta-meta"><span>${duracion}</span>${precio ? `<span>${precio}</span>` : ''}</div>
      <div class="tarjeta-acciones">
        <a href="${escaparHtml(href)}" class="btn">Ver más</a>
        ${botonReservar}
      </div>
    </article>`;
}

/**
 * Opción de local (sucursal). value = idSucursal real de la API.
 */
export function opcionLocalTemplate(sucursal, indice, seleccionado = false) {
  const id = sucursal?.idSucursal;
  const nombre = escaparHtml(sucursal?.nombre || `Local ${indice + 1}`);
  const direccion = [sucursal?.direccion, sucursal?.colonia].filter(Boolean).join(', ');
  const horario = sucursal?.horaApertura && sucursal?.horaCierre
    ? `${escaparHtml(sucursal.horaApertura)} - ${escaparHtml(sucursal.horaCierre)}`
    : '';

  return `
    <input type="radio" name="local" id="local-${escaparHtml(id)}" class="radio-input" value="${escaparHtml(id)}" ${seleccionado ? 'checked' : ''}>
    <label for="local-${escaparHtml(id)}" class="opcion">
      <span class="punto"></span>
      <span class="opcion-nombre">${nombre}</span>
      ${direccion || horario ? `<span class="opcion-meta">${escaparHtml(direccion)}${direccion && horario ? '<br>' : ''}${horario}</span>` : ''}
    </label>`;
}

/**
 * Modal de confirmación reutilizable (mis-reservaciones, etc.).
 * El controlador decide qué hacer con #modal-btn-confirmar
 * y #modal-btn-volver; un clic en el overlay también cierra.
 */
export function modalConfirmacionTemplate({
  titulo = 'Confirmar',
  mensaje = '',
  textoConfirmar = 'Confirmar',
  textoCancelar = 'Volver'
} = {}) {
  return `
    <div class="modal-overlay">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-titulo" aria-describedby="modal-mensaje">
        <h2 class="modal-titulo" id="modal-titulo">${escaparHtml(titulo)}</h2>
        <p class="modal-mensaje" id="modal-mensaje">${escaparHtml(mensaje)}</p>
        <div class="modal-acciones">
          <button type="button" class="btn btn-outline" id="modal-btn-volver">${escaparHtml(textoCancelar)}</button>
          <button type="button" class="btn-grande btn-modal-confirmar" id="modal-btn-confirmar">${escaparHtml(textoConfirmar)}</button>
        </div>
      </div>
    </div>`;
}

/**
 * Día seleccionable del calendario. value = YYYY-MM-DD.
 */
export function diaTemplate(fecha, indice, seleccionado = false) {
  const valor = formatoFecha(fecha);
  const dia = DIAS_SEMANA[fecha.getDay()];
  const numero = String(fecha.getDate()).padStart(2, '0');

  return `
    <input type="radio" name="dia" id="dia-${indice}" class="radio-input" value="${valor}" ${seleccionado ? 'checked' : ''}>
    <label for="dia-${indice}" class="cal-dia">${dia}<br>${numero}</label>`;
}

/**
 * Botón de hora de inicio de una cita. value = HH:mm (24 horas).
 */
export function slotTemplate(hora, indice, seleccionado = false) {
  return `
    <input type="radio" name="hora" id="hora-${indice}" class="radio-input" value="${escaparHtml(hora)}" ${seleccionado ? 'checked' : ''}>
    <label for="hora-${indice}" class="slot hora-pill">${escaparHtml(formatearHora12(hora))}</label>`;
}

/**
 * Especialidades de un terapeuta como lista de textos.
 * La API las devuelve en `especialidades` como nombres de servicios
 * (p. ej. "Masaje relajante"); se toleran objetos con nombre si cambian.
 */
export function especialidadesDeTerapeuta(terapeuta) {
  const textos = [];
  const agregar = (valor) => {
    if (Array.isArray(valor)) {
      valor.forEach(agregar);
    } else if (valor && typeof valor === 'object') {
      const texto = valor.nombre || valor.nombreEspecialidad || valor.categoria || valor.servicio;
      if (texto) textos.push(String(texto));
    } else if (valor) {
      textos.push(String(valor));
    }
  };

  agregar(terapeuta?.especialidades);
  agregar(terapeuta?.especialidad);
  return textos;
}

/**
 * Opción de terapeuta. Muestra sus especialidades (servicios que ofrece);
 * si no trae ninguna, se muestra la categoría del servicio como referencia.
 */
export function opcionTerapeutaTemplate(terapeuta, indice, categoriaServicio = '', seleccionado = false) {
  const id = terapeuta?.idTerapeuta;
  const nombre = escaparHtml(terapeuta?.nombre || `Terapeuta ${indice + 1}`);
  const especialidad = especialidadesDeTerapeuta(terapeuta).join(', ')
    || (categoriaServicio ? `Disponible para ${categoriaServicio}` : '');
  const inicial = nombre.charAt(0).toUpperCase() || 'T';

  return `
    <input type="radio" name="terapeuta" id="terapeuta-${escaparHtml(id)}" class="radio-input" value="${escaparHtml(id)}" ${seleccionado ? 'checked' : ''}>
    <label for="terapeuta-${escaparHtml(id)}" class="opcion">
      <span class="punto"></span>
      <span class="terapeuta-avatar">${escaparHtml(inicial)}</span>
      <span class="opcion-nombre">${nombre}</span>
      ${especialidad ? `<span class="opcion-meta">${escaparHtml(especialidad)}</span>` : ''}
    </label>`;
}

/**
 * Opción de sala del local elegido. value = idSala real de la API.
 */
export function opcionSalaTemplate(sala, indice, seleccionado = false) {
  const id = sala?.idSala;
  const numero = escaparHtml(sala?.numeroSala || `Sala ${indice + 1}`);

  return `
    <input type="radio" name="sala" id="sala-${escaparHtml(id)}" class="radio-input" value="${escaparHtml(id)}" ${seleccionado ? 'checked' : ''}>
    <label for="sala-${escaparHtml(id)}" class="opcion">
      <span class="punto"></span>
      <span class="opcion-nombre">${numero}</span>
      <span class="opcion-meta">Sala disponible</span>
    </label>`;
}

/**
 * Tarjeta de resumen para pago.html (clases .resumen-card existentes).
 * Acepta el borrador de reserva ({ servicio, sucursal, terapeuta, sala,
 * fechaHoraInicio, fechaHoraFin }) o una cita de la API ya normalizada
 * por el controlador con los mismos campos.
 */
export function tarjetaPagoTemplate({ servicio, sucursal, terapeuta, sala, fechaHoraInicio, fechaHoraFin }) {
  const inicio = fechaHoraInicio ? new Date(fechaHoraInicio) : null;
  const fin = fechaHoraFin ? new Date(fechaHoraFin) : null;
  const fechaValida = inicio && !Number.isNaN(inicio.getTime());

  const diaTexto = fechaValida ? DIAS_SEMANA[inicio.getDay()] : '--';
  const diaNum = fechaValida ? String(inicio.getDate()).padStart(2, '0') : '--';

  const rangoHora = fechaValida
    ? `${formatearHora12(`${String(inicio.getHours()).padStart(2, '0')}:${String(inicio.getMinutes()).padStart(2, '0')}`)}`
      + (fin && !Number.isNaN(fin.getTime())
        ? ` - ${formatearHora12(`${String(fin.getHours()).padStart(2, '0')}:${String(fin.getMinutes()).padStart(2, '0')}`)}`
        : '')
    : '';

  const precio = servicio?.precio != null ? `$${escaparHtml(servicio.precio)} mxn` : '';
  const duracion = servicio?.duracion != null ? `${escaparHtml(servicio.duracion)}min` : '';
  const salaTexto = sala?.numeroSala ? `Sala ${escaparHtml(sala.numeroSala)}` : '';

  const lineasInfo = [
    escaparHtml(sucursal?.nombre || ''),
    salaTexto,
    escaparHtml(rangoHora),
    precio,
    duracion
  ].filter(Boolean);

  return `
    <div class="resumen-card resumen-amplio">
      <div class="fecha-badge">${diaTexto}<br>${diaNum}</div>
      <div class="resumen-tipo">
        <strong>${escaparHtml(servicio?.categoria || 'Servicio')}</strong>
        ${escaparHtml(servicio?.nombre || 'Tratamiento')}
        ${terapeuta?.nombre ? `<br>${escaparHtml(terapeuta.nombre)}` : ''}
      </div>
      <div class="resumen-info">${lineasInfo.join('<br>')}</div>
    </div>`;
}

/**
 * Resumen de la cita antes de enviarla.
 */
export function resumenReservaTemplate({ servicio, sucursal, terapeuta, sala, fecha, hora, fechaFin }) {
  const lineas = [
    ['Servicio', servicio?.nombre],
    ['Local', sucursal?.nombre],
    ['Terapeuta', terapeuta?.nombre],
    ['Sala', sala?.numeroSala],
    ['Fecha', fecha],
    ['Hora', hora ? `${formatearHora12(hora)} · ${servicio?.duracion ?? '?'} min` : ''],
    ['Costo', servicio?.precio != null ? `$${servicio.precio} mxn` : ''],
    ['Termina', fechaFin ? formatearHora12(fechaFin) : '']
  ].filter(([, valor]) => valor != null && valor !== '');

  return `
    <h3 class="cita-titulo">Resumen de tu cita</h3>
    <p>${lineas.map(([etiqueta, valor]) => `<strong>${escaparHtml(etiqueta)}:</strong> ${escaparHtml(valor)}`).join('<br>')}</p>`;
}

/** YYYY-MM-DD en hora local (sin zona), que es lo que espera el backend. */
export function formatoFecha(fecha) {
  const dia = String(fecha.getDate()).padStart(2, '0');
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

/** "09:00" -> "9:00am"; "13:30" -> "1:30pm". */
export function formatearHora12(hora) {
  const valor = String(hora ?? '').slice(0, 5);
  const [horasTexto, minutos = '00'] = valor.split(':');
  let horas = Number(horasTexto);
  if (Number.isNaN(horas)) return valor;
  const sufijo = horas >= 12 ? 'pm' : 'am';
  if (horas === 0) horas = 12;
  else if (horas > 12) horas -= 12;
  return `${horas}:${String(minutos).padStart(2, '0')}${sufijo}`;
}

/** "09:00" -> 540 (minutos desde medianoche). */
export function minutosDesdeHora(hora) {
  const [h, m] = String(hora ?? '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

/** 540 -> "09:00". */
export function horaDesdeMinutos(minutos) {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
