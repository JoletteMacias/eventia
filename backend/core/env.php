<?php
// =====================================================
// Carga de variables de entorno desde backend/.env
// (sin dependencias: formato CLAVE=valor, # para comentarios)
// =====================================================

function cargarEnv(string $ruta): void
{
    if (!is_file($ruta) || !is_readable($ruta)) {
        return;
    }
    foreach (file($ruta, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $linea) {
        $linea = trim($linea);
        if ($linea === '' || $linea[0] === '#' || !str_contains($linea, '=')) {
            continue;
        }
        [$clave, $valor] = array_map('trim', explode('=', $linea, 2));
        if ($clave === '') {
            continue;
        }
        // Quitar comillas envolventes
        if (strlen($valor) >= 2 && ($valor[0] === '"' || $valor[0] === "'") && substr($valor, -1) === $valor[0]) {
            $valor = substr($valor, 1, -1);
        }
        // Las variables reales del sistema tienen prioridad sobre el archivo
        if (getenv($clave) === false) {
            putenv("$clave=$valor");
            $_ENV[$clave] = $valor;
        }
    }
}

/** Lee una variable de entorno con valor por defecto */
function env(string $clave, $defecto = null)
{
    $v = getenv($clave);
    if ($v === false) {
        $v = $_ENV[$clave] ?? null;
    }
    if ($v === null || $v === '') {
        return $defecto;
    }
    $minus = strtolower((string) $v);
    if ($minus === 'true') {
        return true;
    }
    if ($minus === 'false') {
        return false;
    }
    return $v;
}

/** Lista separada por comas */
function envLista(string $clave, array $defecto = []): array
{
    $v = env($clave);
    if ($v === null || $v === true || $v === false) {
        return $defecto;
    }
    return array_values(array_filter(array_map('trim', explode(',', (string) $v)), fn($x) => $x !== ''));
}
