<?php
// =====================================================
// JSON Web Tokens (HS256) sin dependencias externas
// =====================================================

function base64UrlCodificar(string $datos): string
{
    return rtrim(strtr(base64_encode($datos), '+/', '-_'), '=');
}

function base64UrlDecodificar(string $datos): string|false
{
    $resto = strlen($datos) % 4;
    if ($resto) {
        $datos .= str_repeat('=', 4 - $resto);
    }
    return base64_decode(strtr($datos, '-_', '+/'), true);
}

/** Firma un JWT con HS256 */
function jwtCrear(array $payload, string $secreto): string
{
    $cabecera = ['alg' => 'HS256', 'typ' => 'JWT'];
    $partes = [
        base64UrlCodificar(json_encode($cabecera)),
        base64UrlCodificar(json_encode($payload, JSON_UNESCAPED_UNICODE)),
    ];
    $firma = hash_hmac('sha256', implode('.', $partes), $secreto, true);
    $partes[] = base64UrlCodificar($firma);
    return implode('.', $partes);
}

/**
 * Verifica firma, algoritmo y vigencia. Devuelve el payload o null si no es válido.
 * $ahora permite inyectar el tiempo en las pruebas.
 */
function jwtVerificar(string $jwt, string $secreto, ?int $ahora = null): ?array
{
    $partes = explode('.', $jwt);
    if (count($partes) !== 3) {
        return null;
    }
    [$c64, $p64, $f64] = $partes;

    $cabecera = json_decode((string) base64UrlDecodificar($c64), true);
    // Solo se acepta HS256: evita el ataque "alg: none" o cambio de algoritmo
    if (!is_array($cabecera) || ($cabecera['alg'] ?? '') !== 'HS256') {
        return null;
    }
    $firma = base64UrlDecodificar($f64);
    $esperada = hash_hmac('sha256', "$c64.$p64", $secreto, true);
    if ($firma === false || !hash_equals($esperada, $firma)) {
        return null;
    }
    $payload = json_decode((string) base64UrlDecodificar($p64), true);
    if (!is_array($payload)) {
        return null;
    }
    $ahora ??= time();
    if (!isset($payload['exp']) || (int) $payload['exp'] <= $ahora) {
        return null;
    }
    if (isset($payload['nbf']) && (int) $payload['nbf'] > $ahora + 30) {
        return null;
    }
    return $payload;
}
