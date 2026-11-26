import request from './api.js';

class PagoService {
    // GET /api/pago/mine
    static async verMisPagos() {
        return request('/pago/mine');
    }

    // POST /api/pago/cita/{idCita} -> { idMetodoPago }
    static async pagarCita(idCita, idMetodoPago) {
        return request(`/pago/cita/${idCita}`, {
            method: 'POST',
            body: { idMetodoPago }
        });
    }
}

export default PagoService;
