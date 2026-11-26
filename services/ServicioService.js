import request from './api.js';

class ServicioService {
    //publico paratodos
    // GET /api/servicios
    static async obtenerTodos() {
        return request('/servicios', { requiresAuth: false });
    }
}

export default ServicioService;
