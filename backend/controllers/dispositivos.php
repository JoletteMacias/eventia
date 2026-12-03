<?php
// =====================================================
// Registro de dispositivos para notificaciones push (Firebase Cloud Messaging)
// =====================================================

/** POST /dispositivos  {token, plataforma: android|ios|web} */
function dispositivosRegistrar(): void
{
    $u = usuarioActual();
    $datos = validar(entrada(), [
        'token'      => ['tipo' => 'string', 'req' => true, 'max' => 255],
        'plataforma' => ['tipo' => 'enum', 'opciones' => ['android', 'ios', 'web'], 'default' => 'android'],
    ]);
    if (!preg_match('/^[A-Za-z0-9_:\-.]{20,255}$/', $datos['token'])) {
        error('Datos inválidos', 422, ['campos' => ['token' => 'Token de dispositivo inválido']]);
    }
    // Si el teléfono estaba ligado a otra cuenta, pasa a la cuenta actual
    db()->prepare(
        'INSERT INTO dispositivos (usuario_id, token, plataforma) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE usuario_id = VALUES(usuario_id), plataforma = VALUES(plataforma), actualizado_en = NOW()'
    )->execute([$u['id'], $datos['token'], $datos['plataforma'] ?? 'android']);
    responder(['ok' => true, 'push_configurado' => FcmService::configurado()], 201);
}

/** DELETE /dispositivos  {token} */
function dispositivosEliminar(): void
{
    $u = usuarioActual();
    $token = (string) (entrada()['token'] ?? '');
    db()->prepare('DELETE FROM dispositivos WHERE usuario_id = ? AND token = ?')->execute([$u['id'], $token]);
    responder(['ok' => true]);
}

/** POST /dispositivos/prueba: manda un push de prueba a los teléfonos del usuario */
function dispositivosProbar(): void
{
    $u = usuarioActual();
    $st = db()->prepare('SELECT COUNT(*) FROM dispositivos WHERE usuario_id = ?');
    $st->execute([$u['id']]);
    $total = (int) $st->fetchColumn();
    if ($total === 0) {
        error('Este usuario no tiene teléfonos registrados. Abre la app en Android y acepta las notificaciones.', 409);
    }
    // Se guarda en el módulo de notificaciones y crearNotificacion() dispara el push
    crearNotificacion($u['id'], null, 'sistema', 'Notificación de prueba',
        'Si ves esto en tu celular, Firebase Cloud Messaging está funcionando.', 'push-prueba-' . time());
    responder(['ok' => true, 'dispositivos' => $total, 'simulado' => !FcmService::configurado()]);
}
