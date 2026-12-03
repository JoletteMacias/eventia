<?php
// =====================================================
// Envío de correo. Orden de preferencia:
//   1) Brevo (API HTTP transaccional)  -> BREVO_API_KEY en .env
//   2) SMTP (Gmail, Outlook, SES...)   -> MAIL_HOST / MAIL_USER / MAIL_PASS
//   3) Modo simulación (logs/envios.log)
// =====================================================

final class CorreoService
{
    private const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

    public static function configurado(): bool
    {
        return self::brevoConfigurado() || self::smtpConfigurado();
    }

    public static function brevoConfigurado(): bool
    {
        return (bool) env('BREVO_API_KEY') && (bool) self::remitente();
    }

    public static function smtpConfigurado(): bool
    {
        return env('MAIL_HOST') && env('MAIL_USER') && env('MAIL_PASS');
    }

    /** Proveedor que se usará: brevo | smtp | simulacion */
    public static function proveedor(): string
    {
        return self::brevoConfigurado() ? 'brevo' : (self::smtpConfigurado() ? 'smtp' : 'simulacion');
    }

    /** Correo remitente: debe estar verificado en Brevo (Senders, domains & dedicated IPs) */
    private static function remitente(): string
    {
        return (string) (env('BREVO_REMITENTE') ?: env('MAIL_FROM') ?: env('MAIL_USER') ?: '');
    }

    /**
     * @param array $opciones nombre (del destinatario), etiquetas (array de tags de Brevo), responder_a (correo)
     */
    public static function enviar(string $para, string $asunto, string $html, string $texto = '', array $opciones = []): array
    {
        if (!filter_var($para, FILTER_VALIDATE_EMAIL)) {
            return ['ok' => false, 'error' => 'Correo inválido'];
        }
        $texto = $texto ?: trim(html_entity_decode(strip_tags($html)));
        if (!self::configurado()) {
            return registrarEnvioSimulado('correo', $para, $asunto, $texto);
        }
        try {
            if (self::brevoConfigurado()) {
                $id = self::brevo($para, $asunto, $html, $texto, $opciones);
                return ['ok' => true, 'simulado' => false, 'proveedor' => 'brevo', 'id' => $id];
            }
            self::smtp($para, $asunto, $html, $texto);
            return ['ok' => true, 'simulado' => false, 'proveedor' => 'smtp'];
        } catch (Throwable $e) {
            error_log('Eventia correo: ' . $e->getMessage());
            return ['ok' => false, 'error' => 'No se pudo enviar el correo'];
        }
    }

    /** Cuerpo JSON para la API transaccional de Brevo (separado para poder probarlo) */
    public static function cuerpoBrevo(string $para, string $asunto, string $html, string $texto, array $opciones = []): array
    {
        $cuerpo = [
            'sender'      => ['name' => (string) env('MAIL_FROM_NAME', 'Eventia'), 'email' => self::remitente()],
            'to'          => [array_filter(['email' => $para, 'name' => $opciones['nombre'] ?? null])],
            'subject'     => $asunto,
            'htmlContent' => $html,
            'textContent' => $texto,
        ];
        if (!empty($opciones['responder_a']) && filter_var($opciones['responder_a'], FILTER_VALIDATE_EMAIL)) {
            $cuerpo['replyTo'] = ['email' => $opciones['responder_a']];
        }
        if (!empty($opciones['etiquetas'])) {
            $cuerpo['tags'] = array_values(array_map('strval', $opciones['etiquetas']));
        }
        return $cuerpo;
    }

    /** POST https://api.brevo.com/v3/smtp/email  ->  201 {"messageId": "..."} */
    private static function brevo(string $para, string $asunto, string $html, string $texto, array $opciones): string
    {
        [$codigo, $resp] = Http::peticion('POST', self::BREVO_URL, [
            'api-key: ' . env('BREVO_API_KEY'),
            'Content-Type: application/json',
            'Accept: application/json',
        ], json_encode(self::cuerpoBrevo($para, $asunto, $html, $texto, $opciones), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        if ($codigo < 200 || $codigo >= 300) {
            // 401 = clave inválida, 400 = remitente no verificado o datos mal formados
            throw new RuntimeException("Brevo respondió $codigo: " . substr($resp, 0, 300));
        }
        return (string) (json_decode($resp, true)['messageId'] ?? '');
    }

    private static function smtp(string $para, string $asunto, string $html, string $texto): void
    {
        $host = (string) env('MAIL_HOST');
        $puerto = (int) env('MAIL_PORT', 587);
        $seguridad = strtolower((string) env('MAIL_SEGURIDAD', 'tls'));
        $remitente = (string) env('MAIL_FROM', env('MAIL_USER'));
        $nombre = (string) env('MAIL_FROM_NAME', 'Eventia');

        $destinoSocket = ($seguridad === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . $puerto;
        $s = @stream_socket_client($destinoSocket, $errno, $errstr, 15);
        if (!$s) {
            throw new RuntimeException("Conexión SMTP fallida: $errstr");
        }
        stream_set_timeout($s, 15);
        $leer = function () use ($s): string {
            $resp = '';
            while (($linea = fgets($s, 515)) !== false) {
                $resp .= $linea;
                if (strlen($linea) < 4 || $linea[3] === ' ') {
                    break;
                }
            }
            return $resp;
        };
        $cmd = function (string $c, array $esperados) use ($s, $leer): string {
            fwrite($s, $c . "\r\n");
            $r = $leer();
            if (!in_array((int) substr($r, 0, 3), $esperados, true)) {
                throw new RuntimeException('SMTP: ' . trim($r));
            }
            return $r;
        };

        $leer(); // saludo 220
        $cmd('EHLO eventia', [250]);
        if ($seguridad === 'tls') {
            $cmd('STARTTLS', [220]);
            if (!stream_socket_enable_crypto($s, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) {
                throw new RuntimeException('No se pudo iniciar TLS');
            }
            $cmd('EHLO eventia', [250]);
        }
        $cmd('AUTH LOGIN', [334]);
        $cmd(base64_encode((string) env('MAIL_USER')), [334]);
        $cmd(base64_encode((string) env('MAIL_PASS')), [235]);
        $cmd("MAIL FROM:<$remitente>", [250]);
        $cmd("RCPT TO:<$para>", [250, 251]);
        $cmd('DATA', [354]);

        $limite = 'ev' . bin2hex(random_bytes(8));
        $cab = [
            'From: =?UTF-8?B?' . base64_encode($nombre) . "?= <$remitente>",
            "To: <$para>",
            'Subject: =?UTF-8?B?' . base64_encode($asunto) . '?=',
            'Date: ' . date('r'),
            'Message-ID: <' . bin2hex(random_bytes(12)) . '@eventia>',
            'MIME-Version: 1.0',
            "Content-Type: multipart/alternative; boundary=\"$limite\"",
        ];
        $cuerpo = implode("\r\n", $cab) . "\r\n\r\n"
            . "--$limite\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($texto))
            . "--$limite\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($html))
            . "--$limite--\r\n.";
        $cmd($cuerpo, [250]);
        $cmd('QUIT', [221]);
        fclose($s);
    }
}
