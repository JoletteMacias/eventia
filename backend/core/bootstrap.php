<?php
// Carga la configuración, el núcleo, los servicios y los controladores.
// Lo usan index.php (API), los scripts de cron y las pruebas.

require_once dirname(__DIR__) . '/config.php';
require_once dirname(__DIR__) . '/core/jwt.php';
require_once dirname(__DIR__) . '/core/helpers.php';
require_once dirname(__DIR__) . '/core/recursos.php';
require_once dirname(__DIR__) . '/services/Http.php';
require_once dirname(__DIR__) . '/services/FcmService.php';
require_once dirname(__DIR__) . '/services/TwilioService.php';
require_once dirname(__DIR__) . '/services/CorreoService.php';
require_once dirname(__DIR__) . '/services/ClimaService.php';
require_once dirname(__DIR__) . '/services/Notificador.php';
require_once dirname(__DIR__) . '/services/Almacenamiento.php';
require_once dirname(__DIR__) . '/services/Conflictos.php';
require_once dirname(__DIR__) . '/services/Calendario.php';
require_once dirname(__DIR__) . '/services/PagosService.php';
require_once dirname(__DIR__) . '/controllers/auth.php';
require_once dirname(__DIR__) . '/controllers/eventos.php';
require_once dirname(__DIR__) . '/controllers/notificaciones.php';
require_once dirname(__DIR__) . '/controllers/invitacion.php';
require_once dirname(__DIR__) . '/controllers/envios.php';
require_once dirname(__DIR__) . '/controllers/archivos.php';
require_once dirname(__DIR__) . '/controllers/dispositivos.php';
require_once dirname(__DIR__) . '/controllers/proveedor.php';
require_once dirname(__DIR__) . '/controllers/directorio.php';
require_once dirname(__DIR__) . '/controllers/integraciones.php';
