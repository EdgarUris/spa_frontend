import request from './api.js';

class AuthService {
    // POST /api/auth/login -> { token }
    static async login(username, password) {
        const data = await request('/auth/login', {
            method: 'POST',
            body: { username, password },
            requiresAuth: false
        });

        // Guardar en el localStorage token y username
        if (data?.token) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', username);
        } else {
            throw new Error('No se recibió el token de sesión');
        }

        return { username, token: data.token };
    }

    // Cerrar sesion: borrar los datos guardados
    static logout() {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
    }

    static isAuthenticated() {
        return Boolean(localStorage.getItem('token'));
    }

    static getUser() {
        return localStorage.getItem('user');
    }

    static getToken() {
        return localStorage.getItem('token');
    }
}

export default AuthService;
