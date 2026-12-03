<?php
// Arranque de PHPUnit: clave de prueba para JWT y carga del código de la API.
putenv('JWT_SECRETO=clave_de_pruebas_unitarias_eventia_0123456789abcdef');
putenv('URL_INVITACION=https://eventia.test/#/invitacion');
if (is_file(dirname(__DIR__) . '/vendor/autoload.php')) {
    require dirname(__DIR__) . '/vendor/autoload.php';
}
require dirname(__DIR__) . '/core/bootstrap.php';
