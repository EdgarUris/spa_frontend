# Services (front end)

Clients JS para consumir la API REST de Spa.
URL base: `http://localhost:8080/api` (definida en `api.js`).

## Uso

```js
import AuthService, { CitaService, ServicioService } from './services/index.js';

await AuthService.login('usuario', 'Password1!'); // guarda token y user en localStorage

const servicios = await ServicioService.obtenerTodos();
const citas = await CitaService.obtenerMisCitas();
```

## Services y endpoints

| Service | Metodos | Endpoint |
|---|---|---|
| `AuthService` | `login`, `logout`, `isAuthenticated`, `getUser`, `getToken` | `POST /auth/login` |
| `UsuarioService` | `registrar`, `obtenerPorId` | `POST /usuario`, `GET /usuario/{id}` |
| `TerapeutaService` | `obtenerTodos` | `GET /terapeutas` |
| `SucursalService` | `obtenerTodas` | `GET /sucursales` |
| `ServicioService` | `obtenerTodos` | `GET /servicios` |
| `SalaService` | `obtenerTodas`, `obtenerPorId`, `obtenerPorSucursal`, `obtenerActivasPorSucursal` | `GET /salas...` |
| `CitaService` | `obtenerMisCitas`, `crearCita`, `cancelarCita` | `GET/POST /citas`, `PATCH /citas/{id}` |
| `PagoService` | `verMisPagos`, `pagarCita` | `GET /pago/mine`, `POST /pago/cita/{idCita}` |

`api.js` agrega automáticamente el header `Authorization: Bearer <token>` en las rutas
protegidas y lanza un `Error` con los `detalles`/`mensaje` del `ErrorDTO` del backend
cuando la petición falla. Las rutas públicas (`login`, registro de usuario y los GET de
servicios, sucursales y terapeutas) no envían el token.
