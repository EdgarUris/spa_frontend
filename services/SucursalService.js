import request from './api.js';

class SucursalService {
    //publico para todos
    // GET /api/sucursales
    static async obtenerTodas() {
        return request('/sucursales', { requiresAuth: false });
    }
}

export default SucursalService;
