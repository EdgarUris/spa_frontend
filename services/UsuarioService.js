import request from './api.js';

class UsuarioService {
    //el register es publico
    
    //POST /api/usuario { username, email, password }
    static async registrar(usuario) {
        return request('/usuarios', {
            method: 'POST',
            body: usuario,
            requiresAuth: false
        });
    }

    //GET /api/usuario/{id}
    static async obtenerPorId(id) {
        return request(`/usuarios/${id}`);
    }
}

export default UsuarioService;
