import request from './api.js';

class TerapeutaService {
    // Público: GET /api/terapeutas
    static async obtenerTodos() {
        return request('/terapeutas', { requiresAuth: false });
    }

    // Público: GET /api/terapeutas/{id}/disponibilidad?fecha=...&duracionMinutos=...
    static async obtenerDisponibilidad(idTerapeuta, fecha, duracionMinutos) {
        const params = new URLSearchParams();
        if (fecha) params.set('fecha', fecha);
        if (duracionMinutos != null) params.set('duracionMinutos', duracionMinutos);

        const query = params.toString();
        const endpoint = query
            ? `/terapeutas/${idTerapeuta}/disponibilidad?${query}`
            : `/terapeutas/${idTerapeuta}/disponibilidad`;

        return request(endpoint, { requiresAuth: false });
    }
}

export default TerapeutaService;