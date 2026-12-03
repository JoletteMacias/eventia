<?php
// =====================================================
// Directorio de proveedores para el organizador
// Buscar por servicio y precio, ver perfil y reseñas, pedir cotización,
// aceptar / rechazar y calificar (historias 3, 4 y 5 de la ficha de claridad)
// =====================================================

/**
 * GET /directorio?categoria=&q=&precio_max=&evento_id=&orden=relevancia|precio|calificacion|distancia
 * Los proveedores con plan activo aparecen primero (destacados).
 */
function directorioBuscar(): void
{
    $u = usuarioActual();
    $where = ['p.publicado = 1'];
    $params = [];

    $categoria = (string) ($_GET['categoria'] ?? '');
    if ($categoria !== '') {
        if (!isset(CATEGORIAS_PROVEEDOR[$categoria])) {
            error('Categoría no válida', 422);
        }
        $where[] = 'p.categoria = ?';
        $params[] = $categoria;
    }
    $q = trim(mb_substr((string) ($_GET['q'] ?? ''), 0, 80));
    if ($q !== '') {
        $where[] = '(p.nombre_negocio LIKE ? OR p.descripcion LIKE ? OR EXISTS (SELECT 1 FROM servicios_proveedor s WHERE s.perfil_id = p.id AND s.nombre LIKE ?))';
        $like = '%' . addcslashes($q, '%_\\') . '%';
        array_push($params, $like, $like, $like);
    }
    if (isset($_GET['precio_max']) && is_numeric($_GET['precio_max'])) {
        $where[] = '(p.precio_desde IS NULL OR p.precio_desde <= ?)';
        $params[] = (float) $_GET['precio_max'];
    }

    // Distancia al lugar del evento (fórmula de Haversine), si el evento tiene ubicación
    $distancia = 'NULL';
    $evParams = [];
    if (!empty($_GET['evento_id']) && ctype_digit((string) $_GET['evento_id'])) {
        $st = db()->prepare('SELECT lat, lng FROM eventos WHERE id = ? AND usuario_id = ?');
        $st->execute([(int) $_GET['evento_id'], $u['id']]);
        $ev = $st->fetch();
        if ($ev && $ev['lat'] !== null) {
            $distancia = '(6371 * ACOS(LEAST(1, COS(RADIANS(?)) * COS(RADIANS(p.lat)) * COS(RADIANS(p.lng) - RADIANS(?)) + SIN(RADIANS(?)) * SIN(RADIANS(p.lat)))))';
            $evParams = [(float) $ev['lat'], (float) $ev['lng'], (float) $ev['lat']];
        }
    }

    $orden = match ($_GET['orden'] ?? 'relevancia') {
        'precio'       => 'destacado DESC, p.precio_desde IS NULL, p.precio_desde ASC',
        'calificacion' => 'destacado DESC, promedio IS NULL, promedio DESC, num_resenas DESC',
        'distancia'    => 'destacado DESC, distancia_km IS NULL, distancia_km ASC',
        default        => 'destacado DESC, promedio IS NULL, promedio DESC, num_resenas DESC, p.nombre_negocio ASC',
    };

    $sql = "SELECT p.*, (p.destacado_hasta IS NOT NULL AND p.destacado_hasta > NOW()) destacado,
                   (SELECT AVG(calificacion) FROM resenas r WHERE r.perfil_id = p.id) promedio,
                   (SELECT COUNT(*) FROM resenas r WHERE r.perfil_id = p.id) num_resenas,
                   (SELECT s.unidad FROM servicios_proveedor s WHERE s.perfil_id = p.id ORDER BY s.precio LIMIT 1) unidad_desde,
                   " . ($distancia === 'NULL' ? 'NULL' : "IF(p.lat IS NULL, NULL, $distancia)") . " distancia_km
              FROM perfiles_proveedor p
             WHERE " . implode(' AND ', $where) . "
             ORDER BY $orden
             LIMIT 100";
    $st = db()->prepare($sql);
    $st->execute(array_merge($evParams, $params));
    responder(array_map(function ($p) {
        $p = presentarPerfil($p);
        unset($p['usuario_id'], $p['destacado_hasta'], $p['telefono'], $p['whatsapp'], $p['email']);
        return $p;
    }, $st->fetchAll()));
}

function perfilPublicado(int $id): array
{
    $st = db()->prepare('SELECT * FROM perfiles_proveedor WHERE id = ? AND publicado = 1');
    $st->execute([$id]);
    $p = $st->fetch();
    if (!$p) {
        error('Proveedor no encontrado', 404);
    }
    return $p;
}

/** GET /directorio/{id}: perfil completo con servicios, fotos y reseñas (registra la visita) */
function directorioPerfil(int $id): void
{
    $u = usuarioActual();
    $p = perfilPublicado($id);
    if ((int) $p['usuario_id'] !== $u['id']) {
        db()->prepare('INSERT IGNORE INTO visitas_perfil (perfil_id, visitante_id, fecha) VALUES (?, ?, CURDATE())')
            ->execute([$id, $u['id']]);
    }
    $perfil = presentarPerfil($p, true);
    unset($perfil['usuario_id'], $perfil['destacado_hasta']);

    $st = db()->prepare(
        'SELECT r.id, r.calificacion, r.comentario, r.creado_en, u.nombre autor
           FROM resenas r JOIN usuarios u ON u.id = r.usuario_id
          WHERE r.perfil_id = ? ORDER BY r.creado_en DESC LIMIT 50'
    );
    $st->execute([$id]);
    $perfil['resenas'] = array_map(fn($r) => ['id' => (int) $r['id'], 'calificacion' => (int) $r['calificacion']] + $r, $st->fetchAll());

    // ¿Este organizador ya puede calificar? (pidió cotización y le respondieron)
    $st = db()->prepare("SELECT COUNT(*) FROM solicitudes WHERE perfil_id = ? AND organizador_id = ? AND estado IN ('respondida','aceptada','rechazada')");
    $st->execute([$id, $u['id']]);
    $perfil['puede_resenar'] = (int) $st->fetchColumn() > 0;
    $st = db()->prepare('SELECT calificacion, comentario FROM resenas WHERE perfil_id = ? AND usuario_id = ?');
    $st->execute([$id, $u['id']]);
    $perfil['mi_resena'] = $st->fetch() ?: null;
    responder($perfil);
}

/** POST /directorio/{id}/solicitudes: pedir cotización (historia 5) */
function directorioPedirCotizacion(int $id): void
{
    $u = requiereRol('organizador');
    $p = perfilPublicado($id);
    $d = validar(entrada(), [
        'mensaje'           => ['tipo' => 'string', 'req' => true, 'max' => 1000],
        'evento_id'         => ['tipo' => 'int'],
        'fecha_evento'      => ['tipo' => 'date'],
        'invitados_aprox'   => ['tipo' => 'int'],
        'presupuesto_aprox' => ['tipo' => 'decimal'],
    ]);
    if (!empty($d['evento_id'])) {
        $ev = eventoPropio((int) $d['evento_id']);
        $d['fecha_evento'] ??= $ev['fecha'];
    } else {
        $d['evento_id'] = null;
    }
    // Evita spam: máximo 10 solicitudes por hora por organizador
    $st = db()->prepare('SELECT COUNT(*) FROM solicitudes WHERE organizador_id = ? AND creado_en > NOW() - INTERVAL 1 HOUR');
    $st->execute([$u['id']]);
    if ((int) $st->fetchColumn() >= 10) {
        error('Enviaste muchas solicitudes en poco tiempo. Intenta más tarde.', 429);
    }

    db()->prepare(
        'INSERT INTO solicitudes (perfil_id, organizador_id, evento_id, mensaje, fecha_evento, invitados_aprox, presupuesto_aprox)
         VALUES (?, ?, ?, ?, ?, ?, ?)'
    )->execute([$id, $u['id'], $d['evento_id'], $d['mensaje'], $d['fecha_evento'] ?? null, $d['invitados_aprox'] ?? null, $d['presupuesto_aprox'] ?? null]);
    $sid = (int) db()->lastInsertId();

    crearNotificacion((int) $p['usuario_id'], null, 'solicitud', 'Nueva solicitud de cotización',
        sprintf('%s te pidió una cotización%s.', $u['nombre'],
            !empty($d['fecha_evento']) ? ' para el ' . date('d/m/Y', strtotime($d['fecha_evento'])) : ''),
        'sol-nueva-' . $sid);
    responder(solicitudDelOrganizador($sid, $u['id']), 201);
}

function solicitudDelOrganizador(int $id, int $usuarioId): array
{
    $st = db()->prepare(
        'SELECT s.*, p.nombre_negocio proveedor, p.categoria, p.telefono proveedor_telefono, p.whatsapp proveedor_whatsapp,
                p.email proveedor_email, e.nombre evento
           FROM solicitudes s JOIN perfiles_proveedor p ON p.id = s.perfil_id LEFT JOIN eventos e ON e.id = s.evento_id
          WHERE s.id = ? AND s.organizador_id = ?'
    );
    $st->execute([$id, $usuarioId]);
    $s = $st->fetch();
    if (!$s) {
        error('Solicitud no encontrada', 404);
    }
    $s = presentarSolicitud($s, false);
    $s['categoria_nombre'] = CATEGORIAS_PROVEEDOR[$s['categoria']] ?? $s['categoria'];
    return $s;
}

/** GET /solicitudes: cotizaciones que pidió el organizador */
function solicitudesListar(): void
{
    $u = usuarioActual();
    $st = db()->prepare('SELECT id FROM solicitudes WHERE organizador_id = ? ORDER BY creado_en DESC LIMIT 200');
    $st->execute([$u['id']]);
    responder(array_map(fn($id) => solicitudDelOrganizador((int) $id, $u['id']), $st->fetchAll(PDO::FETCH_COLUMN)));
}

/**
 * PUT /solicitudes/{id}  {estado: aceptada|rechazada|cancelada, agregar_a_evento?: true}
 * Al aceptar, el proveedor puede agregarse al evento como "contratado" con el monto cotizado.
 */
function solicitudesActualizar(int $id): void
{
    $u = usuarioActual();
    $s = solicitudDelOrganizador($id, $u['id']);
    $e = entrada();
    $estado = $e['estado'] ?? '';
    if (!in_array($estado, ['aceptada', 'rechazada', 'cancelada'], true)) {
        error('Datos inválidos', 422, ['campos' => ['estado' => 'Usa aceptada, rechazada o cancelada']]);
    }
    if (in_array($s['estado'], ['aceptada', 'rechazada', 'cancelada'], true)) {
        error('Esta solicitud ya está cerrada', 409);
    }
    if ($estado === 'aceptada' && $s['estado'] !== 'respondida') {
        error('Solo puedes aceptar una cotización que el proveedor ya respondió', 409);
    }
    db()->prepare('UPDATE solicitudes SET estado = ? WHERE id = ?')->execute([$estado, $id]);

    $st = db()->prepare('SELECT * FROM perfiles_proveedor WHERE id = ?');
    $st->execute([$s['perfil_id']]);
    $p = $st->fetch();

    if ($estado === 'aceptada' && ($e['agregar_a_evento'] ?? false) === true && $s['evento_id']) {
        $ev = eventoPropio((int) $s['evento_id']);
        db()->prepare(
            "INSERT INTO proveedores (evento_id, perfil_id, nombre, servicio, contacto, telefono, email, direccion, lat, lng, costo, estado, notas)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'contratado', ?)"
        )->execute([
            $ev['id'], $p['id'], $p['nombre_negocio'], CATEGORIAS_PROVEEDOR[$p['categoria']] ?? 'Servicio', null,
            $p['telefono'], $p['email'], $p['direccion'], $p['lat'], $p['lng'], $s['monto_cotizado'] ?? 0,
            "Cotización #$id de Eventia",
        ]);
        revisarPresupuesto($ev);
    }
    if ($estado !== 'cancelada' || $s['estado'] !== 'enviada') {
        crearNotificacion((int) $p['usuario_id'], null, 'solicitud',
            $estado === 'aceptada' ? '¡Cotización aceptada!' : ($estado === 'rechazada' ? 'Cotización no aceptada' : 'Solicitud cancelada'),
            sprintf('%s %s tu cotización.', $u['nombre'], $estado === 'aceptada' ? 'aceptó' : ($estado === 'rechazada' ? 'no aceptó' : 'canceló')),
            "sol-$estado-$id");
    }
    responder(solicitudDelOrganizador($id, $u['id']));
}

/** POST /directorio/{id}/resenas  {calificacion 1-5, comentario} (una por organizador; se puede editar) */
function directorioResenar(int $id): void
{
    $u = requiereRol('organizador');
    perfilPublicado($id);
    $st = db()->prepare("SELECT COUNT(*) FROM solicitudes WHERE perfil_id = ? AND organizador_id = ? AND estado IN ('respondida','aceptada','rechazada')");
    $st->execute([$id, $u['id']]);
    if ((int) $st->fetchColumn() === 0) {
        error('Solo puedes calificar a proveedores a los que les pediste cotización', 403);
    }
    $d = validar(entrada(), [
        'calificacion' => ['tipo' => 'int', 'req' => true],
        'comentario'   => ['tipo' => 'string', 'max' => 500],
    ]);
    if ($d['calificacion'] < 1 || $d['calificacion'] > 5) {
        error('Datos inválidos', 422, ['campos' => ['calificacion' => 'De 1 a 5 estrellas']]);
    }
    db()->prepare(
        'INSERT INTO resenas (perfil_id, usuario_id, calificacion, comentario) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE calificacion = VALUES(calificacion), comentario = VALUES(comentario), creado_en = NOW()'
    )->execute([$id, $u['id'], $d['calificacion'], $d['comentario'] ?? null]);
    directorioPerfil($id);
}
