<?php
// =====================================================
// CRUD genérico para los módulos que dependen de un evento:
// invitados, proveedores, gastos, tareas, cronograma
// =====================================================

const RECURSOS = [
    'invitados' => [
        'orden'   => 'nombre ASC',
        'esquema' => [
            'nombre'       => ['tipo' => 'string', 'req' => true, 'max' => 150],
            'email'        => ['tipo' => 'email'],
            'telefono'     => ['tipo' => 'string', 'max' => 20],
            'acompanantes' => ['tipo' => 'int', 'default' => 0],
            'estado'       => ['tipo' => 'enum', 'opciones' => ['pendiente', 'confirmado', 'rechazado'], 'default' => 'pendiente'],
            'mensaje'      => ['tipo' => 'string', 'max' => 500],
        ],
    ],
    'proveedores' => [
        'orden'   => 'servicio ASC, nombre ASC',
        'esquema' => [
            'nombre'   => ['tipo' => 'string', 'req' => true, 'max' => 150],
            'servicio' => ['tipo' => 'string', 'req' => true, 'max' => 100],
            'contacto' => ['tipo' => 'string', 'max' => 100],
            'telefono' => ['tipo' => 'string', 'max' => 20],
            'email'    => ['tipo' => 'email'],
            'direccion' => ['tipo' => 'string', 'max' => 200],
            'lat'      => ['tipo' => 'lat'],
            'lng'      => ['tipo' => 'lng'],
            'costo'    => ['tipo' => 'decimal', 'default' => 0],
            'estado'   => ['tipo' => 'enum', 'opciones' => ['cotizando', 'contratado', 'pagado', 'cancelado'], 'default' => 'cotizando'],
            'notas'    => ['tipo' => 'string', 'max' => 500],
        ],
    ],
    'gastos' => [
        'orden'   => 'fecha DESC, id DESC',
        'esquema' => [
            'concepto'     => ['tipo' => 'string', 'req' => true, 'max' => 150],
            'categoria'    => ['tipo' => 'string', 'max' => 60, 'default' => 'General'],
            'monto'        => ['tipo' => 'decimal', 'req' => true],
            'fecha'        => ['tipo' => 'date', 'req' => true],
            'pagado'       => ['tipo' => 'bool'],
            'proveedor_id' => ['tipo' => 'int'],
        ],
    ],
    'tareas' => [
        'orden'   => 'completada ASC, fecha_limite IS NULL, fecha_limite ASC',
        'esquema' => [
            'titulo'       => ['tipo' => 'string', 'req' => true, 'max' => 150],
            'descripcion'  => ['tipo' => 'string', 'max' => 500],
            'responsable'  => ['tipo' => 'string', 'max' => 100],
            'fecha_limite' => ['tipo' => 'date'],
            'prioridad'    => ['tipo' => 'enum', 'opciones' => ['baja', 'media', 'alta'], 'default' => 'media'],
            'completada'   => ['tipo' => 'bool'],
        ],
    ],
    'cronograma' => [
        'orden'   => 'hora_inicio ASC',
        'esquema' => [
            'actividad'   => ['tipo' => 'string', 'req' => true, 'max' => 150],
            'descripcion' => ['tipo' => 'string', 'max' => 500],
            'hora_inicio' => ['tipo' => 'time', 'req' => true],
            'hora_fin'    => ['tipo' => 'time'],
            'responsable' => ['tipo' => 'string', 'max' => 100],
        ],
    ],
];

/** Convierte tipos numéricos de MySQL a número en el JSON */
function normalizarFila(array $fila): array
{
    $enteros   = ['id', 'evento_id', 'usuario_id', 'proveedor_id', 'acompanantes', 'pagado', 'completada', 'leida'];
    $decimales = ['costo', 'monto', 'presupuesto', 'lat', 'lng'];
    foreach ($fila as $k => $v) {
        if ($v === null) {
            continue;
        }
        if (in_array($k, $enteros, true)) {
            $fila[$k] = (int) $v;
        } elseif (in_array($k, $decimales, true)) {
            $fila[$k] = (float) $v;
        }
    }
    foreach (['pagado', 'completada', 'leida'] as $b) {
        if (array_key_exists($b, $fila)) {
            $fila[$b] = (bool) $fila[$b];
        }
    }
    return $fila;
}

/**
 * Da forma a una fila antes de enviarla:
 *  - invitados: enlace público y si sigue vigente
 *  - gastos: URL temporal del comprobante (sin exponer la clave interna)
 */
function presentarFila(string $tabla, array $fila, array $conflictos = []): array
{
    $fila = normalizarFila($fila);
    if ($tabla === 'invitados') {
        $fila['enlace'] = enlaceInvitacion($fila['token']);
        $fila['vigente'] = empty($fila['token_expira_en']) || strtotime($fila['token_expira_en']) > time();
    }
    if ($tabla === 'gastos') {
        $fila['comprobante_url'] = !empty($fila['comprobante_clave'])
            ? AlmacenamientoFactory::crear()->urlTemporal($fila['comprobante_clave']) : null;
        unset($fila['comprobante_clave']);
    }
    if ($tabla === 'cronograma') {
        $fila['conflictos'] = $conflictos[$fila['id']] ?? [];
    }
    return $fila;
}

function recursoListar(string $tabla, int $eventoId): void
{
    eventoPropio($eventoId);
    $cfg = RECURSOS[$tabla];
    $st  = db()->prepare("SELECT * FROM `$tabla` WHERE evento_id = ? ORDER BY {$cfg['orden']}");
    $st->execute([$eventoId]);
    $filas = $st->fetchAll();
    $conf = $tabla === 'cronograma' ? Conflictos::cronograma($filas) : [];
    responder(array_map(fn($f) => presentarFila($tabla, $f, $conf), $filas));
}

/** Devuelve una fila recién guardada (con conflictos si es del cronograma) */
function recursoResponderFila(string $tabla, int $id, int $codigo = 200): void
{
    $st = db()->prepare("SELECT * FROM `$tabla` WHERE id = ?");
    $st->execute([$id]);
    $fila = $st->fetch();
    $conf = [];
    if ($tabla === 'cronograma') {
        $st = db()->prepare('SELECT id, hora_inicio, hora_fin FROM cronograma WHERE evento_id = ?');
        $st->execute([$fila['evento_id']]);
        $conf = Conflictos::cronograma($st->fetchAll());
    }
    responder(presentarFila($tabla, $fila, $conf), $codigo);
}

function recursoObtenerPropio(string $tabla, int $id): array
{
    $u  = usuarioActual();
    $st = db()->prepare(
        "SELECT r.* FROM `$tabla` r JOIN eventos e ON e.id = r.evento_id
          WHERE r.id = ? AND e.usuario_id = ?"
    );
    $st->execute([$id, $u['id']]);
    $fila = $st->fetch();
    if (!$fila) {
        error('Registro no encontrado', 404);
    }
    return $fila;
}

function recursoValidarProveedor(array &$datos, int $eventoId): void
{
    if (!empty($datos['proveedor_id'])) {
        $st = db()->prepare('SELECT id FROM proveedores WHERE id = ? AND evento_id = ?');
        $st->execute([$datos['proveedor_id'], $eventoId]);
        if (!$st->fetch()) {
            error('El proveedor no pertenece al evento', 422);
        }
    } elseif (array_key_exists('proveedor_id', $datos)) {
        $datos['proveedor_id'] = null;
    }
}

function recursoCrear(string $tabla, int $eventoId): void
{
    $evento = eventoPropio($eventoId);
    $datos  = validar(entrada(), RECURSOS[$tabla]['esquema']);
    $datos['evento_id'] = $eventoId;

    if ($tabla === 'invitados') {
        // Token aleatorio de 128 bits (imposible de adivinar) con vigencia limitada
        $datos['token'] = bin2hex(random_bytes(16));
        $datos['token_expira_en'] = vigenciaInvitacion($evento['fecha']);
    }
    if ($tabla === 'gastos') {
        recursoValidarProveedor($datos, $eventoId);
    }

    $campos = array_keys($datos);
    $sql = "INSERT INTO `$tabla` (`" . implode('`,`', $campos) . '`) VALUES (' .
        implode(',', array_fill(0, count($campos), '?')) . ')';
    db()->prepare($sql)->execute(array_values($datos));
    $id = (int) db()->lastInsertId();

    if ($tabla === 'gastos' || $tabla === 'proveedores') {
        revisarPresupuesto($evento);
    }
    if ($tabla === 'cronograma') {
        notificarConflictos($evento);
    }

    recursoResponderFila($tabla, $id, 201);
}

function recursoActualizar(string $tabla, int $id): void
{
    $actual = recursoObtenerPropio($tabla, $id);
    $datos  = validar(entrada(), RECURSOS[$tabla]['esquema'], true);
    if (!$datos) {
        error('No hay datos para actualizar');
    }
    if ($tabla === 'gastos') {
        recursoValidarProveedor($datos, (int) $actual['evento_id']);
    }
    $sets = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($datos)));
    $vals = array_values($datos);
    $vals[] = $id;
    db()->prepare("UPDATE `$tabla` SET $sets WHERE id = ?")->execute($vals);

    if ($tabla === 'gastos' || $tabla === 'proveedores') {
        revisarPresupuesto(eventoPropio((int) $actual['evento_id']));
    }
    if ($tabla === 'cronograma') {
        notificarConflictos(eventoPropio((int) $actual['evento_id']));
    }

    recursoResponderFila($tabla, $id);
}

function recursoEliminar(string $tabla, int $id): void
{
    $fila = recursoObtenerPropio($tabla, $id);
    db()->prepare("DELETE FROM `$tabla` WHERE id = ?")->execute([$id]);
    if ($tabla === 'gastos' && !empty($fila['comprobante_clave'])) {
        AlmacenamientoFactory::crear()->eliminar($fila['comprobante_clave']);
    }
    responder(['ok' => true]);
}

/** Genera notificación si los gastos superan el 90% o el 100% del presupuesto */
function revisarPresupuesto(array $evento): void
{
    $presupuesto = (float) $evento['presupuesto'];
    if ($presupuesto <= 0) {
        return;
    }
    $st = db()->prepare('SELECT COALESCE(SUM(monto),0) FROM gastos WHERE evento_id = ?');
    $st->execute([$evento['id']]);
    $gastado = (float) $st->fetchColumn();
    $pct = $gastado / $presupuesto * 100;

    if ($pct >= 100) {
        crearNotificacion(
            (int) $evento['usuario_id'], (int) $evento['id'], 'presupuesto',
            'Presupuesto excedido',
            sprintf('Los gastos de "%s" ($%s) superaron el presupuesto de $%s.',
                $evento['nombre'], number_format($gastado, 2), number_format($presupuesto, 2)),
            'pres100-' . $evento['id'] . '-' . (int) $presupuesto
        );
    } elseif ($pct >= 90) {
        crearNotificacion(
            (int) $evento['usuario_id'], (int) $evento['id'], 'presupuesto',
            'Presupuesto casi agotado',
            sprintf('Ya usaste el %d%% del presupuesto de "%s".', (int) $pct, $evento['nombre']),
            'pres90-' . $evento['id'] . '-' . (int) $presupuesto
        );
    }
}
