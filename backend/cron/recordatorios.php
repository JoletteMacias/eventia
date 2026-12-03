<?php
// =====================================================
// Tarea programada: alertas automáticas de Eventia
// Ejecutar cada hora desde la línea de comandos (nunca desde el navegador):
//   Linux/AWS (crontab -e):  0 * * * * php /var/www/eventia/backend/cron/recordatorios.php
//   Windows (Programador de tareas): C:\xampp\php\php.exe C:\xampp\htdocs\eventia\backend\cron\recordatorios.php
// Genera: tareas por vencer/vencidas, pagos próximos, eventos próximos, conflictos de horario
// (con push por Firebase), clima del día (OpenWeather) y recordatorios por correo (Brevo) o SMS
// a los invitados confirmados.
// =====================================================

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('Solo desde la línea de comandos');
}

require dirname(__DIR__) . '/core/bootstrap.php';

$inicio = microtime(true);
$db = db();

// 1) Alertas del organizador
$usuarios = $db->query(
    "SELECT DISTINCT usuario_id FROM eventos WHERE estado IN ('planeacion','confirmado') AND fecha >= CURDATE() - INTERVAL 7 DAY"
)->fetchAll(PDO::FETCH_COLUMN);
foreach ($usuarios as $uid) {
    generarRecordatorios((int) $uid);
}

// 2) Conflictos de horario de eventos futuros
$eventos = $db->query("SELECT * FROM eventos WHERE estado IN ('planeacion','confirmado') AND fecha >= CURDATE()")->fetchAll();
foreach ($eventos as $ev) {
    notificarConflictos($ev);
}

// 3) Recordatorio a invitados confirmados un día antes del evento
//    Correo con Brevo (incluye el clima de OpenWeather); si no tiene correo, SMS con Twilio.
$st = $db->query(
    "SELECT i.*, e.id evento_id FROM invitados i JOIN eventos e ON e.id = i.evento_id
      WHERE i.estado = 'confirmado' AND i.recordatorio_en IS NULL
        AND e.estado IN ('planeacion','confirmado') AND e.fecha = CURDATE() + INTERVAL 1 DAY"
);
$recordatorios = 0;
$eventosCache = [];
foreach ($st->fetchAll() as $inv) {
    $eid = (int) $inv['evento_id'];
    if (!isset($eventosCache[$eid])) {
        $q = $db->prepare('SELECT * FROM eventos WHERE id = ?');
        $q->execute([$eid]);
        $ev = $q->fetch();
        $clima = ClimaService::paraEvento($ev['fecha'], $ev['hora'], $ev['lat'], $ev['lng']);
        $eventosCache[$eid] = [$ev, !empty($clima['disponible']) ? $clima : null];
        // Aviso al organizador con el clima del día
        if ($eventosCache[$eid][1]) {
            crearNotificacion((int) $ev['usuario_id'], $eid, 'evento', 'Clima de mañana',
                "\"{$ev['nombre']}\": " . ClimaService::resumenTexto($eventosCache[$eid][1]), 'clima-' . $eid . '-' . $ev['fecha']);
        }
    }
    [$ev, $clima] = $eventosCache[$eid];
    if (enviarRecordatorio($inv, $ev, $clima)['ok']) {
        $recordatorios++;
    }
}

// 4) Limpieza
$db->exec('DELETE FROM sesiones WHERE expira_en < NOW()');
$db->exec('DELETE FROM intentos_login WHERE actualizado_en < NOW() - INTERVAL 1 DAY');

printf("[%s] Usuarios: %d · Eventos revisados: %d · Recordatorios a invitados: %d · %.2fs\n",
    date('Y-m-d H:i'), count($usuarios), count($eventos), $recordatorios, microtime(true) - $inicio);
