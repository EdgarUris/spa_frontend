import request from './api.js';

class PagoService {
    // GET /api/pago/mine
    static async verMisPagos() {
        return request('/pagos/mine');
    }

    // POST /api/pago/cita/{idCita} -> { idMetodoPago }
    static async pagarCita(idCita, idMetodoPago) {
        return request(`/pagos/cita/${idCita}`, {
            method: 'POST',
            body: { idMetodoPago }
        });
    }
}

export default PagoService;
