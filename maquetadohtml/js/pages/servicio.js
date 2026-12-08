import ServicioService from '../../../services/ServicioService.js';

const IMAGEN_POR_DEFECTO = 'img/img_servicio_trat_facial.png';

document.addEventListener('DOMContentLoaded', () => {
  cargarDetalleServicio();
});

async function cargarDetalleServicio() {
  const estado = document.getElementById('estado-servicio');
  const params = new URLSearchParams(window.location.search);
  const idParam = params.get('id')?.trim();

  if (!idParam) {
    mostrarServicioNoDisponible(estado, 'No se especificó un servicio. Elige uno desde el catálogo.', false);
    return;
  }

  mostrarEstado(estado, 'Cargando detalle del servicio...', false);

  try {
    const lista = await ServicioService.obtenerTodos();
    const servicios = Array.isArray(lista) ? lista : [];
    const servicio = servicios.find((item) => String(item.idServicio) === String(idParam));

    if (!servicio) {
      mostrarServicioNoDisponible(estado, 'No se encontró el servicio solicitado.', true);
      return;
    }

    pintarServicio(servicio);
    ocultarEstado(estado);
  } catch (error) {
    mostrarServicioNoDisponible(
      estado, error.message || 'No se pudo cargar el detalle del servicio.', true);
  }
}

/**
 * Sin servicio válido no se deja contenido de ejemplo: se limpia el
 * detalle y el botón lleva al catálogo, nunca a una reserva sin id.
 */
function mostrarServicioNoDisponible(estadoEl, texto, esError) {
  const porId = (id) => document.getElementById(id);

  if (porId('servicio-categoria')) porId('servicio-categoria').textContent = 'Nuestro catálogo';
  if (porId('servicio-titulo')) porId('servicio-titulo').textContent = 'Servicio no disponible';
  if (porId('servicio-desc')) {
    porId('servicio-desc').textContent = 'Elige un servicio desde el catálogo para ver su detalle y reservar.';
  }
  if (porId('servicio-duracion')) porId('servicio-duracion').textContent = '-';
  if (porId('servicio-precio')) porId('servicio-precio').textContent = '-';

  const boton = porId('btn-ir-reserva');
  if (boton) {
    boton.href = 'buscar-servicios.html';
    boton.textContent = 'Ver servicios';
  }

  mostrarEstado(estadoEl, texto, esError);
}

function pintarServicio(servicio) {
  const idServicio = servicio.idServicio;
  const hrefReserva = `reserva.html?idServicio=${encodeURIComponent(idServicio ?? '')}`;

  // La reserva lee el id solo del query param (?idServicio=).
  document.getElementById('btn-ir-reserva')?.setAttribute('href', hrefReserva);

  const categoriaEl = document.getElementById('servicio-categoria');
  const tituloEl = document.getElementById('servicio-titulo');
  const descEl = document.getElementById('servicio-desc');
  const duracionEl = document.getElementById('servicio-duracion');
  const precioEl = document.getElementById('servicio-precio');
  const imgEl = document.getElementById('servicio-img');

  const nombre = servicio.nombre || 'Servicio';
  const categoria = servicio.categoria || 'Servicio';

  document.title = `Spa Sewa Ta'a - ${nombre}`;

  if (categoriaEl) categoriaEl.textContent = categoria;
  if (tituloEl) tituloEl.textContent = nombre;
  if (descEl) {
    descEl.textContent = servicio.descripcion || 'Tratamiento disponible en Spa Sewa Ta\'a.';
  }
  if (duracionEl) {
    duracionEl.textContent = servicio.duracion != null ? `${servicio.duracion} minutos` : 'Duración variable';
  }
  if (precioEl) {
    precioEl.textContent = servicio.precio != null ? `$${servicio.precio} mxn` : 'Consultar';
  }
  if (imgEl) {
    imgEl.src = servicio.urlImagen || IMAGEN_POR_DEFECTO;
    imgEl.alt = nombre;
    imgEl.addEventListener('error', () => {
      imgEl.src = IMAGEN_POR_DEFECTO;
    }, { once: true });
  }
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