<?php
// =====================================================
// Respaldo automático de la base de datos (mysqldump) con rotación.
// Programar una vez al día:
//   Linux/AWS:  30 3 * * * php /var/www/eventia/backend/cron/respaldo.php
//   Windows:    C:\xampp\php\php.exe C:\xampp\htdocs\eventia\backend\cron\respaldo.php
// En AWS RDS además se activan los respaldos automáticos del servicio.
// =====================================================

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('Solo desde la línea de comandos');
}

require dirname(__DIR__) . '/config.php';

$carpeta = dirname(__DIR__) . '/logs/respaldos';
if (!is_dir($carpeta)) {
    mkdir($carpeta, 0750, true);
}
$archivo = $carpeta . '/eventia_' . date('Ymd_His') . '.sql';

// La contraseña va en un archivo temporal de opciones para que no aparezca en la lista de procesos
$opciones = tempnam(sys_get_temp_dir(), 'evdump');
file_put_contents($opciones, "[client]\nuser=" . DB_USER . "\npassword=\"" . addslashes(DB_PASS) . "\"\nhost=" . DB_HOST . "\nport=" . DB_PORT . "\n");

$cmd = escapeshellarg((string) env('MYSQLDUMP_RUTA', 'mysqldump'))
    . ' --defaults-extra-file=' . escapeshellarg($opciones)
    . ' --single-transaction --routines --default-character-set=utf8mb4 '
    . escapeshellarg(DB_NAME) . ' > ' . escapeshellarg($archivo);
exec($cmd, $salida, $codigo);
unlink($opciones);

if ($codigo !== 0 || !is_file($archivo) || filesize($archivo) === 0) {
    fwrite(STDERR, "Error al respaldar (código $codigo)\n");
    @unlink($archivo);
    exit(1);
}

// Conservar solo los N respaldos más recientes
$respaldos = glob($carpeta . '/eventia_*.sql');
rsort($respaldos);
foreach (array_slice($respaldos, (int) env('RESPALDOS_A_CONSERVAR', 7)) as $viejo) {
    unlink($viejo);
}
echo 'Respaldo creado: ' . basename($archivo) . ' (' . round(filesize($archivo) / 1024, 1) . " KB)\n";
