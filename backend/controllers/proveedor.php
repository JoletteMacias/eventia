<?php
// =====================================================
// Panel del proveedor: perfil, servicios, fotos, cotizaciones, estadísticas y plan
// (historias de usuario 1, 2, 5 y 8 de la ficha de claridad)
// =====================================================

const CATEGORIAS_PROVEEDOR = [
    'lugar'      => 'Salones y lugares',
    'comida'     => 'Banquetes y comida',
    'fotografia' => 'Fotografía y video',
    'musica'     => 'Música y DJ',
    'decoracion' => 'Decoración y flores',
    'pasteleria' => 'Pasteles y postres',
    'mobiliario' => 'Mobiliario y carpas',
    'animacion'  => 'Animación y entretenimiento',
    'otro'       => 'Otros servicios',
];
const MAX_FOTOS_PROVEEDOR = 8;

const ESQUEMA_PERFIL = [
    'nombre_negocio' => ['tipo' => 'string', 'req' => true, 'max' => 150],
    'categoria'      => ['tipo' => 'enum', 'req' => true, 'opciones' => ['lugar', 'comida', 'fotografia', 'musica', 'decoracion', 'pasteleria', 'mobiliario', 'animacion', 'otro']],
    'descripcion'    => ['tipo' => 'string', 'max' => 2000],
    'telefono'       => ['tipo' => 'string', 'max' => 20],
    'whatsapp'       => ['tipo' => 'string', 'max' => 20],
    'email'          => ['tipo' => 'email'],
    'sitio_web'      => ['tipo' => 'string', 'max' => 200],
    'direccion'      => ['tipo' => 'string', 'max' => 200],
    'lat'            => ['tipo' => 'lat'],
    'lng'            => ['tipo' => 'lng'],
    'place_id'       => ['tipo' => 'string', 'max' => 300],
    'precio_desde'   => ['tipo' => 'decimal'],
    'precio_hasta'   => ['tipo' => 'decimal'],
];

const ESQUEMA_SERVICIO = [
    'nombre'      => ['tipo' => 'string', 'req' => true, 'max' => 120],
    'descripcion' => ['tipo' => 'string', 'max' => 500],
    'precio'      => ['tipo' => 'decimal', 'req' => true],
    'unidad'      => ['tipo' => 'enum', 'opciones' => ['evento', 'persona', 'hora', 'pieza'], 'default' => 'evento'],
];

/** Perfil del proveedor que inició sesión (o null si aún no lo crea) */
function perfilDelUsuario(int $usuarioId): ?array
{
    $st = db()->prepare('SELECT * FROM perfiles_proveedor WHERE usuario_id = ?');
    $st->execute([$usuarioId]);
    return $st->fetch() ?: null;
}

function perfilPropioOError(): array
{
    $u = requiereRol('proveedor');
    $p = perfilDelUsuario($u['id']);
    if (!$p) {
        error('Primero completa tu perfil de proveedor', 409);
    }
    return $p;
}

/** Arma el perfil para el JSON: números, URLs firmadas de fotos, servicios y calificación */
function presentarPerfil(array $p, bool $completo = false): array
{
    $p = normalizarFila($p);
    foreach (['precio_desde', 'precio_hasta'] as $k) {
        $p[$k] = $p[$k] !== null ? (float) $p[$k] : null;
    }
    $p['publicado'] = (bool) $p['publicado'];
    $p['destacado'] = !empty($p['destacado_hasta']) && strtotime($p['destacado_hasta']) > time();
    $p['categoria_nombre'] = CATEGORIAS_PROVEEDOR[$p['categoria']] ?? $p['categoria'];
    $p['foto_url'] = urlImagen($p['foto_clave'] ?? null, $completo ? 'portada' : 'miniatura');
    $p['logo_url'] = urlImagen($p['logo_clave'] ?? null, 'logo');
    unset($p['foto_clave'], $p['logo_clave']);

    if (isset($p['promedio'])) {
        $p['promedio'] = $p['promedio'] !== null ? round((float) $p['promedio'], 1) : null;
        $p['num_resenas'] = (int) $p['num_resenas'];
    }
    if (isset($p['distancia_km'])) {
        $p['distancia_km'] = $p['distancia_km'] !== null ? round((float) $p['distancia_km'], 1) : null;
    }
    if ($completo) {
        $id = (int) $p['id'];
        $st = db()->prepare('SELECT id, nombre, descripcion, precio, unidad FROM servicios_proveedor WHERE perfil_id = ? ORDER BY precio, nombre');
        $st->execute([$id]);
        $p['servicios'] = array_map(fn($s) => ['id' => (int) $s['id'], 'precio' => (float) $s['precio']] + $s, $st->fetchAll());

        $st = db()->prepare('SELECT id, clave FROM fotos_proveedor WHERE perfil_id = ? ORDER BY id');
        $st->execute([$id]);
        $p['unidad_desde'] = $p['servicios'] ? $p['servicios'][0]['unidad'] : null;
        $p['fotos'] = array_map(fn($f) => ['id' => (int) $f['id'], 'url' => urlImagen($f['clave'], 'galeria')], $st->fetchAll());

        $st = db()->prepare('SELECT ROUND(AVG(calificacion),1) promedio, COUNT(*) total FROM resenas WHERE perfil_id = ?');
        $st->execute([$id]);
        $r = $st->fetch();
        $p['promedio'] = $r['promedio'] !== null ? (float) $r['promedio'] : null;
        $p['num_resenas'] = (int) $r['total'];
    }
    return $p;
}

function proveedorCategorias(): void
{
    responder(array_map(fn($k, $v) => ['valor' => $k, 'nombre' => $v], array_keys(CATEGORIAS_PROVEEDOR), CATEGORIAS_PROVEEDOR));
}

// ---------- Perfil ----------

function proveedorObtenerPerfil(): void
{
    $u = requiereRol('proveedor');
    $p = perfilDelUsuario($u['id']);
    responder($p ? presentarPerfil($p, true) : null);
}

/** Crea o actualiza el perfil (historia 1) */
function proveedorGuardarPerfil(): void
{
    $u = requiereRol('proveedor');
    $actual = perfilDelUsuario($u['id']);
    $datos = validar(entrada(), ESQUEMA_PERFIL, (bool) $actual);
    if (isset($datos['sitio_web']) && $datos['sitio_web'] !== null && !preg_match('#^https?://#i', $datos['sitio_web'])) {
        error('Datos inválidos', 422, ['campos' => ['sitio_web' => 'Debe empezar con http:// o https://']]);
    }
    $desde = $datos['precio_desde'] ?? ($actual['precio_desde'] ?? null);
    $hasta = $datos['precio_hasta'] ?? ($actual['precio_hasta'] ?? null);
    if ($desde !== null && $hasta !== null && (float) $hasta < (float) $desde) {
        error('Datos inválidos', 422, ['campos' => ['precio_hasta' => 'Debe ser mayor o igual al precio inicial']]);
    }

    if ($actual) {
        if ($datos) {
            $sets = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($datos)));
            db()->prepare("UPDATE perfiles_proveedor SET $sets WHERE id = ?")->execute([...array_values($datos), $actual['id']]);
        }
    } else {
        $datos['usuario_id'] = $u['id'];
        $campos = array_keys($datos);
        db()->prepare('INSERT INTO perfiles_proveedor (`' . implode('`,`', $campos) . '`) VALUES (' . implode(',', array_fill(0, count($campos), '?')) . ')')
            ->execute(array_values($datos));
    }
    responder(presentarPerfil(perfilDelUsuario($u['id']), true));
}

/** Publicar u ocultar el perfil en el directorio */
function proveedorPublicar(): void
{
    $p = perfilPropioOError();
    $publicar = filter_var(entrada()['publicado'] ?? false, FILTER_VALIDATE_BOOLEAN);
    if ($publicar) {
        $st = db()->prepare('SELECT COUNT(*) FROM servicios_proveedor WHERE perfil_id = ?');
        $st->execute([$p['id']]);
        if ((int) $st->fetchColumn() === 0) {
            error('Agrega al menos un servicio con precio antes de publicar', 422);
        }
    }
    db()->prepare('UPDATE perfiles_proveedor SET publicado = ? WHERE id = ?')->execute([$publicar ? 1 : 0, $p['id']]);
    responder(presentarPerfil(perfilDelUsuario((int) $p['usuario_id']), true));
}

// ---------- Servicios ----------

function proveedorCrearServicio(): void
{
    $p = perfilPropioOError();
    $d = validar(entrada(), ESQUEMA_SERVICIO);
    db()->prepare('INSERT INTO servicios_proveedor (perfil_id, nombre, descripcion, precio, unidad) VALUES (?, ?, ?, ?, ?)')
        ->execute([$p['id'], $d['nombre'], $d['descripcion'] ?? null, $d['precio'], $d['unidad'] ?? 'evento']);
    actualizarRangoPrecios((int) $p['id']);
    responder(presentarPerfil(perfilDelUsuario((int) $p['usuario_id']), true), 201);
}

function servicioPropio(int $id): array
{
    $p = perfilPropioOError();
    $st = db()->prepare('SELECT * FROM servicios_proveedor WHERE id = ? AND perfil_id = ?');
    $st->execute([$id, $p['id']]);
    $s = $st->fetch();
    if (!$s) {
        error('Servicio no encontrado', 404);
    }
    return [$p, $s];
}

function proveedorActualizarServicio(int $id): void
{
    [$p] = servicioPropio($id);
    $d = validar(entrada(), ESQUEMA_SERVICIO, true);
    if ($d) {
        $sets = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($d)));
        db()->prepare("UPDATE servicios_proveedor SET $sets WHERE id = ?")->execute([...array_values($d), $id]);
    }
    actualizarRangoPrecios((int) $p['id']);
    responder(presentarPerfil(perfilDelUsuario((int) $p['usuario_id']), true));
}

function proveedorEliminarServicio(int $id): void
{
    [$p] = servicioPropio($id);
    db()->prepare('DELETE FROM servicios_proveedor WHERE id = ?')->execute([$id]);
    actualizarRangoPrecios((int) $p['id']);
    responder(presentarPerfil(perfilDelUsuario((int) $p['usuario_id']), true));
}

/** El rango "desde / hasta" se calcula con los precios de los servicios (sirve para filtrar por precio) */
function actualizarRangoPrecios(int $perfilId): void
{
    db()->prepare(
        'UPDATE perfiles_proveedor p
            SET precio_desde = (SELECT MIN(precio) FROM servicios_proveedor WHERE perfil_id = p.id),
                precio_hasta = (SELECT MAX(precio) FROM servicios_proveedor WHERE perfil_id = p.id)
          WHERE p.id = ?'
    )->execute([$perfilId]);
}

// ---------- Fotos ----------

function proveedorSubirFoto(): void
{
    $p = perfilPropioOError();
    $st = db()->prepare('SELECT COUNT(*) FROM fotos_proveedor WHERE perfil_id = ?');
    $st->execute([$p['id']]);
    if ((int) $st->fetchColumn() >= MAX_FOTOS_PROVEEDOR) {
        error('Máximo ' . MAX_FOTOS_PROVEEDOR . ' fotos por perfil', 422);
    }
    [$tmp, $mime, $ext] = validarArchivoSubido('archivo', ['image/jpeg', 'image/png', 'image/webp']);
    $alm = AlmacenamientoFactory::imagenes();
    $clave = nuevaClaveImagen($alm, 'proveedores', (int) $p['id'], $ext);
    $alm->guardar($tmp, $clave, $mime);
    db()->prepare('INSERT INTO fotos_proveedor (perfil_id, clave) VALUES (?, ?)')->execute([$p['id'], $clave]);
    // La primera foto es la portada
    if (empty($p['foto_clave'])) {
        db()->prepare('UPDATE perfiles_proveedor SET foto_clave = ? WHERE id = ?')->execute([$clave, $p['id']]);
    }
    responder(presentarPerfil(perfilDelUsuario((int) $p['usuario_id']), true), 201);
}

function proveedorEliminarFoto(int $id): void
{
    $p = perfilPropioOError();
    $st = db()->prepare('SELECT clave FROM fotos_proveedor WHERE id = ? AND perfil_id = ?');
    $st->execute([$id, $p['id']]);
    $clave = $st->fetchColumn();
    if (!$clave) {
        error('Foto no encontrada', 404);
    }
    db()->prepare('DELETE FROM fotos_proveedor WHERE id = ?')->execute([$id]);
    eliminarArchivo($clave);
    if ($p['foto_clave'] === $clave) {
        db()->prepare('UPDATE perfiles_proveedor SET foto_clave = (SELECT clave FROM fotos_proveedor WHERE perfil_id = ? ORDER BY id LIMIT 1) WHERE id = ?')
            ->execute([$p['id'], $p['id']]);
    }
    responder(presentarPerfil(perfilDelUsuario((int) $p['usuario_id']), true));
}

// ---------- Logo (Cloudinary) ----------

/** POST /proveedor/logo: logo del negocio (se muestra cuadrado en el directorio y en el perfil) */
function proveedorSubirLogo(): void
{
    $p = perfilPropioOError();
    [$tmp, $mime, $ext] = validarArchivoSubido('archivo', ['image/jpeg', 'image/png', 'image/webp']);
    $alm = AlmacenamientoFactory::imagenes();
    $clave = nuevaClaveImagen($alm, 'logos', (int) $p['id'], $ext);
    $alm->guardar($tmp, $clave, $mime);
    db()->prepare('UPDATE perfiles_proveedor SET logo_clave = ? WHERE id = ?')->execute([$clave, $p['id']]);
    eliminarArchivo($p['logo_clave'] ?? null);
    responder(presentarPerfil(perfilDelUsuario((int) $p['usuario_id']), true));
}

function proveedorEliminarLogo(): void
{
    $p = perfilPropioOError();
    if (!empty($p['logo_clave'])) {
        eliminarArchivo($p['logo_clave']);
        db()->prepare('UPDATE perfiles_proveedor SET logo_clave = NULL WHERE id = ?')->execute([$p['id']]);
    }
    responder(presentarPerfil(perfilDelUsuario((int) $p['usuario_id']), true));
}

// ---------- Solicitudes de cotización recibidas ----------

function presentarSolicitud(array $s, bool $paraProveedor): array
{
    $s = normalizarFila($s);
    foreach (['presupuesto_aprox', 'monto_cotizado'] as $k) {
        $s[$k] = $s[$k] !== null ? (float) $s[$k] : null;
    }
    $s['invitados_aprox'] = $s['invitados_aprox'] !== null ? (int) $s['invitados_aprox'] : null;
    // El contacto directo del organizador solo se comparte cuando acepta la cotización
    if ($paraProveedor && $s['estado'] !== 'aceptada') {
        $s['organizador_email'] = null;
        $s['organizador_telefono'] = null;
    }
    return $s;
}

function proveedorSolicitudes(): void
{
    $p = perfilPropioOError();
    $st = db()->prepare(
        "SELECT s.*, u.nombre organizador, u.email organizador_email, u.telefono organizador_telefono, e.nombre evento, e.lugar evento_lugar
           FROM solicitudes s JOIN usuarios u ON u.id = s.organizador_id LEFT JOIN eventos e ON e.id = s.evento_id
          WHERE s.perfil_id = ?
          ORDER BY s.estado = 'enviada' DESC, s.creado_en DESC LIMIT 200"
    );
    $st->execute([$p['id']]);
    responder(array_map(fn($s) => presentarSolicitud($s, true), $st->fetchAll()));
}

/** Responder una solicitud con un mensaje y un monto (historia 5) */
function proveedorResponderSolicitud(int $id): void
{
    $p = perfilPropioOError();
    $st = db()->prepare('SELECT * FROM solicitudes WHERE id = ? AND perfil_id = ?');
    $st->execute([$id, $p['id']]);
    $s = $st->fetch();
    if (!$s) {
        error('Solicitud no encontrada', 404);
    }
    if (!in_array($s['estado'], ['enviada', 'respondida'], true)) {
        error('Esta solicitud ya fue cerrada por el organizador', 409);
    }
    $d = validar(entrada(), [
        'respuesta'      => ['tipo' => 'string', 'req' => true, 'max' => 1000],
        'monto_cotizado' => ['tipo' => 'decimal'],
    ]);
    db()->prepare("UPDATE solicitudes SET respuesta = ?, monto_cotizado = ?, estado = 'respondida', respondido_en = NOW() WHERE id = ?")
        ->execute([$d['respuesta'], $d['monto_cotizado'] ?? null, $id]);

    crearNotificacion((int) $s['organizador_id'], $s['evento_id'] ? (int) $s['evento_id'] : null, 'solicitud', 'Te respondieron una cotización',
        sprintf('%s respondió%s.', $p['nombre_negocio'],
            isset($d['monto_cotizado']) ? ' con una cotización de $' . number_format((float) $d['monto_cotizado'], 2) : ''),
        'sol-resp-' . $id . '-' . time());
    proveedorSolicitudes();
}

// ---------- Estadísticas (historia 8) ----------

function proveedorEstadisticas(): void
{
    $p = perfilPropioOError();
    $id = (int) $p['id'];
    $mes = date('Y-m-01');

    $contar = function (string $sql) use ($id, $mes): int {
        $st = db()->prepare($sql);
        $st->execute([$id, $mes]);
        return (int) $st->fetchColumn();
    };
    $meses = [];
    for ($i = 5; $i >= 0; $i--) {
        $inicio = date('Y-m-01', strtotime("$mes -$i month"));
        $fin = date('Y-m-01', strtotime("$inicio +1 month"));
        $st = db()->prepare('SELECT
            (SELECT COUNT(*) FROM visitas_perfil WHERE perfil_id = ? AND fecha >= ? AND fecha < ?) visitas,
            (SELECT COUNT(*) FROM solicitudes WHERE perfil_id = ? AND creado_en >= ? AND creado_en < ?) solicitudes');
        $st->execute([$id, $inicio, $fin, $id, $inicio, $fin]);
        $r = $st->fetch();
        $meses[] = ['mes' => substr($inicio, 0, 7), 'visitas' => (int) $r['visitas'], 'solicitudes' => (int) $r['solicitudes']];
    }
    $st = db()->prepare('SELECT ROUND(AVG(calificacion),1) promedio, COUNT(*) total FROM resenas WHERE perfil_id = ?');
    $st->execute([$id]);
    $res = $st->fetch();

    responder([
        'visitas_mes'      => $contar('SELECT COUNT(*) FROM visitas_perfil WHERE perfil_id = ? AND fecha >= ?'),
        'solicitudes_mes'  => $contar('SELECT COUNT(*) FROM solicitudes WHERE perfil_id = ? AND creado_en >= ?'),
        'aceptadas_mes'    => $contar("SELECT COUNT(*) FROM solicitudes WHERE perfil_id = ? AND estado = 'aceptada' AND creado_en >= ?"),
        'pendientes'       => (function () use ($id) {
            $st = db()->prepare("SELECT COUNT(*) FROM solicitudes WHERE perfil_id = ? AND estado = 'enviada'");
            $st->execute([$id]);
            return (int) $st->fetchColumn();
        })(),
        'promedio'         => $res['promedio'] !== null ? (float) $res['promedio'] : null,
        'num_resenas'      => (int) $res['total'],
        'ultimos_meses'    => $meses,
    ]);
}

// ---------- Plan mensual (historia 2) ----------

function proveedorPlan(): void
{
    $p = perfilPropioOError();
    $st = db()->prepare("SELECT id, monto, moneda, metodo, estado, periodo_inicio, periodo_fin, creado_en FROM pagos WHERE perfil_id = ? ORDER BY id DESC LIMIT 24");
    $st->execute([$p['id']]);
    $activo = !empty($p['destacado_hasta']) && strtotime($p['destacado_hasta']) > time();
    responder([
        'precio'          => PLAN_PRECIO,
        'moneda'          => 'MXN',
        'dias'            => PLAN_DIAS,
        'activo'          => $activo,
        'destacado_hasta' => $activo ? $p['destacado_hasta'] : null,
        'metodo'          => PagosService::stripeConfigurado() ? 'stripe' : 'simulado',
        'pagos'           => array_map(fn($x) => ['id' => (int) $x['id'], 'monto' => (float) $x['monto']] + $x, $st->fetchAll()),
    ]);
}

function proveedorPagarPlan(): void
{
    $p = perfilPropioOError();
    $u = usuarioActual();
    if (!$p['publicado']) {
        error('Publica tu perfil antes de contratar el plan', 422);
    }
    if (PagosService::stripeConfigurado()) {
        [$sesion, $url] = PagosService::crearCheckout($p, $u);
        db()->prepare("INSERT INTO pagos (usuario_id, perfil_id, monto, metodo, referencia, estado) VALUES (?, ?, ?, 'stripe', ?, 'pendiente')")
            ->execute([$u['id'], $p['id'], PLAN_PRECIO, $sesion]);
        responder(['metodo' => 'stripe', 'url' => $url]);
    }
    // Modo simulación: el pago se aprueba al instante (sin datos de tarjeta)
    db()->prepare("INSERT INTO pagos (usuario_id, perfil_id, monto, metodo, referencia, estado) VALUES (?, ?, ?, 'simulado', ?, 'pendiente')")
        ->execute([$u['id'], $p['id'], PLAN_PRECIO, 'SIM-' . strtoupper(bin2hex(random_bytes(6)))]);
    PagosService::aplicarPago((int) db()->lastInsertId());
    logSeguridad('pago_simulado', ['usuario' => $u['id']]);
    responder(['metodo' => 'simulado', 'url' => null]);
}

/** Webhook público de Stripe: confirma el pago (firma verificada) */
function pagosWebhookStripe(): void
{
    $cuerpo = (string) file_get_contents('php://input');
    $firma = $_SERVER['HTTP_STRIPE_SIGNATURE'] ?? '';
    $secreto = (string) env('STRIPE_WEBHOOK_SECRET', '');
    if ($secreto === '' || !PagosService::firmaWebhookValida($cuerpo, $firma, $secreto)) {
        logSeguridad('webhook_firma_invalida');
        error('Firma inválida', 400);
    }
    $evento = json_decode($cuerpo, true);
    $obj = $evento['data']['object'] ?? [];
    if (($evento['type'] ?? '') === 'checkout.session.completed' && ($obj['payment_status'] ?? '') === 'paid') {
        $st = db()->prepare("SELECT id FROM pagos WHERE referencia = ? AND metodo = 'stripe'");
        $st->execute([(string) ($obj['id'] ?? '')]);
        $pagoId = $st->fetchColumn();
        if ($pagoId) {
            PagosService::aplicarPago((int) $pagoId);
        }
    }
    responder(['recibido' => true]);
}
