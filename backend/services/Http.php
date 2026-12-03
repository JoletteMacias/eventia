<?php
// =====================================================
// Cliente HTTP mínimo (cURL) para consumir las APIs de terceros
// =====================================================

final class Http
{
    /**
     * $cuerpo: texto (JSON, formulario) o arreglo (multipart/form-data, p. ej. con CURLFile para Cloudinary)
     * @return array{0:int,1:string} [código HTTP, cuerpo]
     */
    public static function peticion(string $metodo, string $url, array $cabeceras = [], string|array|null $cuerpo = null, ?string $usuarioPass = null, int $timeout = 15): array
    {
        if (!function_exists('curl_init')) {
            throw new RuntimeException('La extensión curl de PHP no está habilitada');
        }
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST  => $metodo,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER     => $cabeceras,
            CURLOPT_TIMEOUT        => $timeout,
            CURLOPT_CONNECTTIMEOUT => 8,
            CURLOPT_SSL_VERIFYPEER => true, // nunca desactivar: protege contra intermediarios
        ]);
        if ($cuerpo !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $cuerpo);
        }
        if ($usuarioPass !== null) {
            curl_setopt($ch, CURLOPT_USERPWD, $usuarioPass);
        }
        $respuesta = curl_exec($ch);
        if ($respuesta === false) {
            $err = curl_error($ch);
            curl_close($ch);
            throw new RuntimeException('Error de red: ' . $err);
        }
        $codigo = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        return [$codigo, (string) $respuesta];
    }
}

/**
 * Cuando una API externa no está configurada en .env, el envío se registra
 * en logs/envios.log ("modo simulación") para poder probar la app sin cuentas.
 */
function registrarEnvioSimulado(string $canal, string $destino, string $asunto, string $mensaje): array
{
    $linea = json_encode([
        'fecha' => date('c'), 'canal' => $canal, 'destino' => $destino, 'asunto' => $asunto, 'mensaje' => $mensaje,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    @file_put_contents(dirname(__DIR__) . '/logs/envios.log', $linea . PHP_EOL, FILE_APPEND | LOCK_EX);
    return ['ok' => true, 'simulado' => true];
}
