import request from './api.js';

class TerapeutaService {
    //publico
    //GET /api/terapeutas
    static async obtenerTodos() {
        return request('/terapeutas', { requiresAuth: false });
    }
}

export default TerapeutaService;
