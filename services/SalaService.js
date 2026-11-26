import request from './api.js';

class SalaService {
    // GET /api/salas
    static async obtenerTodas() {
        return request('/salas');
    }

    // GET /api/salas/{id}
    static async obtenerPorId(id) {
        return request(`/salas/${id}`);
    }

    // GET /api/salas/sucursal/{idSucursal}
    static async obtenerPorSucursal(idSucursal) {
        return request(`/salas/sucursal/${idSucursal}`);
    }

    // GET /api/salas/sucursal/{idSucursal}/activas
    static async obtenerActivasPorSucursal(idSucursal) {
        return request(`/salas/sucursal/${idSucursal}/activas`);
    }
}

export default SalaService;
