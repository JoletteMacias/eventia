# Eventia v1.0.0

Aplicación móvil multiplataforma (Android, iOS y web) tipo red social para eventos en Aguascalientes:
- **Organizadores** planean su evento (invitados, presupuesto, tareas, cronograma, invitaciones) y **buscan, comparan y contratan proveedores** en el directorio sin salir de la app.
- **Proveedores** (fotógrafos, banquetes, salones, música…) publican su perfil con servicios, fotos y precios, reciben solicitudes de cotización y pagan **$250 al mes** para aparecer destacados.

| Capa | Tecnología |
|---|---|
| App | Ionic 8 + Angular 19 (standalone) + Capacitor 7 |
| API | PHP 8.2+ sin framework, PDO con consultas preparadas, ruta versionada `/api/v1` |
| Base de datos | MySQL 8 / MariaDB (XAMPP) |
| APIs de terceros | Geoapify + OpenStreetMap (Leaflet) · OpenWeather · Brevo · Twilio · Google Calendar · Stripe |
| Nube | Firebase Cloud Messaging · Cloudinary · AWS (EC2/Lightsail + RDS + S3) |

```
eventia/
├── database/
│   ├── eventia.sql              Instalación NUEVA (borra la base y crea datos demo)
│   ├── migracion_sprint1.sql    Sprint 0 → Sprint 1
│   ├── migracion_v1.sql         Sprint 1 → v1.0.0 (conserva tus datos)
│   ├── migracion_directorio.sql Agrega el directorio de proveedores (después de migracion_v1)
│   ├── migracion_apis.sql       id del lugar (Geoapify) y logo del proveedor (después de migracion_directorio)
│   └── datos_prueba.sql         Eventos y 10 proveedores ficticios para probar y presentar
├── backend/                     API PHP
│   ├── index.php                Front controller: CORS, cabeceras de seguridad y tabla de rutas
│   ├── config.php               Lee la configuración de .env
│   ├── .env.example             Plantilla de variables (copiar como .env)
│   ├── core/                    bootstrap, env, JWT, helpers (validación, sesión), CRUD genérico
│   ├── controllers/             auth, eventos, invitacion, envios, archivos, dispositivos, notificaciones,
│   │                            directorio (organizador) y proveedor (panel del proveedor)
│   ├── services/                FCM, Twilio, Correo (Brevo/SMTP), Clima (OpenWeather), Almacenamiento (local/S3/Cloudinary), Conflictos, Calendario,
│   │                            Notificador (Factory), PagosService (Stripe)
│   ├── cron/                    recordatorios.php (alertas cada hora) y respaldo.php (respaldo diario)
│   ├── tests/                   PHPUnit: Unit/ e Integracion/
│   ├── logs/  uploads/          Bitácora de seguridad, envíos simulados y archivos locales (sin acceso web)
│   └── composer.json, phpunit.xml
├── frontend/                    App Ionic
│   ├── src/app/core/            Servicios (Auth, Api, Push, Mapas, AlmacenamientoSeguro), Guard, Interceptor, utilidades
│   ├── src/app/components/      Formulario de evento, selector de ubicación (Google Maps), mapa
│   ├── src/app/pages/           login, registro, eventos, evento-detalle (+ secciones), directorio, solicitudes,
│   │                            proveedor (panel), notificaciones, perfil, invitacion
│   ├── android/                 Proyecto Android (appId com.eventia.app, API 23–35)
│   ├── cypress/                 Pruebas extremo a extremo
│   └── capacitor.config.ts, karma.conf.js
└── docs/
    ├── CONFIGURAR_SERVICIOS.md  Claves de Google Maps, Firebase, Twilio, correo, S3 y despliegue en AWS
    ├── PRUEBAS.md               Cómo correr cada tipo de prueba y resultados
    └── Eventia_API_v1.postman_collection.json
```

## Instalación en XAMPP (Apache en el puerto 8081)

### 1. Base de datos
- **Instalación nueva:** phpMyAdmin → Importar → `database/eventia.sql`. Crea la base `eventia` con el usuario demo `demo@eventia.com` / `demo1234`.
- **Ya tienes datos del Sprint 1:** respalda la base y ejecuta, una vez cada uno y en este orden, `database/migracion_v1.sql` y `database/migracion_directorio.sql`. No importes `eventia.sql` porque borra la base. Al migrar, todos tienen que volver a iniciar sesión (las sesiones ahora son JWT).
- **Ya ejecutaste `migracion_v1.sql`:** solo falta `database/migracion_directorio.sql`.
- **Ya tienes el directorio:** ejecuta `database/migracion_apis.sql` (agrega el id del lugar y el logo del proveedor).
- **Datos de prueba (recomendado para presentar):** importa `database/datos_prueba.sql`. Agrega 5 eventos y llena el directorio con 10 proveedores, reseñas y cotizaciones.

| Cuenta de prueba | Correo | Contraseña |
|---|---|---|
| Organizador | `demo@eventia.com` | `demo1234` |
| Proveedor (Lente Dorado Fotografía, destacado) | `proveedor@eventia.com` | `demo1234` |
| Otros proveedores y organizadores | ver `datos_prueba.sql` | `demo1234` |

### 2. API
1. Copia la carpeta del proyecto para que quede `C:\xampp\htdocs\eventia\backend\index.php`.
2. En `backend/` copia `.env.example` como `.env` (el ZIP ya trae un `.env` de desarrollo con una clave JWT generada). Si tu MySQL tiene contraseña, ponla en `DB_PASS`.
3. Verifica en `C:\xampp\php\php.ini` que estén activas `extension=curl`, `extension=openssl`, `extension=mbstring` y `extension=pdo_mysql`.
4. Prueba en el navegador: `http://localhost:8081/eventia/backend/index.php/api/v1` → `{"api":"Eventia","version":"1.0.0",...}`

### 3. App
```bash
cd frontend
npm install
npm start            # http://localhost:4200
```
La URL de la API y la clave de Geoapify están en `src/environments/environment.ts`. Sin clave el mapa de OpenStreetMap funciona igual, solo sin sugerencias mientras escribes.

### 4. Android
```bash
cd frontend
npm run android      # compila, sincroniza y abre Android Studio
```
- El APK usa `environment.prod.ts`: en el emulador la API es `http://10.0.2.2:8081/...`; en un celular real pon la IP de tu compu (y agrégala a `CORS_ORIGINS` si usas el navegador).
- Para notificaciones push copia tu `google-services.json` de Firebase en `frontend/android/app/` (ver `docs/CONFIGURAR_SERVICIOS.md`).

### 5. Tareas programadas
- `php backend/cron/recordatorios.php` cada hora: tareas por vencer, pagos próximos, eventos próximos, conflictos de horario (con push) y recordatorio por SMS/correo a los invitados confirmados un día antes.
- `php backend/cron/respaldo.php` una vez al día: respaldo de la base con rotación.
- En Windows se programan con el Programador de tareas (`C:\xampp\php\php.exe` + ruta del script); en AWS con `crontab`.

## APIs externas en “modo simulación”
Si una clave no está en `.env`, la función **no falla**: el envío se registra en `backend/logs/envios.log` y la app avisa “Envío simulado”. Así se puede probar y presentar todo sin cuentas de pago. Al agregar las claves, se usa el servicio real sin cambiar código.

| Función | Servicio | Variables en `.env` / environment |
|---|---|---|
| Notificaciones push | Firebase Cloud Messaging (HTTP v1) | `FCM_CREDENCIALES`, `FCM_PROJECT_ID` + `google-services.json` |
| Mapa y autocompletado del lugar | **OpenStreetMap** (Leaflet) + **Geoapify** (autocompletado, búsqueda y dirección de un punto) | `geoapifyApiKey` (frontend) |
| Clima del día del evento | OpenWeather (pronóstico 5 días) | `OPENWEATHER_API_KEY` |
| Correo de invitaciones y recordatorios | **Brevo** (API transaccional); SMTP como alternativa | `BREVO_API_KEY`, `BREVO_REMITENTE` |
| Portada del evento, logo y fotos del proveedor | **Cloudinary** (subida firmada + transformaciones) | `CLOUDINARY_URL` |
| SMS de invitación y recordatorio | Twilio | `TWILIO_SID`, `TWILIO_TOKEN`, `TWILIO_FROM` |
| Correo (alternativa a Brevo) | SMTP (Gmail, Outlook, SES…) | `MAIL_*` |
| Comprobantes de pago (privados) | Amazon S3 (firma SigV4) | `ALMACENAMIENTO=s3`, `AWS_*` |
| Cronograma al calendario | Google Calendar (enlace de evento + archivo .ics) | — |
| Cobro del plan de $250 del proveedor | Stripe Checkout + webhook firmado | `STRIPE_SECRET`, `STRIPE_WEBHOOK_SECRET`, `URL_APP` |

## Módulos

| Módulo | Qué hace |
|---|---|
| Cuentas | Registro como **organizador o proveedor**, aviso de privacidad, login con JWT de 8 h, límite de intentos, cambio de contraseña, perfil |
| **Directorio** (organizador) | Buscar proveedores por servicio, texto y precio; ordenar por recomendados, calificación, precio o cercanía al evento; destacados primero |
| **Perfil del proveedor** | Fotos, descripción, servicios con precio por evento/persona/hora/pieza, contacto, mapa y reseñas |
| **Cotizaciones** | El organizador pide cotización desde la app (ligada a su evento); el proveedor responde con monto; al aceptarla se agrega como proveedor contratado del evento; después puede dejar reseña |
| **Panel del proveedor** | Perfil y publicación, servicios, galería (hasta 8 fotos), solicitudes por responder, estadísticas de visitas y solicitudes de 6 meses, plan de $250 con historial de pagos |
| Eventos | Alta/edición/borrado, tipo, estado, buscador, filtros, **ubicación en Google Maps**, **imagen de la invitación**, aviso de **eventos el mismo día** |
| Resumen | Días restantes, confirmados, presupuesto usado, tareas, gastos por categoría, mapa y botón a Google Calendar |
| Invitados | Filtros por estado, acompañantes, **envío por correo o SMS** (individual o a todos los pendientes), WhatsApp, enlace único con **vigencia**, **regenerar enlace** |
| Invitación digital | Página pública sin login: imagen, datos, mapa, programa y confirmación; responde “venció” después del evento |
| Proveedores | Servicio, contacto, costo, estado y **dirección en el mapa** con “Cómo llegar” |
| Presupuesto | Gastos por categoría, ligados a proveedor, pagado/por pagar, **comprobantes (S3)**, alertas al 90 % y 100 % |
| Tareas | Responsable, fecha límite, prioridad, vencidas |
| Cronograma | Línea de tiempo, **detección de actividades empalmadas**, **Google Calendar** por actividad y **.ics** completo |
| Notificaciones | RSVP, presupuesto, **pagos próximos**, **conflictos de horario**, tareas y eventos próximos; contador y **push** |

## Seguridad aplicada

| Mecanismo | Dónde |
|---|---|
| JWT HS256 de 8 h con `jti` revocable (logout real) | `core/jwt.php`, `core/helpers.php`, `controllers/auth.php` |
| Contraseñas con bcrypt y política de 12+ caracteres | `controllers/auth.php` |
| Límite de 5 intentos / 15 min por IP + correo | `controllers/auth.php` |
| Control de acceso por propietario en cada consulta | `eventoPropio()`, `recursoObtenerPropio()` |
| Guards y almacenamiento seguro del token (Keystore/Keychain) | `auth.guard.ts`, `almacenamiento-seguro.service.ts` |
| Interceptor que agrega el token solo a la API y cierra sesión con 401 | `auth.interceptor.ts` |
| PDO con consultas preparadas y emulación desactivada | todo el backend |
| Validación de tipos y limpieza de HTML/scripts | `validar()`, `sanitizarTexto()` |
| CORS restringido, HSTS, `nosniff`, `X-Frame-Options`, CSP, opción `FORZAR_HTTPS` | `index.php` |
| Enlaces de invitación aleatorios (128 bits) con vigencia y regenerables | `recursos.php`, `envios.php`, `invitacion.php` |
| Archivos validados por contenido real, ≤ 5 MB, privados y con URL firmada temporal | `services/Almacenamiento.php` |
| Credenciales en `.env` (bloqueado por `.htaccess` y `.gitignore`) | `config.php`, `.htaccess` |
| Bitácora de seguridad y respaldos automáticos | `logs/seguridad.log`, `cron/respaldo.php` |
| Aviso de privacidad (LFPDPPP) con versión y fecha de aceptación | `assets/aviso-privacidad.html` |
| Roles: cada pantalla y endpoint revisa si la cuenta es organizador o proveedor | `rolGuard`, `requiereRol()` |
| Reseñas solo de organizadores que pidieron cotización; contacto del organizador oculto hasta aceptar; límite de 10 solicitudes por hora | `controllers/directorio.php` |
| Pagos con Stripe Checkout (sin datos de tarjeta en Eventia) y webhook con firma HMAC e idempotente | `services/PagosService.php` |

## API (`/api/v1`)
Rutas privadas con `Authorization: Bearer <JWT>`.

| Método | Ruta |
|---|---|
| POST | `/auth/registro`, `/auth/login`, `/auth/logout` |
| GET / PUT | `/auth/perfil` · PUT `/auth/password` |
| POST / DELETE | `/dispositivos` (token de Firebase) |
| GET / POST | `/eventos` · GET / PUT / DELETE `/eventos/{id}` |
| GET | `/eventos/{id}/conflictos`, `/eventos/{id}/calendario`, `/eventos/{id}/calendario.ics` |
| POST / DELETE | `/eventos/{id}/imagen` |
| POST | `/eventos/{id}/invitaciones/enviar` `{canal: correo\|sms}` · `/eventos/{id}/recordatorios/enviar` |
| GET | `/eventos/{id}/clima` (OpenWeather) · `/integraciones` (estado de los servicios) |
| POST | `/dispositivos/prueba` (push de prueba) · POST / DELETE `/proveedor/logo` |
| GET / POST | `/eventos/{id}/invitados` · `proveedores` · `gastos` · `tareas` · `cronograma` |
| PUT / DELETE | `/invitados/{id}` · `/proveedores/{id}` · `/gastos/{id}` · `/tareas/{id}` · `/cronograma/{id}` |
| POST | `/invitados/{id}/enviar`, `/invitados/{id}/token` |
| POST / DELETE | `/gastos/{id}/comprobante` |
| GET | `/archivos?c=…&e=…&f=…` (descarga firmada, modo local) |
| GET / PUT / DELETE | `/notificaciones`, `/notificaciones/contador`, `/notificaciones/{id}/leida`, `/notificaciones/leer-todas` |
| GET / POST | `/invitacion/{token}` (pública) |
| GET | `/directorio?categoria=&q=&precio_max=&evento_id=&orden=`, `/directorio/categorias`, `/directorio/{id}` |
| POST | `/directorio/{id}/solicitudes`, `/directorio/{id}/resenas` |
| GET / PUT | `/solicitudes`, `/solicitudes/{id}` (aceptar, rechazar, cancelar) |
| GET / PUT | `/proveedor/perfil` · PUT `/proveedor/publicar` |
| POST / PUT / DELETE | `/proveedor/servicios[/{id}]` · POST / DELETE `/proveedor/fotos[/{id}]` |
| GET / PUT | `/proveedor/solicitudes`, `/proveedor/solicitudes/{id}` (responder) |
| GET | `/proveedor/estadisticas`, `/proveedor/plan` · POST `/proveedor/plan/pagar` |
| POST | `/pagos/stripe/webhook` (pública, firma verificada) |

## Pruebas
Ver `docs/PRUEBAS.md`. Resumen: PHPUnit (32 pruebas), Jasmine/Karma (28 pruebas, 78 % de cobertura), Postman (51 peticiones, 68 verificaciones), Cypress (evento → invitar → confirmar, y directorio → cotización → respuesta).
