<?php
// =====================================================
// Notificaciones
// =====================================================

/** Genera recordatorios automáticos de tareas y eventos próximos */
function generarRecordatorios(int $usuarioId): void
{
    $db = db();

    // Tareas que vencen en los próximos 2 días
    $st = $db->prepare(
        "SELECT t.id, t.titulo, t.fecha_limite, e.id evento_id, e.nombre evento
           FROM tareas t JOIN eventos e ON e.id = t.evento_id
          WHERE e.usuario_id = ? AND t.completada = 0
            AND t.fecha_limite BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 2 DAY)"
    );
    $st->execute([$usuarioId]);
    foreach ($st->fetchAll() as $t) {
        crearNotificacion($usuarioId, (int) $t['evento_id'], 'tarea', 'Tarea por vencer',
            sprintf('"%s" de %s vence el %s.', $t['titulo'], $t['evento'], date('d/m/Y', strtotime($t['fecha_limite']))),
            'tarea-prox-' . $t['id'] . '-' . $t['fecha_limite']);
    }

    // Tareas vencidas
    $st = $db->prepare(
        "SELECT t.id, t.titulo, t.fecha_limite, e.id evento_id, e.nombre evento
           FROM tareas t JOIN eventos e ON e.id = t.evento_id
          WHERE e.usuario_id = ? AND t.completada = 0 AND t.fecha_limite < CURDATE()"
    );
    $st->execute([$usuarioId]);
    foreach ($st->fetchAll() as $t) {
        crearNotificacion($usuarioId, (int) $t['evento_id'], 'tarea', 'Tarea vencida',
            sprintf('"%s" de %s venció el %s.', $t['titulo'], $t['evento'], date('d/m/Y', strtotime($t['fecha_limite']))),
            'tarea-venc-' . $t['id'] . '-' . $t['fecha_limite']);
    }

    // Pagos próximos: gastos sin pagar con fecha de pago en los próximos 3 días
    $st = $db->prepare(
        "SELECT g.id, g.concepto, g.monto, g.fecha, e.id evento_id, e.nombre evento
           FROM gastos g JOIN eventos e ON e.id = g.evento_id
          WHERE e.usuario_id = ? AND g.pagado = 0 AND e.estado IN ('planeacion','confirmado')
            AND g.fecha BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 3 DAY)"
    );
    $st->execute([$usuarioId]);
    foreach ($st->fetchAll() as $g) {
        $dias = (int) ((strtotime($g['fecha']) - strtotime(date('Y-m-d'))) / 86400);
        $cuando = $dias === 0 ? 'hoy' : ($dias === 1 ? 'mañana' : "en $dias días");
        crearNotificacion($usuarioId, (int) $g['evento_id'], 'pago', 'Pago próximo',
            sprintf('"%s" de %s por $%s vence %s.', $g['concepto'], $g['evento'], number_format((float) $g['monto'], 2), $cuando),
            'pago-prox-' . $g['id'] . '-' . $g['fecha']);
    }

    // Eventos en los próximos 7 días
    $st = $db->prepare(
        "SELECT id, nombre, fecha FROM eventos
          WHERE usuario_id = ? AND estado IN ('planeacion','confirmado')
            AND fecha BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)"
    );
    $st->execute([$usuarioId]);
    foreach ($st->fetchAll() as $e) {
        $dias = (int) ((strtotime($e['fecha']) - strtotime(date('Y-m-d'))) / 86400);
        $cuando = $dias === 0 ? 'es hoy' : ($dias === 1 ? 'es mañana' : "es en $dias días");
        crearNotificacion($usuarioId, (int) $e['id'], 'evento', 'Evento próximo',
            sprintf('"%s" %s.', $e['nombre'], $cuando),
            'evento-prox-' . $e['id'] . '-' . $e['fecha']);
    }
}

function notificacionesListar(): void
{
    $u = usuarioActual();
    generarRecordatorios($u['id']);
    $st = db()->prepare(
        'SELECT n.*, e.nombre evento FROM notificaciones n
           LEFT JOIN eventos e ON e.id = n.evento_id
          WHERE n.usuario_id = ? ORDER BY n.leida ASC, n.creado_en DESC, n.id DESC LIMIT 100'
    );
    $st->execute([$u['id']]);
    responder(array_map('normalizarFila', $st->fetchAll()));
}

function notificacionesContador(): void
{
    $u = usuarioActual();
    generarRecordatorios($u['id']);
    $st = db()->prepare('SELECT COUNT(*) FROM notificaciones WHERE usuario_id = ? AND leida = 0');
    $st->execute([$u['id']]);
    responder(['no_leidas' => (int) $st->fetchColumn()]);
}

function notificacionesMarcarLeida(int $id): void
{
    $u = usuarioActual();
    db()->prepare('UPDATE notificaciones SET leida = 1 WHERE id = ? AND usuario_id = ?')->execute([$id, $u['id']]);
    responder(['ok' => true]);
}

function notificacionesLeerTodas(): void
{
    $u = usuarioActual();
    db()->prepare('UPDATE notificaciones SET leida = 1 WHERE usuario_id = ?')->execute([$u['id']]);
    responder(['ok' => true]);
}

function notificacionesEliminar(int $id): void
{
    $u = usuarioActual();
    db()->prepare('DELETE FROM notificaciones WHERE id = ? AND usuario_id = ?')->execute([$id, $u['id']]);
    responder(['ok' => true]);
}
