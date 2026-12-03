<?php
// =====================================================
// Eventia API - Configuración
// Los valores sensibles se leen de backend/.env (no se sube al repositorio).
// Copia .env.example como .env y ajústalo a tu equipo o servidor.
// =====================================================

require_once __DIR__ . '/core/env.php';
cargarEnv(__DIR__ . '/.env');

define('APP_VERSION', '1.0.0');
define('APP_ENTORNO', env('APP_ENTORNO', 'desarrollo')); // desarrollo | produccion

// ---------- Base de datos ----------
define('DB_HOST', env('DB_HOST', 'localhost'));
define('DB_PORT', (int) env('DB_PORT', 3306));
define('DB_NAME', env('DB_NAME', 'eventia'));
define('DB_USER', env('DB_USER', 'root'));
define('DB_PASS', (string) env('DB_PASS', ''));

// ---------- Seguridad ----------
// Clave para firmar los JWT (mínimo 32 caracteres). Generar con: php -r "echo bin2hex(random_bytes(32));"
define('JWT_SECRETO', (string) env('JWT_SECRETO', ''));
define('JWT_HORAS', (int) env('JWT_HORAS', 8));
define('FORZAR_HTTPS', (bool) env('FORZAR_HTTPS', false));
define('CORS_ORIGINS', envLista('CORS_ORIGINS', [
    'http://localhost:4200', 'http://127.0.0.1:4200', 'http://localhost:8100', 'http://127.0.0.1:8100',
    'capacitor://localhost', 'http://localhost', 'https://localhost',
]));
define('LOGIN_MAX_INTENTOS', (int) env('LOGIN_MAX_INTENTOS', 5));
define('LOGIN_BLOQUEO_MIN', (int) env('LOGIN_BLOQUEO_MIN', 15));
define('AVISO_VERSION', '2026-10-25');

// ---------- Invitaciones ----------
// Días después del evento en que el enlace deja de funcionar
define('INVITACION_DIAS_GRACIA', (int) env('INVITACION_DIAS_GRACIA', 1));
// URL pública de la página de invitación (se le agrega el token al final)
define('URL_INVITACION', rtrim((string) env('URL_INVITACION', 'http://localhost:4200/#/invitacion'), '/'));

// ---------- Archivos (local o Amazon S3) ----------
define('ALMACENAMIENTO', env('ALMACENAMIENTO', 'local')); // local | s3
define('ARCHIVO_MAX_MB', (int) env('ARCHIVO_MAX_MB', 5));
define('URL_API_PUBLICA', rtrim((string) env('URL_API_PUBLICA', 'http://localhost:8081/eventia/backend/index.php/api/v1'), '/'));

// ---------- Directorio y plan de proveedores ----------
define('PLAN_PRECIO', (float) env('PLAN_PRECIO', 250));   // MXN al mes
define('PLAN_DIAS', (int) env('PLAN_DIAS', 30));
// URL de la app (para regresar después de pagar en Stripe)
define('URL_APP', rtrim((string) env('URL_APP', 'http://localhost:4200'), '/'));

date_default_timezone_set(env('ZONA_HORARIA', 'America/Mexico_City'));

if (strlen(JWT_SECRETO) < 32 && PHP_SAPI !== 'cli') {
    header('Content-Type: application/json; charset=utf-8');
    http_response_code(500);
    echo json_encode(['error' => 'Falta configurar JWT_SECRETO (mínimo 32 caracteres) en backend/.env']);
    exit;
}
