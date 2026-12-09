export const BASE_URL = "http://localhost:8080/api";

/**
 * todos los request son lo mismo se me hace mas 
 * facil tener una funcion request y solo pasar el path y las options
 */
export async function request(path, options = {}) {
    const { method = 'GET', body, requiresAuth = true } = options;

    // Content-Type solo se envía si hay cuerpo; en GET/PATCH sin body
    // provoca un preflight CORS innecesario.
    const headers = body !== undefined ? { 'Content-Type': 'application/json' } : {};

    //las rutas protegidas necesitan el token guardado del inicio sesion
    if (requiresAuth) {
        const token = localStorage.getItem('token');
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
    }

    const response = await fetch(`${BASE_URL}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
    });

    //si algunas respuestas no traen cuerpo (por ejemplo un 204)
    const data = await response.json().catch(() => null);

    //atrapar errores de la peticion
    if (!response.ok) {
        if (response.status === 401 && requiresAuth) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
        }

        // `detalles` puede venir como array, string u objeto según el backend.
        const detalles = Array.isArray(data?.detalles)
            ? data.detalles.join(', ')
            : (data?.detalles != null ? String(data.detalles) : '');

        const errorMsg = detalles
            || data?.mensaje
            || data?.error
            || `Ocurrió un error al procesar la solicitud (${response.status})`;
        throw new Error(errorMsg);
    }

    return data;
}

export default request;
