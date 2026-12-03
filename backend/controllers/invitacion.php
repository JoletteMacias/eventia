<?php
// =====================================================
// Invitación digital pública (sin login) y confirmación de asistencia
// =====================================================

function invitacionBuscar(string $token): array
{
    if (!preg_match('/^[a-f0-9]{32}$/', $token)) {
        error('Invitación no encontrada', 404);
    }
    $st = db()->prepare(
        'SELECT i.id, i.nombre, i.acompanantes, i.estado, i.mensaje, i.respondido_en, i.token_expira_en,
                e.id evento_id, e.usuario_id, e.nombre evento, e.tipo, e.descripcion, e.fecha, e.hora, e.lugar,
                e.lat, e.lng, e.place_id, e.imagen_clave, e.estado estado_evento,
                u.nombre organizador
           FROM invitados i
           JOIN eventos e  ON e.id = i.evento_id
           JOIN usuarios u ON u.id = e.usuario_id
          WHERE i.token = ?'
    );
    $st->execute([$token]);
    $inv = $st->fetch();
    if (!$inv) {
        // Muchos 404 seguidos desde la misma IP indican que alguien intenta adivinar enlaces
        logSeguridad('invitacion_no_encontrada');
        error('Invitación no encontrada', 404);
    }
    // Vigencia limitada del enlace
    if (!empty($inv['token_expira_en']) && strtotime($inv['token_expira_en']) <= time()) {
        logSeguridad('invitacion_vencida', ['invitado' => (int) $inv['id']]);
        error('Esta invitación ya venció', 410);
    }
    return $inv;
}

function invitacionVer(string $token): void
{
    $inv = invitacionBuscar($token);
    $st = db()->prepare('SELECT actividad, hora_inicio, hora_fin FROM cronograma WHERE evento_id = ? ORDER BY hora_inicio');
    $st->execute([$inv['evento_id']]);

    responder([
        'invitado' => [
            'nombre'        => $inv['nombre'],
            'acompanantes'  => (int) $inv['acompanantes'],
            'estado'        => $inv['estado'],
            'mensaje'       => $inv['mensaje'],
            'respondido_en' => $inv['respondido_en'],
        ],
        'evento' => [
            'nombre'      => $inv['evento'],
            'tipo'        => $inv['tipo'],
            'descripcion' => $inv['descripcion'],
            'fecha'       => $inv['fecha'],
            'hora'        => $inv['hora'],
            'lugar'       => $inv['lugar'],
            'lat'         => $inv['lat'] !== null ? (float) $inv['lat'] : null,
            'lng'         => $inv['lng'] !== null ? (float) $inv['lng'] : null,
            'place_id'    => $inv['place_id'],
            'imagen_url'  => urlImagen($inv['imagen_clave'], 'portada', 3600),
            'estado'      => $inv['estado_evento'],
            'organizador' => $inv['organizador'],
            'cronograma'  => $st->fetchAll(),
        ],
        'vigente_hasta' => $inv['token_expira_en'],
        // Solo se manda si hay pronóstico (OpenWeather da 5 días); a la invitación no le sirve el "motivo"
        'clima'         => climaParaInvitacion($inv),
    ]);
}

function invitacionResponder(string $token): void
{
    $inv = invitacionBuscar($token);
    if ($inv['estado_evento'] === 'cancelado' || $inv['estado_evento'] === 'realizado') {
        error('Este evento ya no acepta confirmaciones', 409);
    }

    $datos = validar(entrada(), [
        'asistira'     => ['tipo' => 'bool', 'req' => true],
        'acompanantes' => ['tipo' => 'int', 'default' => 0],
        'mensaje'      => ['tipo' => 'string', 'max' => 500],
    ]);
    if (($datos['acompanantes'] ?? 0) > 20) {
        error('Datos inválidos', 422, ['campos' => ['acompanantes' => 'Máximo 20 acompañantes']]);
    }

    $estado = $datos['asistira'] ? 'confirmado' : 'rechazado';
    $acomp  = $datos['asistira'] ? ($datos['acompanantes'] ?? 0) : 0;

    db()->prepare(
        'UPDATE invitados SET estado = ?, acompanantes = ?, mensaje = ?, respondido_en = NOW() WHERE id = ?'
    )->execute([$estado, $acomp, $datos['mensaje'] ?? null, $inv['id']]);

    $texto = $datos['asistira']
        ? sprintf('%s confirmó su asistencia a "%s"%s.', $inv['nombre'], $inv['evento'],
            $acomp > 0 ? " con $acomp acompañante" . ($acomp > 1 ? 's' : '') : '')
        : sprintf('%s no podrá asistir a "%s".', $inv['nombre'], $inv['evento']);

    crearNotificacion((int) $inv['usuario_id'], (int) $inv['evento_id'], 'rsvp',
        $datos['asistira'] ? 'Asistencia confirmada' : 'Invitación rechazada',
        $texto, 'rsvp-' . $inv['id'] . '-' . time());

    invitacionVer($token);
}

function climaParaInvitacion(array $inv): ?array
{
    if (in_array($inv['estado_evento'], ['cancelado', 'realizado'], true)) {
        return null;
    }
    try {
        $c = ClimaService::paraEvento($inv['fecha'], $inv['hora'], $inv['lat'], $inv['lng']);
        return !empty($c['disponible']) ? $c : null;
    } catch (Throwable $e) {
        return null;
    }
}
