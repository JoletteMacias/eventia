<?php
// =====================================================
// Eventia API v1 - Punto de entrada (Front Controller)
// URL base: http://localhost:8081/eventia/backend/index.php/api/v1/<ruta>
// (con mod_rewrite también funciona http://localhost:8081/eventia/backend/api/v1/<ruta>)
// =====================================================

require __DIR__ . '/core/bootstrap.php';

// ---------- Cabeceras de seguridad ----------
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
header('Cache-Control: no-store');
header_remove('X-Powered-By');

$esHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
if ($esHttps) {
    header('Strict-Transport-Security: max-age=31536000; includeSubDomains');
} elseif (FORZAR_HTTPS) {
    // En producción toda la comunicación debe viajar cifrada (TLS)
    error('Usa HTTPS para conectarte a la API', 403);
}

// ---------- CORS: solo los orígenes autorizados ----------
$origen = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origen && in_array($origen, CORS_ORIGINS, true)) {
    header('Access-Control-Allow-Origin: ' . $origen);
    header('Vary: Origin');
    header('Access-Control-Max-Age: 600');
}
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

$metodo = $_SERVER['REQUEST_METHOD'];
if ($metodo === 'OPTIONS') {
    http_response_code(204);
    exit;
}
if ($metodo === 'PATCH') {
    $metodo = 'PUT';
}

// ---------- Ruta ----------
$ruta = $_GET['r'] ?? ($_SERVER['PATH_INFO'] ?? '');
if ($ruta === '' && isset($_SERVER['REQUEST_URI'])) {
    $uri  = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    $base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/');
    $ruta = substr($uri, strlen($base));
    $ruta = preg_replace('#^/index\.php#', '', $ruta);
}
$ruta = trim($ruta, '/');
// La versión de la API va en la ruta (/api/v1). Sin prefijo se atiende igual por compatibilidad.
$ruta = preg_replace('#^api/v1(/|$)#', '', $ruta);

// ---------- Tabla de rutas ----------
$hijos = 'invitados|proveedores|gastos|tareas|cronograma';
$rutas = [
    ['POST',   '#^auth/registro$#',                    fn() => authRegistro()],
    ['POST',   '#^auth/login$#',                       fn() => authLogin()],
    ['POST',   '#^auth/logout$#',                      fn() => authLogout()],
    ['GET',    '#^auth/perfil$#',                      fn() => authPerfil()],
    ['PUT',    '#^auth/perfil$#',                      fn() => authActualizarPerfil()],
    ['PUT',    '#^auth/password$#',                    fn() => authCambiarPassword()],

    ['POST',   '#^dispositivos$#',                     fn() => dispositivosRegistrar()],
    ['DELETE', '#^dispositivos$#',                     fn() => dispositivosEliminar()],
    ['POST',   '#^dispositivos/prueba$#',              fn() => dispositivosProbar()],
    ['GET',    '#^integraciones$#',                    fn() => integracionesEstado()],

    ['GET',    '#^eventos$#',                          fn() => eventosListar()],
    ['POST',   '#^eventos$#',                          fn() => eventosCrear()],
    ['GET',    '#^eventos/(\d+)$#',                    fn($m) => eventosObtener((int) $m[1])],
    ['PUT',    '#^eventos/(\d+)$#',                    fn($m) => eventosActualizar((int) $m[1])],
    ['DELETE', '#^eventos/(\d+)$#',                    fn($m) => eventosEliminar((int) $m[1])],
    ['GET',    '#^eventos/(\d+)/conflictos$#',         fn($m) => eventosConflictos((int) $m[1])],
    ['GET',    '#^eventos/(\d+)/calendario$#',         fn($m) => eventosCalendario((int) $m[1])],
    ['GET',    '#^eventos/(\d+)/calendario\.ics$#',    fn($m) => eventosIcs((int) $m[1])],
    ['POST',   '#^eventos/(\d+)/imagen$#',             fn($m) => eventosSubirImagen((int) $m[1])],
    ['DELETE', '#^eventos/(\d+)/imagen$#',             fn($m) => eventosEliminarImagen((int) $m[1])],
    ['POST',   '#^eventos/(\d+)/invitaciones/enviar$#', fn($m) => eventosEnviarInvitaciones((int) $m[1])],
    ['POST',   '#^eventos/(\d+)/recordatorios/enviar$#', fn($m) => eventosEnviarRecordatorios((int) $m[1])],
    ['GET',    '#^eventos/(\d+)/clima$#',             fn($m) => eventosClima((int) $m[1])],

    ['GET',    "#^eventos/(\d+)/($hijos)$#",           fn($m) => recursoListar($m[2], (int) $m[1])],
    ['POST',   "#^eventos/(\d+)/($hijos)$#",           fn($m) => recursoCrear($m[2], (int) $m[1])],
    ['PUT',    "#^($hijos)/(\d+)$#",                   fn($m) => recursoActualizar($m[1], (int) $m[2])],
    ['DELETE', "#^($hijos)/(\d+)$#",                   fn($m) => recursoEliminar($m[1], (int) $m[2])],

    ['POST',   '#^invitados/(\d+)/enviar$#',           fn($m) => invitadosEnviar((int) $m[1])],
    ['POST',   '#^invitados/(\d+)/token$#',            fn($m) => invitadosRegenerarToken((int) $m[1])],
    ['POST',   '#^gastos/(\d+)/comprobante$#',         fn($m) => gastosSubirComprobante((int) $m[1])],
    ['DELETE', '#^gastos/(\d+)/comprobante$#',         fn($m) => gastosEliminarComprobante((int) $m[1])],
    ['GET',    '#^archivos$#',                         fn() => archivosDescargar()],

    // Directorio de proveedores (organizador)
    ['GET',    '#^directorio/categorias$#',            fn() => proveedorCategorias()],
    ['GET',    '#^directorio$#',                       fn() => directorioBuscar()],
    ['GET',    '#^directorio/(\d+)$#',                 fn($m) => directorioPerfil((int) $m[1])],
    ['POST',   '#^directorio/(\d+)/solicitudes$#',     fn($m) => directorioPedirCotizacion((int) $m[1])],
    ['POST',   '#^directorio/(\d+)/resenas$#',         fn($m) => directorioResenar((int) $m[1])],
    ['GET',    '#^solicitudes$#',                      fn() => solicitudesListar()],
    ['PUT',    '#^solicitudes/(\d+)$#',                fn($m) => solicitudesActualizar((int) $m[1])],

    // Panel del proveedor
    ['GET',    '#^proveedor/perfil$#',                 fn() => proveedorObtenerPerfil()],
    ['PUT',    '#^proveedor/perfil$#',                 fn() => proveedorGuardarPerfil()],
    ['PUT',    '#^proveedor/publicar$#',               fn() => proveedorPublicar()],
    ['POST',   '#^proveedor/servicios$#',              fn() => proveedorCrearServicio()],
    ['PUT',    '#^proveedor/servicios/(\d+)$#',        fn($m) => proveedorActualizarServicio((int) $m[1])],
    ['DELETE', '#^proveedor/servicios/(\d+)$#',        fn($m) => proveedorEliminarServicio((int) $m[1])],
    ['POST',   '#^proveedor/fotos$#',                  fn() => proveedorSubirFoto()],
    ['DELETE', '#^proveedor/fotos/(\d+)$#',            fn($m) => proveedorEliminarFoto((int) $m[1])],
    ['POST',   '#^proveedor/logo$#',                   fn() => proveedorSubirLogo()],
    ['DELETE', '#^proveedor/logo$#',                   fn() => proveedorEliminarLogo()],
    ['GET',    '#^proveedor/solicitudes$#',            fn() => proveedorSolicitudes()],
    ['PUT',    '#^proveedor/solicitudes/(\d+)$#',      fn($m) => proveedorResponderSolicitud((int) $m[1])],
    ['GET',    '#^proveedor/estadisticas$#',           fn() => proveedorEstadisticas()],
    ['GET',    '#^proveedor/plan$#',                   fn() => proveedorPlan()],
    ['POST',   '#^proveedor/plan/pagar$#',             fn() => proveedorPagarPlan()],
    ['POST',   '#^pagos/stripe/webhook$#',             fn() => pagosWebhookStripe()],

    ['GET',    '#^notificaciones$#',                   fn() => notificacionesListar()],
    ['GET',    '#^notificaciones/contador$#',          fn() => notificacionesContador()],
    ['PUT',    '#^notificaciones/leer-todas$#',        fn() => notificacionesLeerTodas()],
    ['PUT',    '#^notificaciones/(\d+)/leida$#',       fn($m) => notificacionesMarcarLeida((int) $m[1])],
    ['DELETE', '#^notificaciones/(\d+)$#',             fn($m) => notificacionesEliminar((int) $m[1])],

    ['GET',    '#^invitacion/([a-f0-9]{32})$#',        fn($m) => invitacionVer($m[1])],
    ['POST',   '#^invitacion/([a-f0-9]{32})$#',        fn($m) => invitacionResponder($m[1])],
];

try {
    if ($ruta === '') {
        responder(['api' => 'Eventia', 'version' => APP_VERSION, 'ruta_base' => '/api/v1', 'estado' => 'ok']);
    }
    $rutaExiste = false;
    foreach ($rutas as [$m, $patron, $accion]) {
        if (preg_match($patron, $ruta, $coinc)) {
            $rutaExiste = true;
            if ($m === $metodo) {
                $accion($coinc);
            }
        }
    }
    error($rutaExiste ? 'Método no permitido' : 'Ruta no encontrada', $rutaExiste ? 405 : 404);
} catch (PDOException $e) {
    error_log('Eventia DB: ' . $e->getMessage());
    error('Error interno del servidor', 500);
} catch (Throwable $e) {
    error_log('Eventia: ' . $e->getMessage() . ' en ' . $e->getFile() . ':' . $e->getLine());
    error('Error interno del servidor', 500);
}
