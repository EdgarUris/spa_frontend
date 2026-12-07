import AuthService from '../../../services/AuthService.js';
import ServicioService from '../../../services/ServicioService.js';

const IMAGEN_POR_DEFECTO = 'img/img_servicio_trat_facial.png';
let todosLosServicios = [];
let categoriaSeleccionada = 'TODAS';

document.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);
  const catInicial = params.get('categoria')?.trim();
  if (catInicial) {
    categoriaSeleccionada = normalizarClave(catInicial);
  }

  configurarMenuSesion();
  cargarCatalogo();
});

function configurarMenuSesion() {
  const itemSesion = document.getElementById('menu-sesion-item');
  if (!itemSesion) return;

  itemSesion.innerHTML = '';

  if (AuthService.isAuthenticated()) {
    const usuario = AuthService.getUser();
    const span = document.createElement('span');
    span.className = 'menu-usuario';
    span.textContent = usuario ? `Hola, ${usuario}` : 'Sesión activa';

    const btnLogout = document.createElement('button');
    btnLogout.type = 'button';
    btnLogout.className = 'btn-salir';
    btnLogout.textContent = 'Cerrar sesión';
    btnLogout.addEventListener('click', () => {
      AuthService.logout();
      window.location.href = 'inicio-sesion.html';
    });

    itemSesion.append(span, btnLogout);
  } else {
    const enlaceLogin = document.createElement('a');
    enlaceLogin.href = 'inicio-sesion.html';
    enlaceLogin.textContent = 'Iniciar sesión';
    itemSesion.appendChild(enlaceLogin);
  }
}

async function cargarCatalogo() {
  const estado = document.getElementById('estado-busqueda');
  const rejilla = document.getElementById('rejilla-busqueda');
  if (!rejilla) return;

  mostrarEstado(estado, 'Cargando servicios...', false);

  try {
    const data = await ServicioService.obtenerTodos();
    todosLosServicios = Array.isArray(data) ? data : [];

    if (todosLosServicios.length === 0) {
      rejilla.innerHTML = '';
      actualizarEncabezadoCategoria(null, []);
      mostrarEstado(estado, 'No hay servicios disponibles por el momento.', false);
      return;
    }

    renderizarCategorias(todosLosServicios);
    aplicarFiltro();
  } catch (error) {
    rejilla.innerHTML = '';
    actualizarEncabezadoCategoria(null, []);
    mostrarEstado(estado, error.message || 'No se pudieron cargar los servicios.', true);
  }
}

function normalizarClave(texto) {
  return String(texto || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function renderizarCategorias(servicios) {
  const barra = document.getElementById('barra-categorias');
  if (!barra) return;

  const mapaCategorias = new Map();
  servicios.forEach((servicio) => {
    const etiqueta = String(servicio.categoria || '').trim();
    if (!etiqueta) return;
    const clave = normalizarClave(etiqueta);
    if (!mapaCategorias.has(clave)) {
      mapaCategorias.set(clave, etiqueta);
    }
  });

  if (categoriaSeleccionada !== 'TODAS' && !mapaCategorias.has(categoriaSeleccionada)) {
    categoriaSeleccionada = 'TODAS';
  }

  barra.innerHTML = '';
  barra.appendChild(crearChipCategoria('TODAS', 'Todas', categoriaSeleccionada === 'TODAS'));

  mapaCategorias.forEach((etiqueta, clave) => {
    barra.appendChild(crearChipCategoria(clave, etiqueta, categoriaSeleccionada === clave));
  });
}

function crearChipCategoria(valorClave, etiquetaTexto, activa) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = activa ? 'cat-chip activa' : 'cat-chip';
  btn.dataset.categoria = valorClave;
  btn.textContent = etiquetaTexto;

  btn.addEventListener('click', () => {
    categoriaSeleccionada = valorClave;
    actualizarChipsActivos();
    aplicarFiltro();
  });

  return btn;
}

function actualizarChipsActivos() {
  const chips = document.querySelectorAll('#barra-categorias .cat-chip');
  chips.forEach((chip) => {
    chip.classList.toggle('activa', chip.dataset.categoria === categoriaSeleccionada);
  });
}

function actualizarEncabezadoCategoria(etiquetaCategoria, serviciosFiltrados) {
  const seccion = document.getElementById('detalle-categoria');
  if (!seccion) return;

  if (!etiquetaCategoria || categoriaSeleccionada === 'TODAS') {
    seccion.hidden = true;
    return;
  }

  const portada = document.getElementById('categoria-portada');
  const cinta = document.getElementById('categoria-cinta');
  const intro = document.getElementById('categoria-intro');
  const subtitulo = document.getElementById('categoria-subtitulo');

  const primerServicio = serviciosFiltrados[0];
  const imgSrc = primerServicio?.urlImagen || IMAGEN_POR_DEFECTO;

  if (portada) {
    portada.src = imgSrc;
    portada.alt = etiquetaCategoria;
    portada.onerror = () => {
      portada.src = IMAGEN_POR_DEFECTO;
    };
  }
  if (cinta) cinta.textContent = etiquetaCategoria;
  if (intro) {
    intro.textContent = `Tratamientos de ${etiquetaCategoria.toLowerCase()} diseñados para tu bienestar y relajación.`;
  }
  if (subtitulo) subtitulo.textContent = 'Servicios de esta categoría';

  seccion.hidden = false;
}

function aplicarFiltro() {
  const rejilla = document.getElementById('rejilla-busqueda');
  const estado = document.getElementById('estado-busqueda');
  if (!rejilla) return;

  const filtrados = categoriaSeleccionada === 'TODAS'
    ? todosLosServicios
    : todosLosServicios.filter((s) => normalizarClave(s.categoria) === categoriaSeleccionada);

  const chipActivo = document.querySelector(`#barra-categorias .cat-chip[data-categoria="${categoriaSeleccionada}"]`);
  const etiquetaCategoria = categoriaSeleccionada === 'TODAS'
    ? null
    : (chipActivo?.textContent?.trim() || filtrados[0]?.categoria || categoriaSeleccionada);

  actualizarEncabezadoCategoria(etiquetaCategoria, filtrados);
  rejilla.innerHTML = '';

  if (filtrados.length === 0) {
    mostrarEstado(estado, 'No hay servicios en esta categoría.', false);
    return;
  }

  ocultarEstado(estado);
  filtrados.forEach((servicio) => {
    rejilla.appendChild(crearTarjetaServicio(servicio));
  });
}

function crearTarjetaServicio(servicio) {
  const article = document.createElement('article');
  article.className = 'tarjeta-servicio';

  const img = document.createElement('img');
  img.className = 'tarjeta-img';
  img.src = servicio.urlImagen || IMAGEN_POR_DEFECTO;
  img.alt = servicio.nombre || 'Servicio del spa';
  img.addEventListener('error', () => {
    img.src = IMAGEN_POR_DEFECTO;
  }, { once: true });

  const spanCategoria = document.createElement('span');
  spanCategoria.className = 'tarjeta-categoria';
  spanCategoria.textContent = servicio.categoria || 'General';

  const titulo = document.createElement('h3');
  titulo.textContent = servicio.nombre || 'Servicio';

  const desc = document.createElement('p');
  desc.className = 'tarjeta-desc';
  desc.textContent = servicio.descripcion || 'Tratamiento disponible en el spa.';

  const meta = document.createElement('div');
  meta.className = 'tarjeta-meta';

  const duracion = document.createElement('span');
  duracion.textContent = servicio.duracion != null ? `${servicio.duracion} min` : 'Duración variable';

  const precio = document.createElement('span');
  precio.textContent = servicio.precio != null ? `$${servicio.precio} mxn` : '';

  meta.append(duracion, precio);

  const acciones = document.createElement('div');
  acciones.className = 'tarjeta-acciones';

  const idParam = encodeURIComponent(servicio.idServicio ?? '');

  const btnVerMas = document.createElement('a');
  btnVerMas.className = 'btn';
  btnVerMas.href = idParam ? `servicio.html?id=${idParam}` : 'servicio.html';
  btnVerMas.textContent = 'Ver más';

  const btnReservar = document.createElement('a');
  btnReservar.className = 'btn btn-outline';
  btnReservar.href = idParam ? `reserva.html?idServicio=${idParam}` : 'reserva.html';
  btnReservar.textContent = 'Reservar';

  acciones.append(btnVerMas, btnReservar);
  article.append(img, spanCategoria, titulo, desc, meta, acciones);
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