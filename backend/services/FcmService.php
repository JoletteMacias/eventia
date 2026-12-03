<?php
// =====================================================
// Firebase Cloud Messaging (API HTTP v1)
// Autenticación con cuenta de servicio: se firma un JWT RS256 con la llave
// privada y se cambia por un access token de OAuth 2.0 (válido 1 hora).
// =====================================================

final class FcmService
{
    private const ALCANCE = 'https://www.googleapis.com/auth/firebase.messaging';

    public static function configurado(): bool
    {
        $ruta = (string) env('FCM_CREDENCIALES', '');
        return $ruta !== '' && is_readable(self::rutaAbsoluta($ruta));
    }

    private static function rutaAbsoluta(string $ruta): string
    {
        // Rutas relativas se toman desde la carpeta backend
        if (preg_match('#^([a-zA-Z]:)?[\\\\/]#', $ruta)) {
            return $ruta;
        }
        return dirname(__DIR__) . '/' . $ruta;
    }

    private static function credenciales(): array
    {
        $json = json_decode((string) file_get_contents(self::rutaAbsoluta((string) env('FCM_CREDENCIALES'))), true);
        if (!is_array($json) || empty($json['private_key']) || empty($json['client_email'])) {
            throw new RuntimeException('Archivo de credenciales de Firebase inválido');
        }
        return $json;
    }

    /** Obtiene (y guarda en caché) el access token de OAuth 2.0 */
    private static function accessToken(): string
    {
        $cache = dirname(__DIR__) . '/logs/fcm_token.json';
        if (is_readable($cache)) {
            $c = json_decode((string) file_get_contents($cache), true);
            if (is_array($c) && ($c['expira'] ?? 0) > time() + 60) {
                return $c['token'];
            }
        }
        $cred = self::credenciales();
        $ahora = time();
        $cabecera = base64UrlCodificar(json_encode(['alg' => 'RS256', 'typ' => 'JWT']));
        $payload = base64UrlCodificar(json_encode([
            'iss' => $cred['client_email'], 'scope' => self::ALCANCE,
            'aud' => 'https://oauth2.googleapis.com/token', 'iat' => $ahora, 'exp' => $ahora + 3600,
        ]));
        $firma = '';
        if (!openssl_sign("$cabecera.$payload", $firma, $cred['private_key'], OPENSSL_ALGO_SHA256)) {
            throw new RuntimeException('No se pudo firmar el JWT de Firebase');
        }
        $asercion = "$cabecera.$payload." . base64UrlCodificar($firma);

        [$codigo, $cuerpo] = Http::peticion('POST', 'https://oauth2.googleapis.com/token',
            ['Content-Type: application/x-www-form-urlencoded'],
            http_build_query(['grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion' => $asercion]));
        $r = json_decode($cuerpo, true);
        if ($codigo !== 200 || empty($r['access_token'])) {
            throw new RuntimeException('Firebase OAuth respondió ' . $codigo);
        }
        @file_put_contents($cache, json_encode(['token' => $r['access_token'], 'expira' => $ahora + (int) ($r['expires_in'] ?? 3600)]), LOCK_EX);
        return $r['access_token'];
    }

    /**
     * Envía una notificación a un token de dispositivo.
     * @return string 'ok' | 'token_invalido' | 'error'
     */
    public static function enviar(string $tokenDispositivo, string $titulo, string $mensaje, array $datos = []): string
    {
        $proyecto = (string) env('FCM_PROJECT_ID', '') ?: (self::credenciales()['project_id'] ?? '');
        $cuerpo = json_encode(['message' => [
            'token'        => $tokenDispositivo,
            'notification' => ['title' => $titulo, 'body' => $mensaje],
            'data'         => array_map('strval', $datos),
            'android'      => ['priority' => 'high', 'notification' => ['channel_id' => 'eventia']],
        ]], JSON_UNESCAPED_UNICODE);

        [$codigo, $resp] = Http::peticion('POST',
            "https://fcm.googleapis.com/v1/projects/$proyecto/messages:send",
            ['Authorization: Bearer ' . self::accessToken(), 'Content-Type: application/json'], $cuerpo);

        if ($codigo === 200) {
            return 'ok';
        }
        // El dispositivo desinstaló la app o el token ya no existe
        if ($codigo === 404 || str_contains($resp, 'UNREGISTERED') || str_contains($resp, 'INVALID_ARGUMENT')) {
            return 'token_invalido';
        }
        error_log("Eventia FCM $codigo: $resp");
        return 'error';
    }
}
