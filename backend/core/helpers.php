<?php
// =====================================================
// Funciones de apoyo: conexión, respuestas, validación, auth
// =====================================================

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $dsn = 'mysql:host=' . DB_HOST . ';port=' . DB_PORT . ';dbname=' . DB_NAME . ';charset=utf8mb4';
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
        // La BD trabaja con la misma zona horaria que PHP
        $pdo->exec("SET time_zone = '" . date('P') . "'");
    }
    return $pdo;
}

function responder($data, int $codigo = 200): void
{
    http_response_code($codigo);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function error(string $mensaje, int $codigo = 400, array $extra = []): void
{
    responder(array_merge(['error' => $mensaje], $extra), $codigo);
}

function entrada(): array
{
    static $datos = null;
    if ($datos === null) {
        $raw = file_get_contents('php://input');
        $datos = $raw ? json_decode($raw, true) : [];
        if (!is_array($datos)) {
            $datos = [];
        }
        $datos = array_merge($_POST, $datos);
    }
    return $datos;
}

function obtenerToken(): ?string
{
    $header = $_SERVER['HTTP_AUTHORIZATION']
        ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
        ?? null;

    if (!$header && function_exists('getallheaders')) {
        foreach (getallheaders() as $k => $v) {
            if (strtolower($k) === 'authorization') {
                $header = $v;
                break;
            }
        }
    }
    // JWT: cabecera.payload.firma en base64url
    if ($header && preg_match('/^Bearer\s+([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/', trim($header), $m)) {
        return $m[1];
    }
    return null;
}

/**
 * Devuelve el usuario autenticado o termina con 401.
 * 1) Verifica la firma y la vigencia (8 h) del JWT.
 * 2) Verifica que la sesión (jti) no se haya cerrado: permite el logout real.
 */
function usuarioActual(): array
{
    static $usuario = null;
    if ($usuario !== null) {
        return $usuario;
    }
    $token = obtenerToken();
    if (!$token) {
        error('No autenticado', 401);
    }
    $payload = jwtVerificar($token, JWT_SECRETO);
    if (!$payload || empty($payload['sub']) || empty($payload['jti'])) {
        logSeguridad('token_invalido');
        error('Sesión expirada o inválida', 401);
    }
    $st = db()->prepare(
        'SELECT u.id, u.nombre, u.email, u.telefono, u.tipo_cuenta, u.rol
           FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
          WHERE s.jti = ? AND s.usuario_id = ? AND s.expira_en > NOW()'
    );
    $st->execute([(string) $payload['jti'], (int) $payload['sub']]);
    $usuario = $st->fetch();
    if (!$usuario) {
        logSeguridad('sesion_revocada', ['usuario' => (int) $payload['sub']]);
        error('Sesión expirada o inválida', 401);
    }
    $usuario['id'] = (int) $usuario['id'];
    return $usuario;
}

/** Termina con 403 si el usuario no tiene el rol indicado (organizador o proveedor) */
function requiereRol(string $rol): array
{
    $u = usuarioActual();
    if ($u['rol'] !== $rol) {
        logSeguridad('rol_denegado', ['usuario' => $u['id'], 'requiere' => $rol]);
        error($rol === 'proveedor' ? 'Esta función es para cuentas de proveedor' : 'Esta función es para organizadores', 403);
    }
    return $u;
}

/** Verifica que el evento pertenezca al usuario y lo devuelve */
function eventoPropio(int $eventoId): array
{
    $u = usuarioActual();
    $st = db()->prepare('SELECT * FROM eventos WHERE id = ? AND usuario_id = ?');
    $st->execute([$eventoId, $u['id']]);
    $ev = $st->fetch();
    if (!$ev) {
        // Puede ser un intento de acceder al evento de otro organizador
        logSeguridad('acceso_evento_denegado', ['usuario' => $u['id'], 'evento' => $eventoId]);
        error('Evento no encontrado', 404);
    }
    return $ev;
}

/**
 * Valida y limpia datos según un esquema.
 * Esquema: campo => ['tipo' => string|int|decimal|date|time|bool|email|enum|lat|lng, 'req' => bool, 'max' => int, 'opciones' => []]
 * $parcial = true permite omitir campos (para PUT)
 */
function validar(array $datos, array $esquema, bool $parcial = false): array
{
    $limpio  = [];
    $errores = [];

    foreach ($esquema as $campo => $reglas) {
        $existe = array_key_exists($campo, $datos);
        $valor  = $existe ? $datos[$campo] : null;
        if (is_string($valor)) {
            $valor = trim($valor);
        }
        $vacio = $valor === null || $valor === '';

        if ($vacio) {
            if (!empty($reglas['req']) && (!$parcial || $existe)) {
                $errores[$campo] = 'Campo obligatorio';
            } elseif ($existe) {
                if ($reglas['tipo'] === 'bool') {
                    $limpio[$campo] = 0;
                } else {
                    $limpio[$campo] = $reglas['default'] ?? null;
                }
            }
            continue;
        }

        switch ($reglas['tipo']) {
            case 'int':
                if (filter_var($valor, FILTER_VALIDATE_INT) === false || (int) $valor < 0) {
                    $errores[$campo] = 'Número entero inválido';
                } else {
                    $valor = (int) $valor;
                }
                break;
            case 'decimal':
                if (!is_numeric($valor) || (float) $valor < 0) {
                    $errores[$campo] = 'Monto inválido';
                } else {
                    $valor = round((float) $valor, 2);
                }
                break;
            case 'date':
                $d = DateTime::createFromFormat('Y-m-d', substr((string) $valor, 0, 10));
                if (!$d) {
                    $errores[$campo] = 'Fecha inválida (AAAA-MM-DD)';
                } else {
                    $valor = $d->format('Y-m-d');
                }
                break;
            case 'time':
                if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/', (string) $valor)) {
                    $errores[$campo] = 'Hora inválida (HH:MM)';
                } elseif (strlen($valor) === 5) {
                    $valor .= ':00';
                }
                break;
            case 'bool':
                $valor = filter_var($valor, FILTER_VALIDATE_BOOLEAN) ? 1 : 0;
                break;
            case 'lat':
            case 'lng':
                $limite = $reglas['tipo'] === 'lat' ? 90 : 180;
                if (!is_numeric($valor) || abs((float) $valor) > $limite) {
                    $errores[$campo] = 'Coordenada inválida';
                } else {
                    $valor = round((float) $valor, 7);
                }
                break;
            case 'email':
                if (mb_strlen((string) $valor) > 150 || !filter_var($valor, FILTER_VALIDATE_EMAIL)) {
                    $errores[$campo] = 'Correo inválido';
                }
                break;
            case 'enum':
                if (!in_array($valor, $reglas['opciones'], true)) {
                    $errores[$campo] = 'Valor no permitido';
                }
                break;
            default:
                if (!is_scalar($valor)) {
                    $errores[$campo] = 'Texto inválido';
                    break;
                }
                // Se quitan etiquetas HTML y caracteres de control (defensa contra XSS)
                $valor = trim(sanitizarTexto((string) $valor));
                $max = $reglas['max'] ?? 255;
                if (mb_strlen($valor) > $max) {
                    $errores[$campo] = "Máximo $max caracteres";
                }
        }
        $limpio[$campo] = $valor;
    }

    if ($errores) {
        error('Datos inválidos', 422, ['campos' => $errores]);
    }
    return $limpio;
}

/**
 * Quita etiquetas HTML/script y caracteres de control.
 * (Se respeta texto normal como "a < b" o "te quiero <3").
 */
function sanitizarTexto(string $texto): string
{
    $texto = preg_replace('#<(script|style)\b[^>]*>.*?</\1\s*>#is', '', $texto);
    $texto = preg_replace('#</?[a-zA-Z!][^>]*>#', '', $texto);
    return preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $texto) ?? '';
}

/**
 * Guarda una notificación (la clave evita duplicados) y, si es nueva,
 * la envía como push a los dispositivos del usuario (Firebase Cloud Messaging).
 */
function crearNotificacion(int $usuarioId, ?int $eventoId, string $tipo, string $titulo, string $mensaje, ?string $clave = null): bool
{
    $st = db()->prepare(
        'INSERT IGNORE INTO notificaciones (usuario_id, evento_id, tipo, titulo, mensaje, clave)
         VALUES (?, ?, ?, ?, ?, ?)'
    );
    $st->execute([$usuarioId, $eventoId, $tipo, $titulo, $mensaje, $clave]);
    $nueva = $st->rowCount() > 0;
    if ($nueva) {
        // Cada notificación del módulo también llega como push (Firebase Cloud Messaging)
        try {
            Notificador::push($usuarioId, $titulo, $mensaje, [
                'tipo' => $tipo, 'evento_id' => (string) ($eventoId ?? ''),
                'notificacion_id' => (string) db()->lastInsertId(),
            ]);
        } catch (Throwable $e) {
            error_log('Eventia push: ' . $e->getMessage());
        }
    }
    return $nueva;
}

function ipCliente(): string
{
    return $_SERVER['REMOTE_ADDR'] ?? 'cli';
}

/** Bitácora de eventos de seguridad (logs/seguridad.log, una línea JSON por evento) */
function logSeguridad(string $evento, array $detalle = []): void
{
    $linea = json_encode([
        'fecha'   => date('c'),
        'evento'  => $evento,
        'ip'      => ipCliente(),
        'ruta'    => isset($_SERVER['REQUEST_METHOD']) ? $_SERVER['REQUEST_METHOD'] . ' ' . ($_SERVER['REQUEST_URI'] ?? '') : 'cli',
        'detalle' => $detalle,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    @file_put_contents(dirname(__DIR__) . '/logs/seguridad.log', $linea . PHP_EOL, FILE_APPEND | LOCK_EX);
}

/** Fecha y hora en que vence el enlace de invitación de un evento */
function vigenciaInvitacion(string $fechaEvento): string
{
    return date('Y-m-d 23:59:59', strtotime($fechaEvento . ' +' . INVITACION_DIAS_GRACIA . ' day'));
}

/** Enlace público de la invitación de un invitado */
function enlaceInvitacion(string $token): string
{
    return URL_INVITACION . '/' . $token;
}
