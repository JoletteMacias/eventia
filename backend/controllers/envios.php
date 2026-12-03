<?php
// =====================================================
// Envío de invitaciones y recordatorios por correo (Brevo) o SMS (Twilio) y renovación de enlaces
// =====================================================

function invitadoConEvento(int $invitadoId): array
{
    $inv = recursoObtenerPropio('invitados', $invitadoId);
    $ev = eventoPropio((int) $inv['evento_id']);
    return [$inv, $ev];
}

/** Envía la invitación de un invitado por el canal indicado */
function enviarInvitacion(array $inv, array $ev, string $canal, string $organizador): array
{
    if (in_array($ev['estado'], ['cancelado', 'realizado'], true)) {
        return ['ok' => false, 'error' => 'El evento ya no acepta confirmaciones'];
    }
    if (!empty($inv['token_expira_en']) && strtotime($inv['token_expira_en']) <= time()) {
        return ['ok' => false, 'error' => 'El enlace venció; genera uno nuevo'];
    }
    $destino = $canal === 'sms' ? (string) $inv['telefono'] : (string) $inv['email'];
    if ($destino === '') {
        return ['ok' => false, 'error' => $canal === 'sms' ? 'Sin teléfono' : 'Sin correo'];
    }
    $m = Notificador::mensajeInvitacion($inv, $ev, $organizador);
    $r = CanalFactory::crear($canal)->enviar($destino, $m['asunto'], $m['texto'], [
        'html'     => $m['html'],
        'opciones' => ['nombre' => $inv['nombre'], 'etiquetas' => ['invitacion', 'evento-' . $ev['id']]],
    ]);
    if ($r['ok']) {
        db()->prepare('UPDATE invitados SET enviado_en = NOW(), enviado_por = ? WHERE id = ?')->execute([$canal, $inv['id']]);
    }
    return $r;
}

function validarCanal(): string
{
    $canal = entrada()['canal'] ?? '';
    if (!in_array($canal, ['correo', 'sms'], true)) {
        error('Datos inválidos', 422, ['campos' => ['canal' => 'Usa "correo" o "sms"']]);
    }
    return $canal;
}

/** POST /invitados/{id}/enviar  {canal: correo|sms} */
function invitadosEnviar(int $id): void
{
    $canal = validarCanal();
    [$inv, $ev] = invitadoConEvento($id);
    $r = enviarInvitacion($inv, $ev, $canal, usuarioActual()['nombre']);
    if (!$r['ok']) {
        error($r['error'] ?? 'No se pudo enviar', 422);
    }
    responder(['ok' => true, 'simulado' => $r['simulado'] ?? false]);
}

/** POST /eventos/{id}/invitaciones/enviar  {canal, solo_pendientes?: true, solo_no_enviados?: false} */
function eventosEnviarInvitaciones(int $eventoId): void
{
    $canal = validarCanal();
    $ev = eventoPropio($eventoId);
    $e = entrada();
    $sql = 'SELECT * FROM invitados WHERE evento_id = ?';
    if (($e['solo_pendientes'] ?? true) !== false) {
        $sql .= " AND estado = 'pendiente'";
    }
    if (($e['solo_no_enviados'] ?? false) === true) {
        $sql .= ' AND enviado_en IS NULL';
    }
    $sql .= $canal === 'sms' ? " AND telefono IS NOT NULL AND telefono <> ''" : " AND email IS NOT NULL AND email <> ''";
    $st = db()->prepare($sql . ' LIMIT 300');
    $st->execute([$eventoId]);

    $organizador = usuarioActual()['nombre'];
    $enviados = 0;
    $simulado = false;
    $fallidos = [];
    foreach ($st->fetchAll() as $inv) {
        $r = enviarInvitacion($inv, $ev, $canal, $organizador);
        if ($r['ok']) {
            $enviados++;
            $simulado = $simulado || ($r['simulado'] ?? false);
        } else {
            $fallidos[] = ['id' => (int) $inv['id'], 'nombre' => $inv['nombre'], 'error' => $r['error'] ?? 'Error'];
        }
    }
    responder(['enviados' => $enviados, 'fallidos' => $fallidos, 'simulado' => $simulado]);
}

/** POST /invitados/{id}/token: invalida el enlace anterior y crea uno nuevo */
function invitadosRegenerarToken(int $id): void
{
    [$inv, $ev] = invitadoConEvento($id);
    db()->prepare('UPDATE invitados SET token = ?, token_expira_en = ?, enviado_en = NULL, enviado_por = NULL WHERE id = ?')
        ->execute([bin2hex(random_bytes(16)), vigenciaInvitacion($ev['fecha']), $id]);
    logSeguridad('token_invitacion_regenerado', ['invitado' => $id]);
    recursoResponderFila('invitados', $id);
}

/** Envía el recordatorio (correo con clima) a un invitado confirmado y lo marca como recordado */
function enviarRecordatorio(array $inv, array $ev, ?array $clima): array
{
    $m = Notificador::mensajeRecordatorio($inv, $ev, $clima);
    if (!empty($inv['email'])) {
        $r = CanalFactory::crear('correo')->enviar($inv['email'], $m['asunto'], $m['texto'], [
            'html'     => $m['html'],
            'opciones' => ['nombre' => $inv['nombre'], 'etiquetas' => ['recordatorio', 'evento-' . $ev['id']]],
        ]);
    } elseif (!empty($inv['telefono'])) {
        $r = CanalFactory::crear('sms')->enviar($inv['telefono'], 'Recordatorio', $m['texto']);
    } else {
        return ['ok' => false, 'error' => 'Sin correo ni teléfono'];
    }
    if ($r['ok']) {
        db()->prepare('UPDATE invitados SET recordatorio_en = NOW() WHERE id = ?')->execute([$inv['id']]);
    }
    return $r;
}

/** POST /eventos/{id}/recordatorios/enviar: recordatorio manual a todos los confirmados */
function eventosEnviarRecordatorios(int $eventoId): void
{
    $ev = eventoPropio($eventoId);
    if (in_array($ev['estado'], ['cancelado', 'realizado'], true) || $ev['fecha'] < date('Y-m-d')) {
        error('El evento ya pasó o está cancelado', 422);
    }
    $st = db()->prepare("SELECT * FROM invitados WHERE evento_id = ? AND estado = 'confirmado'
                           AND ((email IS NOT NULL AND email <> '') OR (telefono IS NOT NULL AND telefono <> '')) LIMIT 300");
    $st->execute([$eventoId]);
    $clima = ClimaService::paraEvento($ev['fecha'], $ev['hora'], $ev['lat'], $ev['lng']);
    $clima = !empty($clima['disponible']) ? $clima : null;

    $enviados = 0;
    $simulado = false;
    $fallidos = [];
    foreach ($st->fetchAll() as $inv) {
        $r = enviarRecordatorio($inv, $ev, $clima);
        if ($r['ok']) {
            $enviados++;
            $simulado = $simulado || ($r['simulado'] ?? false);
        } else {
            $fallidos[] = ['id' => (int) $inv['id'], 'nombre' => $inv['nombre'], 'error' => $r['error'] ?? 'Error'];
        }
    }
    responder(['enviados' => $enviados, 'fallidos' => $fallidos, 'simulado' => $simulado, 'con_clima' => $clima !== null]);
}
