# Changelog
Formato: [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) · Versionamiento semántico.

## [1.1.0] - 2026-10-30
### Agregado: APIs de terceros y servicios en la nube
- **Geoapify + OpenStreetMap (reemplaza a Google Maps, que pedía prepago):** mapa con Leaflet y autocompletado de lugares al elegir la ubicación del evento y del proveedor; se guarda el id del lugar. La invitación y el resumen muestran **Cómo llegar** y **Ver mapa grande**. Sin clave se usa Nominatim para buscar al presionar Enter.
- **OpenWeather:** clima del día y la hora del evento (`GET /eventos/{id}/clima`) en el resumen, en la invitación pública, en el correo de recordatorio y como notificación "Clima de mañana"; caché de 1 hora.
- **Brevo:** envío de invitaciones y recordatorios por la API transaccional (con etiquetas por evento); SMTP queda como alternativa. Nuevo `POST /eventos/{id}/recordatorios/enviar` y botón *Recordatorio a confirmados*. La tarea programada manda el recordatorio por correo (o SMS si no hay correo).
- **Firebase Cloud Messaging:** push de prueba (`POST /dispositivos/prueba`), aviso dentro de la app cuando llega un push con la app abierta, la notificación se marca como leída al tocarla (`notificacion_id` en los datos), canal y color por defecto en Android.
- **Cloudinary:** foto de portada del evento, **logo del proveedor** (nuevo) y galería con subida firmada y transformaciones automáticas (`f_auto`, `q_auto`, recorte inteligente).
- `GET /integraciones` y sección *Servicios conectados* en Mi perfil.
- `database/migracion_apis.sql` y pruebas (`IntegracionesTest.php`, `utilidades.spec.ts`).

## [1.0.0] - 2026-10-25
### Agregado: directorio de proveedores (ficha de claridad, historias 1–5 y 8)
- Cuentas de **organizador** y **proveedor** con pantallas y endpoints protegidos por rol.
- **Perfil de proveedor** con servicios y precios, galería de fotos (S3), contacto, ubicación y publicación en el directorio.
- **Directorio**: búsqueda por categoría, texto y precio; orden por recomendados, calificación, precio o distancia al evento; destacados primero.
- **Cotizaciones** dentro de la app: solicitud ligada al evento, respuesta con monto, aceptar/rechazar/cancelar, alta automática como proveedor contratado del evento y notificaciones a ambos.
- **Reseñas** de 1 a 5 estrellas solo para organizadores que pidieron cotización.
- **Plan destacado de $250 / 30 días** con Stripe Checkout (webhook firmado e idempotente) o modo simulación, e historial de pagos.
- **Estadísticas del proveedor**: visitas y solicitudes del mes y de los últimos 6 meses.
- `migracion_directorio.sql` y directorio de prueba con 10 proveedores en `datos_prueba.sql`.

### Agregado
- **Sprint 1:** JWT HS256 con vigencia de 8 horas y revocación en el logout; rutas versionadas `/api/v1`; configuración en `.env`; almacenamiento seguro del token (Keystore/Keychain) y restauración de sesión al abrir la app; selección de ubicación con Google Maps; cambio de contraseña.
- **Sprint 2:** dirección y ubicación de proveedores con “Cómo llegar”; registro de accesos denegados a eventos ajenos.
- **Sprint 3:** comprobantes de pago e imagen de la invitación en Amazon S3 (o carpeta local) con URL firmada; validación por contenido real y límite de 5 MB; alerta de **pagos próximos**.
- **Sprint 4:** detección de **conflictos de horario** (actividades empalmadas, incluso después de medianoche, y eventos el mismo día); exportación a **Google Calendar** (enlaces y `.ics`).
- **Sprint 5:** enlaces de invitación con **vigencia** y opción de regenerarlos; envío de invitaciones por **correo (SMTP)** y **SMS (Twilio)**, individual o masivo; mapa e imagen en la invitación pública; respuesta 410 para invitaciones vencidas.
- **Sprint 6:** notificaciones **push con Firebase Cloud Messaging** (registro de dispositivos y envío desde la API); tarea programada de recordatorios y SMS a invitados; respaldo automático; cabeceras de seguridad, HSTS y `FORZAR_HTTPS`; bitácora de seguridad; proyecto Android; guía de despliegue en AWS.
- Patrón **Factory** para canales de notificación (push, correo, SMS).
- Pruebas: PHPUnit, Jasmine/Karma, Cypress y colección de Postman.
- Aviso de privacidad completo (encargados, ARCO, conservación).

### Cambiado
- La sesión ya no usa un token opaco de 7 días ni `localStorage`.
- Los tokens de invitación de prueba (`MD5('inv-1')`) se reemplazan por aleatorios.
- Política de límite de intentos configurable desde `.env`.

## [0.1.0] - 2026-10-16 (Sprint 1 seguro)
- Registro con política de contraseñas y aviso de privacidad, límite de intentos de login, CORS restringido.
