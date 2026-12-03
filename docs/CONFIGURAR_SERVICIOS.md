# Configurar APIs de terceros y servicios en la nube

Todo funciona sin estas claves (modo simulación). Configúralas cuando quieras usar el servicio real.
Las claves van en `backend/.env` (nunca en la app ni en GitHub), excepto la de Google Maps, que va en la app restringida por aplicación/dominio.

> **Resumen rápido de lo que tú tienes que hacer** (todo lo demás ya está programado):
>
> | Servicio | Dónde se pega la clave | Qué necesitas crear |
> |---|---|---|
> | Geoapify + OpenStreetMap (mapa y lugares) | `frontend/src/environments/environment*.ts` → `geoapifyApiKey` | Cuenta gratis (sin tarjeta) y una API key |
> | OpenWeather | `backend/.env` → `OPENWEATHER_API_KEY` | Cuenta gratis y API key (tarda hasta 2 h en activarse) |
> | Brevo | `backend/.env` → `BREVO_API_KEY`, `BREVO_REMITENTE` | Cuenta gratis, API key y un remitente verificado |
> | Firebase Cloud Messaging | `frontend/android/app/google-services.json` + `backend/.env` → `FCM_CREDENCIALES`, `FCM_PROJECT_ID` | Proyecto de Firebase con app Android `com.eventia.app` y clave de cuenta de servicio |
> | Cloudinary | `backend/.env` → `CLOUDINARY_URL` | Cuenta gratis (copias la "API environment variable") |
>
> Antes de probar, ejecuta una vez `database/migracion_apis.sql` en phpMyAdmin (si instalas desde cero con `eventia.sql` no hace falta).
> Para revisar qué quedó activo: **Mi perfil → Servicios conectados** (o `GET /api/v1/integraciones`).

## 1. Geoapify + OpenStreetMap (elegir y mostrar el lugar del evento)
Se usa en lugar de Google Maps porque **no pide tarjeta ni pago**. El mapa es de OpenStreetMap (librería Leaflet) y las sugerencias de lugares son de Geoapify (3,000 consultas gratis al día).
1. Crea una cuenta en [Geoapify](https://myprojects.geoapify.com/) (puedes entrar con Google o GitHub).
2. Crea un proyecto (por ejemplo `Eventia`). Al crearlo te muestra una **API key**: cópiala.
3. (Recomendado) En la clave, en *API key settings → Allowed origins / HTTP referrers*, agrega `http://localhost:4200`, `http://localhost:8100`, `https://localhost`, `capacitor://localhost` y tu dominio.
4. Pégala en `frontend/src/environments/environment.ts` y `environment.prod.ts`:
   ```ts
   geoapifyApiKey: 'tu_clave',
   ```
5. Después de bajar el proyecto corre una vez `npm install` en `frontend/` (se agregó la librería `leaflet`).
6. Prueba: *Nuevo evento → ícono de mapa →* escribe "jardín" o el nombre de un salón: aparecen sugerencias. Al elegir una, el mapa se mueve, se guarda la ubicación y la invitación muestra el mapa con **Cómo llegar** y **Ver mapa grande**.
- Sin clave el mapa se ve igual (OpenStreetMap) y puedes buscar una dirección presionando Enter o tocando el mapa; solo no salen sugerencias mientras escribes.

## 1.1 OpenWeather (clima del día del evento)
1. Crea una cuenta en [OpenWeather](https://home.openweathermap.org/users/sign_up) (plan **Free**).
2. En *My API keys* copia la clave. **Puede tardar hasta 2 horas en activarse** (mientras tanto responde 401).
3. En `backend/.env`:
   ```
   OPENWEATHER_API_KEY=tu_clave
   ```
4. Cómo funciona: la API PHP consulta el pronóstico de 5 días / 3 horas con las coordenadas del evento (o Aguascalientes si no tiene punto en el mapa) y guarda la respuesta 1 hora en `backend/logs/clima/`. Se muestra:
   - En el **Resumen** del evento (si faltan más de 5 días dice cuántos faltan para que haya pronóstico).
   - En la **invitación** pública (solo cuando ya hay pronóstico).
   - En el **correo de recordatorio** y en una notificación "Clima de mañana" para el organizador (tarea programada).

## 1.2 Brevo (correo de invitaciones y recordatorios)
1. Crea una cuenta gratis en [Brevo](https://www.brevo.com/) (300 correos al día).
2. *Senders, domains & dedicated IPs → Senders → Add a sender*: agrega el correo que aparecerá como remitente y confírmalo desde el correo que te llega. Sin remitente verificado Brevo rechaza el envío (error 400).
3. *SMTP & API → API Keys → Generate a new API key* y cópiala (empieza con `xkeysib-`).
4. En `backend/.env`:
   ```
   BREVO_API_KEY=xkeysib-...
   BREVO_REMITENTE=el_correo_que_verificaste@gmail.com
   MAIL_FROM_NAME=Eventia
   ```
5. Orden de uso: Brevo → SMTP (`MAIL_*`) → modo simulación. Los correos llevan etiquetas `invitacion` / `recordatorio` y `evento-ID`, así que en *Transactional → Logs* de Brevo ves cada envío, apertura y clic.
6. Prueba: en *Invitados → ícono de enviar → Por correo* o *Recordatorio a confirmados*.

## 2. Firebase Cloud Messaging (notificaciones push)
1. En [Firebase](https://console.firebase.google.com/) crea un proyecto y agrega una app **Android** con el paquete `com.eventia.app`.
2. Descarga `google-services.json` y cópialo en `frontend/android/app/`.
3. En *Configuración del proyecto → Cuentas de servicio* genera una **clave privada** (archivo JSON). Guárdala fuera de la carpeta pública, por ejemplo `backend/logs/firebase.json` (la carpeta `logs` no es accesible por web) y en `.env`:
   ```
   FCM_CREDENCIALES=logs/firebase.json
   FCM_PROJECT_ID=tu-proyecto-firebase
   ```
4. Compila la app en un teléfono o emulador con Google Play. Al iniciar sesión pedirá permiso de notificaciones y registrará el dispositivo (`POST /dispositivos`).
5. Prueba rápida: **Mi perfil → Enviar notificación de prueba**. También: crea un gasto que exceda el 90 % del presupuesto o confirma una invitación.
6. Todo lo que entra al módulo de **Notificaciones** (RSVP, presupuesto, pagos, tareas, conflictos, cotizaciones, clima de mañana) se manda también como push. Con la app abierta aparece un aviso arriba con botón *Ver*; al tocar la notificación se marca como leída y abre el evento.
7. Nota: el push solo funciona en el APK (Android físico o emulador **con Google Play**); en el navegador (`npm start`) no hay push.

## 3. Twilio (SMS)
1. Crea una cuenta en [Twilio](https://www.twilio.com/) y obtén un número.
2. En `.env`:
   ```
   TWILIO_SID=ACxxxxxxxx
   TWILIO_TOKEN=xxxxxxxx
   TWILIO_FROM=+1xxxxxxxxxx
   ```
3. En cuenta de prueba solo se puede enviar a números verificados en la consola de Twilio.
4. Los teléfonos de 10 dígitos se convierten a `+52`.

## 4. Correo (SMTP)
Ejemplo con Gmail (requiere verificación en dos pasos y una **contraseña de aplicación**):
```
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_SEGURIDAD=tls
MAIL_USER=tucorreo@gmail.com
MAIL_PASS=contraseña_de_aplicacion
MAIL_FROM=tucorreo@gmail.com
MAIL_FROM_NAME=Eventia
```

## 5. Amazon S3 (comprobantes e imágenes de invitación)
1. Crea un bucket privado (con *Bloquear todo el acceso público* activado) en la región que uses.
2. Crea un usuario IAM con una política que solo permita `s3:PutObject`, `s3:GetObject` y `s3:DeleteObject` sobre `arn:aws:s3:::TU_BUCKET/*`.
3. En `.env`:
   ```
   ALMACENAMIENTO=s3
   AWS_REGION=us-east-1
   AWS_BUCKET=eventia-archivos
   AWS_ACCESS_KEY_ID=AKIA...
   AWS_SECRET_ACCESS_KEY=...
   ```
4. Los archivos nunca son públicos: la API entrega URLs firmadas que vencen en 15 minutos (1 hora en la invitación).

## 5.1 Cloudinary (portada del evento, logo y fotos del proveedor)
1. Crea una cuenta gratis en [Cloudinary](https://cloudinary.com/users/register_free).
2. En el *Dashboard* (Programmable Media) copia la **API environment variable**: `cloudinary://API_KEY:API_SECRET@CLOUD_NAME`.
3. En `backend/.env`:
   ```
   CLOUDINARY_URL=cloudinary://123456789012345:abcdEFGH...@tu-cloud-name
   ```
4. Qué se guarda ahí: **foto de portada del evento** (se ve en el resumen, la invitación y el correo), **logo del proveedor** y **galería del proveedor**. La subida es firmada desde la API (la API secret nunca llega a la app) y cada imagen se entrega ya recortada y comprimida (`c_fill`, `g_auto`, `f_auto`, `q_auto`).
5. Los **comprobantes de pago** siguen en S3/local porque son privados. Las imágenes que ya estaban en S3/local se siguen viendo; las nuevas se van a Cloudinary.
6. Prueba: *Resumen del evento → Subir portada* y *Panel del proveedor → Logo del negocio*. En Cloudinary aparecen en *Media Library → eventia/*.

## 6. Google Calendar
No requiere clave. La API genera:
- Enlaces “Agregar a Google Calendar” para el evento y para cada actividad del cronograma.
- El archivo `.ics` con todo el cronograma, que se importa en Google Calendar (Configuración → Importar y exportar).

## 7. Stripe (cobro del plan de $250 a proveedores)
1. Crea una cuenta en [Stripe](https://dashboard.stripe.com/) (puedes usar el **modo de prueba**).
2. En *Desarrolladores → Claves de API* copia la **clave secreta** (`sk_test_...`).
3. En *Desarrolladores → Webhooks* agrega el endpoint `https://TU-API/api/v1/pagos/stripe/webhook` con el evento `checkout.session.completed` y copia el **secreto de firma** (`whsec_...`).
   - En tu compu (XAMPP) puedes reenviar los webhooks con Stripe CLI: `stripe listen --forward-to localhost:8081/eventia/backend/index.php/api/v1/pagos/stripe/webhook`.
4. En `.env`:
   ```
   STRIPE_SECRET=sk_test_...
   STRIPE_WEBHOOK_SECRET=whsec_...
   URL_APP=http://localhost:4200
   ```
5. Tarjeta de prueba: `4242 4242 4242 4242`, cualquier fecha futura y CVC. El plan se activa cuando llega el webhook.
- Sin `STRIPE_SECRET` el botón de pago funciona en **modo simulación** (se aprueba al instante y queda en el historial como "Simulado").

## 8. Despliegue en AWS (Sprint 6)
1. **Base de datos:** crea una instancia **Amazon RDS for MySQL 8** (respaldos automáticos activados, acceso solo desde la instancia de la API). Importa `database/eventia.sql` sin los datos demo o migra tu base con `mysqldump`.
2. **API:** instancia **EC2 o Lightsail** con Apache + PHP 8.2 (`pdo_mysql`, `openssl`, `mbstring`, `curl`). Copia `backend/` a `/var/www/eventia/backend`, activa `mod_rewrite` y `AllowOverride All`.
3. **HTTPS:** dominio + certificado TLS (Let's Encrypt con `certbot --apache`). En `.env`: `FORZAR_HTTPS=true`, `APP_ENTORNO=produccion` y `CORS_ORIGINS` con tu dominio y `https://localhost,capacitor://localhost` (app móvil).
4. **.env de producción:** genera una nueva `JWT_SECRETO`, apunta `DB_HOST` al endpoint de RDS, `URL_INVITACION` a la página pública (`https://tu-dominio/#/invitacion`) y `URL_API_PUBLICA` a la API.
5. **Cron:** `crontab -e`
   ```
   0 * * * *  php /var/www/eventia/backend/cron/recordatorios.php >> /var/log/eventia-cron.log 2>&1
   30 3 * * * php /var/www/eventia/backend/cron/respaldo.php
   ```
6. **App:** en `environment.prod.ts` pon `apiUrl: 'https://tu-dominio/api/v1'`, quita `android:usesCleartextTraffic` del `AndroidManifest.xml`, y compila el APK/AAB firmado desde Android Studio.
7. **Página de invitación web:** `npm run build` y sube `frontend/www/` al mismo servidor (o a S3 + CloudFront).
