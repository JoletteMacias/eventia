# Esquema de pruebas de Eventia v1.0.0

| Tipo | Herramienta | Archivos | Resultado |
|---|---|---|---|
| Unitarias (API) | PHPUnit | `backend/tests/Unit` | 27 pruebas: JWT (vigencia 8 h, firma, alg none), contraseñas, limpieza XSS, validación, vigencia de invitaciones, teléfonos Twilio, tipo real de archivos, horarios empalmados, Google Calendar/.ics, firma de Amazon S3 comparada con los ejemplos oficiales de AWS, firma del webhook de Stripe y plan de $250 |
| Integración (API) | PHPUnit | `backend/tests/Integracion` | 5 pruebas contra la API encendida (login, 401, 404) |
| Integración y seguridad | Postman / Newman | `docs/Eventia_API_v1.postman_collection.json` | 51 peticiones, 68 verificaciones (la carpeta 8 requiere `datos_prueba.sql`) |
| Unitarias (app) | Jasmine + Karma | `frontend/src/app/core/*.spec.ts` | 28 pruebas: total gastado, porcentaje y alertas del presupuesto, actividades empalmadas, días restantes, Interceptor, sesión JWT y Guards por rol. Cobertura ≈ 78 % (meta 70 %) |
| Extremo a extremo | Cypress | `frontend/cypress/e2e/*.cy.ts` | Contraseña incorrecta, Guard, crear evento, invitar, confirmar desde la invitación pública; buscar proveedor, pedir cotización y responderla como proveedor |
| En dispositivo | Emulador / teléfono | — | Push, mapa, permisos y pantallas (manual) |
| Aceptación | Sprint Review | — | El organizador completa las tareas sin ayuda (manual) |

## Cómo correrlas

### PHPUnit
```bash
cd backend
composer install
vendor/bin/phpunit --testsuite Unitarias
# Integración (con XAMPP encendido):
EVENTIA_API_URL=http://localhost:8081/eventia/backend/index.php/api/v1 vendor/bin/phpunit --testsuite Integracion
```
En Windows (CMD): `set EVENTIA_API_URL=http://localhost:8081/eventia/backend/index.php/api/v1` y luego `vendor\bin\phpunit`.

### Postman
1. Importa `docs/Eventia_API_v1.postman_collection.json`.
2. Revisa la variable `api` de la colección.
3. Usa **Run collection** (en orden). Importa antes `database/eventia.sql` para partir de los datos demo.
- Línea de comandos: `npx newman run docs/Eventia_API_v1.postman_collection.json`

### Jasmine / Karma
```bash
cd frontend
npm test              # abre Chrome y vuelve a correr al guardar
npm run test:ci       # una sola vez, sin ventana, con reporte de cobertura en coverage/
```

### Cypress
Con la API (XAMPP) y la app (`npm start`) encendidas y la base con el usuario demo:
```bash
cd frontend
npm run e2e           # sin ventana
npm run e2e:abrir     # con la interfaz de Cypress
```

## Pruebas de seguridad incluidas
| Caso | Esperado | Dónde |
|---|---|---|
| Petición sin token | 401 | Postman, PHPUnit integración |
| Token alterado o firmado con otra clave / `alg: none` | 401 | Postman, PHPUnit unitarias |
| JWT después de cerrar sesión | 401 | Postman |
| Evento o invitado de otro organizador | 404 (y queda en `logs/seguridad.log`) | Postman |
| Inyección SQL en el login | 401/422, sin acceso | Postman |
| `<script>` en mensajes y nombres | Se elimina | Postman, PHPUnit |
| Token de invitación inventado, reemplazado o vencido | 404 / 410 | Postman, Cypress |
| 6 intentos fallidos de login | 429 durante 15 min | Postman |
| Archivo ejecutable renombrado como imagen | 415 | PHPUnit |
| URL de archivo con firma alterada o vencida | 403 | Prueba manual / registro en bitácora |
| Organizador entra al panel del proveedor (o al revés) | 403 en la API / redirección en la app | Postman, Jasmine, Cypress |
| Reseñar sin haber pedido cotización | 403 | Postman |
| Aceptar una cotización sin respuesta | 409 | Postman |
| Webhook de Stripe sin firma válida | 400 | Postman, PHPUnit |
