<?php
// =====================================================
// Autenticación: registro, login (JWT de 8 h), logout, perfil y contraseña
// =====================================================

/** Emite un JWT firmado y registra su jti para poder revocarlo en el logout */
function crearSesion(int $usuarioId): array
{
    $ahora = time();
    $jti = bin2hex(random_bytes(16));
    $expira = $ahora + JWT_HORAS * 3600;
    $token = jwtCrear([
        'iss' => 'eventia-api',
        'sub' => $usuarioId,
        'iat' => $ahora,
        'nbf' => $ahora,
        'exp' => $expira,
        'jti' => $jti,
    ], JWT_SECRETO);

    db()->prepare('INSERT INTO sesiones (usuario_id, jti, ip, expira_en) VALUES (?, ?, ?, ?)')
        ->execute([$usuarioId, $jti, ipCliente(), date('Y-m-d H:i:s', $expira)]);
    // Limpieza de sesiones vencidas
    db()->exec('DELETE FROM sesiones WHERE expira_en < NOW()');

    return ['token' => $token, 'expira_en' => date('c', $expira)];
}

function datosPublicosUsuario(array $u): array
{
    return [
        'id' => (int) $u['id'], 'nombre' => $u['nombre'], 'email' => $u['email'],
        'telefono' => $u['telefono'] ?? null, 'tipo_cuenta' => $u['tipo_cuenta'] ?? 'personal',
        'rol' => $u['rol'] ?? 'organizador',
    ];
}

function authRegistro(): void
{
    $datos = validar(entrada(), [
        'nombre'      => ['tipo' => 'string', 'req' => true, 'max' => 100],
        'email'       => ['tipo' => 'email', 'req' => true],
        'password'    => ['tipo' => 'string', 'req' => true, 'max' => 72],
        'telefono'    => ['tipo' => 'string', 'max' => 20],
        'tipo_cuenta' => ['tipo' => 'enum', 'opciones' => ['independiente', 'emprendedor', 'empresa', 'personal']],
        'rol'         => ['tipo' => 'enum', 'opciones' => ['organizador', 'proveedor'], 'default' => 'organizador'],
    ]);
    $rol = $datos['rol'] ?? 'organizador';

    $entrada = entrada();
    // La contraseña se valida con el valor original (sin limpiar) para no alterar símbolos
    $password = is_string($entrada['password'] ?? null) ? $entrada['password'] : '';
    if (!passwordSegura($password)) {
        error('Datos inválidos', 422, ['campos' => ['password' => 'Usa 12 a 72 caracteres, con mayúscula, minúscula, número y símbolo']]);
    }
    if (!isset($entrada['confirmar_password']) || !is_string($entrada['confirmar_password']) || !hash_equals($password, $entrada['confirmar_password'])) {
        error('Datos inválidos', 422, ['campos' => ['confirmar_password' => 'Las contraseñas no coinciden']]);
    }
    if (($entrada['acepta_privacidad'] ?? null) !== true || ($entrada['version_aviso'] ?? '') !== AVISO_VERSION) {
        error('Debes aceptar el aviso de privacidad vigente', 422);
    }
    if (!empty($datos['telefono']) && !preg_match('/^\+?[\d\s()-]{10,20}$/', $datos['telefono'])) {
        error('Datos inválidos', 422, ['campos' => ['telefono' => 'Teléfono inválido']]);
    }

    $email = mb_strtolower($datos['email']);
    $st = db()->prepare('SELECT id FROM usuarios WHERE email = ?');
    $st->execute([$email]);
    if ($st->fetch()) {
        error('Ese correo ya está registrado', 409);
    }

    $st = db()->prepare(
        'INSERT INTO usuarios (nombre, email, password_hash, telefono, tipo_cuenta, rol, privacidad_aceptada_en, privacidad_version)
         VALUES (?, ?, ?, ?, ?, ?, NOW(), ?)'
    );
    $st->execute([
        $datos['nombre'],
        $email,
        password_hash($password, PASSWORD_BCRYPT),
        $datos['telefono'] ?? null,
        $datos['tipo_cuenta'] ?? 'personal',
        $rol,
        AVISO_VERSION,
    ]);
    $id = (int) db()->lastInsertId();

    crearNotificacion($id, null, 'sistema', 'Bienvenido a Eventia', $rol === 'proveedor'
        ? 'Completa tu perfil con servicios, fotos y precios y publícalo para aparecer en el directorio.'
        : 'Crea tu primer evento para empezar a organizar invitados, proveedores y presupuesto.', 'bienvenida');

    responder(crearSesion($id) + [
        'usuario' => datosPublicosUsuario([
            'id' => $id, 'nombre' => $datos['nombre'], 'email' => $email,
            'telefono' => $datos['telefono'] ?? null, 'tipo_cuenta' => $datos['tipo_cuenta'] ?? 'personal', 'rol' => $rol,
        ]),
    ], 201);
}

function authLogin(): void
{
    $datos = validar(entrada(), [
        'email'    => ['tipo' => 'email', 'req' => true],
        'password' => ['tipo' => 'string', 'req' => true, 'max' => 72],
    ]);
    $password = (string) (entrada()['password'] ?? '');

    $email = mb_strtolower($datos['email']);
    verificarLimiteLogin($email);
    $st = db()->prepare('SELECT * FROM usuarios WHERE email = ?');
    $st->execute([$email]);
    $u = $st->fetch();

    if (!$u || !password_verify($password, $u['password_hash'])) {
        registrarFalloLogin($email);
        logSeguridad('login_fallido', ['email' => $email]);
        error('Correo o contraseña incorrectos', 401);
    }
    limpiarFallosLogin($email);

    // Si cambió el costo de bcrypt, se actualiza el hash de forma transparente
    if (password_needs_rehash($u['password_hash'], PASSWORD_BCRYPT)) {
        db()->prepare('UPDATE usuarios SET password_hash = ? WHERE id = ?')
            ->execute([password_hash($password, PASSWORD_BCRYPT), $u['id']]);
    }

    responder(crearSesion((int) $u['id']) + ['usuario' => datosPublicosUsuario($u)]);
}

function authLogout(): void
{
    $token = obtenerToken();
    if ($token) {
        $p = jwtVerificar($token, JWT_SECRETO);
        if ($p && !empty($p['jti'])) {
            db()->prepare('DELETE FROM sesiones WHERE jti = ?')->execute([$p['jti']]);
            // El dispositivo deja de recibir push de esta cuenta
            $tokenPush = entrada()['token_push'] ?? null;
            if (is_string($tokenPush) && $tokenPush !== '') {
                db()->prepare('DELETE FROM dispositivos WHERE token = ? AND usuario_id = ?')->execute([$tokenPush, (int) $p['sub']]);
            }
        }
    }
    responder(['ok' => true]);
}

function authPerfil(): void
{
    responder(usuarioActual());
}

function authActualizarPerfil(): void
{
    $u = usuarioActual();
    $datos = validar(entrada(), [
        'nombre'      => ['tipo' => 'string', 'req' => true, 'max' => 100],
        'telefono'    => ['tipo' => 'string', 'max' => 20],
        'tipo_cuenta' => ['tipo' => 'enum', 'opciones' => ['independiente', 'emprendedor', 'empresa', 'personal']],
    ], true);
    if ($datos) {
        $sets = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($datos)));
        $vals = array_values($datos);
        $vals[] = $u['id'];
        db()->prepare("UPDATE usuarios SET $sets WHERE id = ?")->execute($vals);
    }
    $st = db()->prepare('SELECT id, nombre, email, telefono, tipo_cuenta, rol FROM usuarios WHERE id = ?');
    $st->execute([$u['id']]);
    responder(datosPublicosUsuario($st->fetch()));
}

/** Cambio de contraseña: pide la actual y cierra las demás sesiones */
function authCambiarPassword(): void
{
    $u = usuarioActual();
    $e = entrada();
    $actual = is_string($e['actual'] ?? null) ? $e['actual'] : '';
    $nueva = is_string($e['nueva'] ?? null) ? $e['nueva'] : '';
    $confirmar = is_string($e['confirmar'] ?? null) ? $e['confirmar'] : '';

    $st = db()->prepare('SELECT password_hash FROM usuarios WHERE id = ?');
    $st->execute([$u['id']]);
    if (!password_verify($actual, (string) $st->fetchColumn())) {
        logSeguridad('cambio_password_fallido', ['usuario' => $u['id']]);
        error('Datos inválidos', 422, ['campos' => ['actual' => 'La contraseña actual no es correcta']]);
    }
    if (!passwordSegura($nueva)) {
        error('Datos inválidos', 422, ['campos' => ['nueva' => 'Usa 12 a 72 caracteres, con mayúscula, minúscula, número y símbolo']]);
    }
    if (!hash_equals($nueva, $confirmar)) {
        error('Datos inválidos', 422, ['campos' => ['confirmar' => 'Las contraseñas no coinciden']]);
    }
    db()->prepare('UPDATE usuarios SET password_hash = ? WHERE id = ?')->execute([password_hash($nueva, PASSWORD_BCRYPT), $u['id']]);

    // Se conserva solo la sesión actual
    $p = jwtVerificar((string) obtenerToken(), JWT_SECRETO);
    db()->prepare('DELETE FROM sesiones WHERE usuario_id = ? AND jti <> ?')->execute([$u['id'], $p['jti'] ?? '']);
    logSeguridad('cambio_password', ['usuario' => $u['id']]);
    responder(['ok' => true]);
}

/** Política aplicada en el servidor, no solo en Angular. */
function passwordSegura(string $password): bool
{
    return strlen($password) >= 12 && strlen($password) <= 72
        && preg_match('/[A-Z]/', $password) && preg_match('/[a-z]/', $password)
        && preg_match('/[0-9]/', $password) && preg_match('/[^A-Za-z0-9]/', $password);
}

function claveLogin(string $email): string
{
    return hash('sha256', ipCliente() . '|' . $email);
}

function verificarLimiteLogin(string $email): void
{
    $st = db()->prepare('SELECT intentos, bloqueado_hasta FROM intentos_login WHERE clave = ?');
    $st->execute([claveLogin($email)]);
    $r = $st->fetch();
    if ($r && $r['bloqueado_hasta'] && strtotime($r['bloqueado_hasta']) > time()) {
        logSeguridad('login_bloqueado', ['email' => $email]);
        header('Retry-After: ' . (LOGIN_BLOQUEO_MIN * 60));
        error('Demasiados intentos. Intenta nuevamente en ' . LOGIN_BLOQUEO_MIN . ' minutos.', 429);
    }
}

function registrarFalloLogin(string $email): void
{
    $min = (int) LOGIN_BLOQUEO_MIN;
    $max = (int) LOGIN_MAX_INTENTOS;
    // El orden de las asignaciones importa: MySQL usa los valores ya actualizados
    $st = db()->prepare("INSERT INTO intentos_login (clave, intentos, actualizado_en, bloqueado_hasta)
        VALUES (?, 1, NOW(), NULL)
        ON DUPLICATE KEY UPDATE
        intentos = IF(actualizado_en < DATE_SUB(NOW(), INTERVAL $min MINUTE), 1, intentos + 1),
        bloqueado_hasta = IF(intentos >= $max, DATE_ADD(NOW(), INTERVAL $min MINUTE), NULL),
        actualizado_en = NOW()");
    $st->execute([claveLogin($email)]);
}

function limpiarFallosLogin(string $email): void
{
    db()->prepare('DELETE FROM intentos_login WHERE clave = ?')->execute([claveLogin($email)]);
}
