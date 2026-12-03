<?php
// =====================================================
// Eventos
// =====================================================

const ESQUEMA_EVENTO = [
    'nombre'      => ['tipo' => 'string', 'req' => true, 'max' => 150],
    'tipo'        => ['tipo' => 'enum', 'opciones' => ['social', 'academico', 'empresarial', 'otro'], 'default' => 'social'],
    'descripcion' => ['tipo' => 'string', 'max' => 2000],
    'fecha'       => ['tipo' => 'date', 'req' => true],
    'hora'        => ['tipo' => 'time'],
    'lugar'       => ['tipo' => 'string', 'max' => 200],
    'lat'         => ['tipo' => 'lat'],
    'lng'         => ['tipo' => 'lng'],
    'place_id'    => ['tipo' => 'string', 'max' => 300],
    'presupuesto' => ['tipo' => 'decimal', 'default' => 0],
    'estado'      => ['tipo' => 'enum', 'opciones' => ['planeacion', 'confirmado', 'realizado', 'cancelado'], 'default' => 'planeacion'],
];

/** Resumen numérico del evento (invitados, gastos, tareas) */
function resumenEvento(int $eventoId, float $presupuesto): array
{
    $db = db();

    $st = $db->prepare(
        "SELECT COUNT(*) total,
                COALESCE(SUM(estado='confirmado'),0) confirmados,
                COALESCE(SUM(estado='pendiente'),0)  pendientes,
                COALESCE(SUM(estado='rechazado'),0)  rechazados,
                COALESCE(SUM(CASE WHEN estado='confirmado' THEN 1 + acompanantes ELSE 0 END),0) asistentes
           FROM invitados WHERE evento_id = ?"
    );
    $st->execute([$eventoId]);
    $inv = array_map('intval', $st->fetch());

    $st = $db->prepare(
        'SELECT COALESCE(SUM(monto),0) gastado,
                COALESCE(SUM(CASE WHEN pagado=1 THEN monto ELSE 0 END),0) pagado
           FROM gastos WHERE evento_id = ?'
    );
    $st->execute([$eventoId]);
    $g = $st->fetch();
    $gastado = (float) $g['gastado'];

    $st = $db->prepare(
        'SELECT COUNT(*) total, COALESCE(SUM(completada=1),0) completadas,
                COALESCE(SUM(completada=0 AND fecha_limite < CURDATE()),0) vencidas
           FROM tareas WHERE evento_id = ?'
    );
    $st->execute([$eventoId]);
    $t = array_map('intval', $st->fetch());

    $st = $db->prepare('SELECT COUNT(*) FROM proveedores WHERE evento_id = ?');
    $st->execute([$eventoId]);
    $prov = (int) $st->fetchColumn();

    $st = $db->prepare('SELECT categoria, SUM(monto) total FROM gastos WHERE evento_id = ? GROUP BY categoria ORDER BY total DESC');
    $st->execute([$eventoId]);
    $categorias = array_map(fn($r) => ['categoria' => $r['categoria'], 'total' => (float) $r['total']], $st->fetchAll());

    return [
        'invitados'   => $inv,
        'presupuesto' => [
            'total'      => $presupuesto,
            'gastado'    => $gastado,
            'pagado'     => (float) $g['pagado'],
            'disponible' => round($presupuesto - $gastado, 2),
            'porcentaje' => $presupuesto > 0 ? round($gastado / $presupuesto * 100, 1) : 0,
            'categorias' => $categorias,
        ],
        'tareas'      => $t,
        'proveedores' => $prov,
    ];
}

function eventosListar(): void
{
    $u = usuarioActual();
    $st = db()->prepare(
        "SELECT e.*,
                (SELECT COUNT(*) FROM invitados i WHERE i.evento_id = e.id) total_invitados,
                (SELECT COUNT(*) FROM invitados i WHERE i.evento_id = e.id AND i.estado='confirmado') confirmados,
                (SELECT COALESCE(SUM(monto),0) FROM gastos g WHERE g.evento_id = e.id) gastado,
                (SELECT COUNT(*) FROM tareas t WHERE t.evento_id = e.id AND t.completada = 0) tareas_pendientes
           FROM eventos e
          WHERE e.usuario_id = ?
          ORDER BY (e.fecha < CURDATE()), e.fecha ASC"
    );
    $st->execute([$u['id']]);
    $filas = array_map(function ($r) {
        $r = eventoPublico($r);
        $r['total_invitados']   = (int) $r['total_invitados'];
        $r['confirmados']       = (int) $r['confirmados'];
        $r['gastado']           = (float) $r['gastado'];
        $r['tareas_pendientes'] = (int) $r['tareas_pendientes'];
        return $r;
    }, $st->fetchAll());
    responder($filas);
}

/** Prepara un evento para el JSON: números, URL temporal de la imagen y sin claves internas */
function eventoPublico(array $ev): array
{
    $ev = normalizarFila($ev);
    $ev['imagen_url'] = urlImagen($ev['imagen_clave'] ?? null, 'portada', 900);
    unset($ev['imagen_clave']);
    return $ev;
}

function eventosObtener(int $id): void
{
    $raw = eventoPropio($id);
    $ev = eventoPublico($raw);
    $ev['resumen'] = resumenEvento($id, (float) $ev['presupuesto']);
    $ev['conflictos'] = array_map(fn($o) => ['id' => (int) $o['id'], 'nombre' => $o['nombre'], 'hora' => $o['hora']], eventosEnConflicto($raw));
    responder($ev);
}

function eventosCrear(): void
{
    $u = usuarioActual();
    $datos = validar(entrada(), ESQUEMA_EVENTO);
    $datos['usuario_id'] = $u['id'];

    $campos = array_keys($datos);
    $sql = 'INSERT INTO eventos (`' . implode('`,`', $campos) . '`) VALUES (' .
        implode(',', array_fill(0, count($campos), '?')) . ')';
    db()->prepare($sql)->execute(array_values($datos));
    $id = (int) db()->lastInsertId();

    crearNotificacion($u['id'], $id, 'evento', 'Evento creado',
        sprintf('"%s" quedó registrado para el %s.', $datos['nombre'], date('d/m/Y', strtotime($datos['fecha']))),
        'evento-creado-' . $id);
    notificarConflictos(eventoPropio($id));

    eventosObtener($id);
}

function eventosActualizar(int $id): void
{
    $antes = eventoPropio($id);
    $datos = validar(entrada(), ESQUEMA_EVENTO, true);
    if ($datos) {
        $sets = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($datos)));
        $vals = array_values($datos);
        $vals[] = $id;
        db()->prepare("UPDATE eventos SET $sets WHERE id = ?")->execute($vals);
    }
    // Si cambió la fecha, los enlaces de invitación se ajustan a la nueva fecha
    if (isset($datos['fecha']) && $datos['fecha'] !== $antes['fecha']) {
        db()->prepare('UPDATE invitados SET token_expira_en = ? WHERE evento_id = ?')
            ->execute([vigenciaInvitacion($datos['fecha']), $id]);
    }
    $despues = eventoPropio($id);
    if ($despues['fecha'] !== $antes['fecha'] || $despues['hora'] !== $antes['hora'] || $despues['estado'] !== $antes['estado']) {
        notificarConflictos($despues);
    }
    if (array_key_exists('presupuesto', $datos)) {
        revisarPresupuesto($despues);
    }
    eventosObtener($id);
}

function eventosEliminar(int $id): void
{
    $ev = eventoPropio($id);
    // Borrar también los archivos guardados (imagen y comprobantes)
    $st = db()->prepare('SELECT comprobante_clave FROM gastos WHERE evento_id = ? AND comprobante_clave IS NOT NULL');
    $st->execute([$id]);
    $claves = array_merge($st->fetchAll(PDO::FETCH_COLUMN), $ev['imagen_clave'] ? [$ev['imagen_clave']] : []);
    db()->prepare('DELETE FROM eventos WHERE id = ?')->execute([$id]);
    foreach ($claves as $c) {
        eliminarArchivo($c);
    }
    responder(['ok' => true]);
}

/** Conflictos de horario del evento: cronograma empalmado y otros eventos del mismo día */
function eventosConflictos(int $id): void
{
    $ev = eventoPropio($id);
    $st = db()->prepare('SELECT id, actividad, hora_inicio, hora_fin FROM cronograma WHERE evento_id = ? ORDER BY hora_inicio');
    $st->execute([$id]);
    $acts = $st->fetchAll();
    $mapa = Conflictos::cronograma($acts);
    responder([
        'eventos'    => array_map(fn($o) => ['id' => (int) $o['id'], 'nombre' => $o['nombre'], 'hora' => $o['hora']], eventosEnConflicto($ev)),
        'cronograma' => array_map(fn($k, $v) => ['id' => (int) $k, 'con' => $v], array_keys($mapa), $mapa),
    ]);
}

/** Enlaces de Google Calendar para el evento y cada actividad del cronograma */
function eventosCalendario(int $id): void
{
    $ev = eventoPropio($id);
    $st = db()->prepare('SELECT * FROM cronograma WHERE evento_id = ? ORDER BY hora_inicio');
    $st->execute([$id]);
    $acts = $st->fetchAll();
    $lugar = (string) ($ev['lugar'] ?? '');

    if ($ev['hora']) {
        [$i, $f] = Calendario::rango($ev['fecha'], $ev['hora'], null, Conflictos::DURACION_EVENTO_MIN);
        $urlEvento = Calendario::urlGoogle($ev['nombre'], $i, $f, (string) $ev['descripcion'], $lugar);
    } else {
        $urlEvento = Calendario::urlGoogleDiaCompleto($ev['nombre'], $ev['fecha'], (string) $ev['descripcion'], $lugar);
    }
    $actividades = array_map(function ($a) use ($ev, $lugar) {
        [$i, $f] = Calendario::rango($ev['fecha'], $a['hora_inicio'], $a['hora_fin']);
        return [
            'id'  => (int) $a['id'],
            'url' => Calendario::urlGoogle($a['actividad'] . ' · ' . $ev['nombre'], $i, $f,
                trim(($a['descripcion'] ?? '') . ($a['responsable'] ? "\nResponsable: {$a['responsable']}" : '')), $lugar),
        ];
    }, $acts);
    responder(['evento' => $urlEvento, 'actividades' => $actividades]);
}

/** Descarga del cronograma completo como archivo .ics (Google Calendar > Importar) */
function eventosIcs(int $id): void
{
    $ev = eventoPropio($id);
    $st = db()->prepare('SELECT * FROM cronograma WHERE evento_id = ? ORDER BY hora_inicio');
    $st->execute([$id]);
    $base = function_exists('iconv') ? (string) @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $ev['nombre']) : $ev['nombre'];
    $nombre = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($base)), '-') ?: 'evento';
    header('Content-Type: text/calendar; charset=utf-8');
    header('Content-Disposition: attachment; filename="' . $nombre . '.ics"');
    echo Calendario::ics($ev, $st->fetchAll());
    exit;
}

/** Sube la foto de portada del evento (JPG, PNG o WEBP) a Cloudinary (o a S3 / carpeta local) */
function eventosSubirImagen(int $id): void
{
    $ev = eventoPropio($id);
    [$tmp, $mime, $ext] = validarArchivoSubido('archivo', ['image/jpeg', 'image/png', 'image/webp']);
    $alm = AlmacenamientoFactory::imagenes();
    $clave = nuevaClaveImagen($alm, 'invitaciones', $id, $ext);
    $alm->guardar($tmp, $clave, $mime);
    db()->prepare('UPDATE eventos SET imagen_clave = ? WHERE id = ?')->execute([$clave, $id]);
    eliminarArchivo($ev['imagen_clave']);
    eventosObtener($id);
}

function eventosEliminarImagen(int $id): void
{
    $ev = eventoPropio($id);
    if ($ev['imagen_clave']) {
        eliminarArchivo($ev['imagen_clave']);
        db()->prepare('UPDATE eventos SET imagen_clave = NULL WHERE id = ?')->execute([$id]);
    }
    eventosObtener($id);
}

/** GET /eventos/{id}/clima: pronóstico de OpenWeather para el día y la hora del evento */
function eventosClima(int $id): void
{
    $ev = eventoPropio($id);
    responder(ClimaService::paraEvento($ev['fecha'], $ev['hora'], $ev['lat'], $ev['lng']));
}
