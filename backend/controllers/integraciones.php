<?php
// =====================================================
// Estado de las APIs de terceros y servicios en la nube (real o "modo simulación").
// Sirve para revisar la configuración y para la demostración del proyecto.
// =====================================================

function integracionesEstado(): void
{
    usuarioActual();
    responder([
        ['servicio' => 'Geoapify + OpenStreetMap', 'tipo' => 'api',  'activo' => null,
         'detalle' => 'Mapa y lugares; se configura en la app (environment.ts → geoapifyApiKey)'],
        ['servicio' => 'OpenWeather',          'tipo' => 'api',  'activo' => ClimaService::configurado(),
         'detalle' => ClimaService::configurado() ? 'Pronóstico de 5 días' : 'Falta OPENWEATHER_API_KEY'],
        ['servicio' => 'Brevo (correo)',       'tipo' => 'api',  'activo' => CorreoService::brevoConfigurado(),
         'detalle' => match (CorreoService::proveedor()) {
             'brevo' => 'Envío por la API de Brevo', 'smtp' => 'Usando SMTP (falta BREVO_API_KEY)',
             default => 'Modo simulación (logs/envios.log)' }],
        ['servicio' => 'Firebase Cloud Messaging', 'tipo' => 'nube', 'activo' => FcmService::configurado(),
         'detalle' => FcmService::configurado() ? 'Push con la API HTTP v1' : 'Falta FCM_CREDENCIALES'],
        ['servicio' => 'Cloudinary',           'tipo' => 'nube', 'activo' => AlmacenamientoCloudinary::configurado(),
         'detalle' => AlmacenamientoCloudinary::configurado() ? 'Portadas, logos y galería' : 'Falta CLOUDINARY_URL (se usa ' . ALMACENAMIENTO . ')'],
    ]);
}
