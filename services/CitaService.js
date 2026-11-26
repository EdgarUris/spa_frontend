import request from './api.js';

class CitaService {
    // GET /api/citas/mine
    static async obtenerMisCitas() {
        return request('/citas/mine');
    }

    // POST /api/citas -> { idServicio, idTerapeuta, idSala, fechaHoraInicio, fechaHoraFin }
    static async crearCita(cita) {
        return request('/citas', {
            method: 'POST',
            body: cita
        });
    }

    // PATCH /api/citas/{id} (cancelar)
    static async cancelarCita(id) {
        return request(`/citas/${id}`, { method: 'PATCH' });
    }
}

export default CitaService;
