<?php
// =====================================================
// Twilio: envío de SMS (invitaciones y recordatorios)
// =====================================================

final class TwilioService
{
    public static function configurado(): bool
    {
        return env('TWILIO_SID') && env('TWILIO_TOKEN') && env('TWILIO_FROM');
    }

    /** Convierte un teléfono mexicano de 10 dígitos a formato internacional E.164 */
    public static function normalizarTelefono(string $telefono): ?string
    {
        $limpio = preg_replace('/[^\d+]/', '', $telefono);
        if (str_starts_with($limpio, '+')) {
            return preg_match('/^\+\d{10,15}$/', $limpio) ? $limpio : null;
        }
        $digitos = preg_replace('/\D/', '', $limpio);
        if (strlen($digitos) === 10) {
            return '+52' . $digitos;
        }
        if (strlen($digitos) === 12 && str_starts_with($digitos, '52')) {
            return '+' . $digitos;
        }
        return null;
    }

    public static function enviar(string $telefono, string $mensaje): array
    {
        $destino = self::normalizarTelefono($telefono);
        if (!$destino) {
            return ['ok' => false, 'error' => 'Teléfono inválido'];
        }
        if (!self::configurado()) {
            return registrarEnvioSimulado('sms', $destino, '', $mensaje);
        }
        $sid = (string) env('TWILIO_SID');
        [$codigo, $cuerpo] = Http::peticion('POST',
            "https://api.twilio.com/2010-04-01/Accounts/$sid/Messages.json",
            ['Content-Type: application/x-www-form-urlencoded'],
            http_build_query(['To' => $destino, 'From' => env('TWILIO_FROM'), 'Body' => mb_substr($mensaje, 0, 1500)]),
            $sid . ':' . env('TWILIO_TOKEN'));

        if ($codigo >= 200 && $codigo < 300) {
            return ['ok' => true, 'simulado' => false];
        }
        $r = json_decode($cuerpo, true);
        error_log("Eventia Twilio $codigo: $cuerpo");
        return ['ok' => false, 'error' => $r['message'] ?? 'Twilio no pudo enviar el SMS'];
    }
}
