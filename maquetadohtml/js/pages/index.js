import ServicioService from '../../../services/ServicioService.js';

const IMAGEN_POR_DEFECTO = 'img/img_servicio_trat_facial.png';

document.addEventListener('DOMContentLoaded', () => {
  cargarServicios();
});

async function cargarServicios() {
  const rejilla = document.getElementById('rejilla-servicios');
  const estado = document.getElementById('estado-servicios');
  if (!rejilla) return;

  mostrarEstado(estado, 'Cargando servicios...', false);

  try {
    const servicios = await ServicioService.obtenerTodos();

    if (!Array.isArray(servicios) || servicios.length === 0) {
      rejilla.innerHTML = '';
      mostrarEstado(estado, 'Aún no hay servicios registrados en el catálogo.', false);
      return;
    }

    ocultarEstado(estado);
    rejilla.innerHTML = '';

    servicios.forEach((servicio) => {
      rejilla.appendChild(crearTarjetaServicio(servicio));
    });
  } catch (error) {
    rejilla.innerHTML = '';
    mostrarEstado(estado, error.message || 'No se pudieron cargar los servicios.', true);
  }
}

function crearTarjetaServicio(servicio) {
  const article = document.createElement('article');
  article.className = 'tratamiento';

  const titulo = document.createElement('h3');
  titulo.className = 'tratamiento-titulo';
  titulo.textContent = servicio.nombre || 'Servicio';

  const img = document.createElement('img');
  img.className = 'tratamiento-img';
  img.src = servicio.urlImagen || IMAGEN_POR_DEFECTO;
  img.alt = servicio.nombre || 'Servicio del spa';
  img.addEventListener('error', () => {
    img.src = IMAGEN_POR_DEFECTO;
  }, { once: true });

  const body = document.createElement('div');
  body.className = 'tratamiento-body';

  const desc = document.createElement('p');
  desc.className = 'tratamiento-desc';
  desc.textContent = servicio.descripcion || 'Tratamiento disponible en el spa.';

  const enlace = document.createElement('a');
  enlace.className = 'btn';
  const idParam = encodeURIComponent(servicio.idServicio ?? '');
  enlace.href = idParam ? `servicio.html?id=${idParam}` : 'buscar-servicios.html';
  enlace.textContent = 'Ver Más';

  body.append(desc, enlace);
  article.append(titulo, img, body);
  return article;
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