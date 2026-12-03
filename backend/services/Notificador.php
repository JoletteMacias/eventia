<?php
// =====================================================
// Patrón Factory: crea el canal adecuado según el tipo de aviso
// (push con Firebase, correo con Brevo/SMTP o SMS con Twilio).
// =====================================================

interface CanalNotificacion
{
    /** @return array{ok:bool, simulado?:bool, error?:string} */
    public function enviar(string $destino, string $asunto, string $mensaje, array $datos = []): array;
}

final class CanalPush implements CanalNotificacion
{
    public function enviar(string $destino, string $asunto, string $mensaje, array $datos = []): array
    {
        if (!FcmService::configurado()) {
            return registrarEnvioSimulado('push', substr($destino, 0, 16) . '…', $asunto, $mensaje);
        }
        $r = FcmService::enviar($destino, $asunto, $mensaje, $datos);
        return ['ok' => $r === 'ok', 'simulado' => false, 'resultado' => $r];
    }
}

final class CanalCorreo implements CanalNotificacion
{
    public function enviar(string $destino, string $asunto, string $mensaje, array $datos = []): array
    {
        return CorreoService::enviar($destino, $asunto, $datos['html'] ?? nl2br(htmlspecialchars($mensaje)), $mensaje, $datos['opciones'] ?? []);
    }
}

final class CanalSms implements CanalNotificacion
{
    public function enviar(string $destino, string $asunto, string $mensaje, array $datos = []): array
    {
        return TwilioService::enviar($destino, $mensaje);
    }
}

final class CanalFactory
{
    public static function crear(string $tipo): CanalNotificacion
    {
        return match ($tipo) {
            'push'   => new CanalPush(),
            'correo' => new CanalCorreo(),
            'sms'    => new CanalSms(),
            default  => throw new InvalidArgumentException("Canal desconocido: $tipo"),
        };
    }
}

final class Notificador
{
    /** Envía un push a todos los dispositivos registrados del usuario */
    public static function push(int $usuarioId, string $titulo, string $mensaje, array $datos = []): void
    {
        $st = db()->prepare('SELECT id, token FROM dispositivos WHERE usuario_id = ?');
        $st->execute([$usuarioId]);
        $canal = CanalFactory::crear('push');
        foreach ($st->fetchAll() as $d) {
            $r = $canal->enviar($d['token'], $titulo, $mensaje, $datos);
            if (($r['resultado'] ?? '') === 'token_invalido') {
                db()->prepare('DELETE FROM dispositivos WHERE id = ?')->execute([$d['id']]);
            }
        }
    }

    /** Enlace "Cómo llegar" al lugar (abre Google Maps o la app de mapas del celular; es solo un enlace, no usa clave) */
    public static function enlaceMapa(array $evento): ?string
    {
        $lugar = trim((string) ($evento['lugar'] ?? ''));
        $hayCoords = isset($evento['lat'], $evento['lng']) && $evento['lat'] !== null && $evento['lng'] !== null;
        if ($lugar === '' && !$hayCoords) {
            return null;
        }
        return 'https://www.google.com/maps/dir/?' . http_build_query([
            'api' => 1, 'destination' => $hayCoords ? "{$evento['lat']},{$evento['lng']}" : $lugar,
        ]);
    }

    /** Plantilla HTML común de los correos (compatible con clientes de correo: tablas y estilos en línea) */
    private static function plantilla(string $encabezado, string $titulo, array $filas, string $boton, string $enlace, string $pie, ?string $portada = null): string
    {
        $e = fn($v) => htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8');
        $html = '<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;border:1px solid #e4e0f0;border-radius:16px;overflow:hidden">';
        if ($portada) {
            $html .= '<img src="' . $e($portada) . '" alt="" width="520" style="display:block;width:100%;max-height:260px;object-fit:cover">';
        }
        $html .= '<div style="background:#5b3cc4;color:#fff;padding:24px;text-align:center">'
            . '<p style="margin:0;opacity:.85">' . $e($encabezado) . '</p>'
            . '<h1 style="margin:8px 0 0;font-size:24px">' . $e($titulo) . '</h1></div>'
            . '<div style="padding:24px;color:#263247">';
        foreach ($filas as [$etiqueta, $valor, $url]) {
            $valorHtml = $url ? '<a href="' . $e($url) . '" style="color:#5b3cc4">' . $e($valor) . '</a>' : $e($valor);
            $html .= '<p><strong>' . $e($etiqueta) . ':</strong> ' . $valorHtml . '</p>';
        }
        $html .= '<p style="text-align:center;margin:28px 0"><a href="' . $e($enlace) . '" style="background:#5b3cc4;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:bold">' . $e($boton) . '</a></p>'
            . '<p style="font-size:12px;color:#7a7f8c">' . $e($pie) . '</p></div></div>';
        return $html;
    }

    /** Arma el mensaje de invitación para un invitado */
    public static function mensajeInvitacion(array $invitado, array $evento, string $organizador): array
    {
        $fecha = fechaLarga($evento['fecha']) . ($evento['hora'] ? ', ' . substr($evento['hora'], 0, 5) . ' h' : '');
        $enlace = enlaceInvitacion($invitado['token']);
        $lugar = $evento['lugar'] ?: 'lugar por confirmar';
        $mapa = self::enlaceMapa($evento);
        $texto = "Hola {$invitado['nombre']}, $organizador te invita a \"{$evento['nombre']}\" el $fecha en $lugar. "
            . "Confirma tu asistencia aquí: $enlace" . ($mapa ? " · Cómo llegar: $mapa" : '');

        $html = self::plantilla($invitado['nombre'] . ', estás invitado a', $evento['nombre'], [
            ['Fecha', $fecha, null],
            ['Lugar', $lugar, $mapa],
            ['Organiza', $organizador, null],
        ], 'Ver invitación y confirmar', $enlace, 'Este enlace es personal. No lo compartas.',
            urlImagen($evento['imagen_clave'] ?? null, 'portada', 7 * 86400));

        return ['asunto' => 'Invitación: ' . $evento['nombre'], 'texto' => $texto, 'html' => $html];
    }

    /** Recordatorio para invitados confirmados (incluye el clima si OpenWeather ya tiene pronóstico) */
    public static function mensajeRecordatorio(array $invitado, array $evento, ?array $clima = null): array
    {
        $dias = (int) floor((strtotime($evento['fecha']) - strtotime(date('Y-m-d'))) / 86400);
        $cuando = $dias <= 0 ? 'hoy' : ($dias === 1 ? 'mañana' : "en $dias días");
        $hora = $evento['hora'] ? ' a las ' . substr($evento['hora'], 0, 5) . ' h' : '';
        $lugar = $evento['lugar'] ?: 'el lugar indicado';
        $enlace = enlaceInvitacion($invitado['token']);
        $mapa = self::enlaceMapa($evento);
        $climaTxt = $clima ? ClimaService::resumenTexto($clima) : '';

        $texto = "Hola {$invitado['nombre']}, te recordamos que $cuando es \"{$evento['nombre']}\"$hora en $lugar."
            . ($climaTxt ? " Clima: $climaTxt" : '') . " Detalles: $enlace";

        $filas = [
            ['Cuándo', fechaLarga($evento['fecha']) . $hora, null],
            ['Lugar', $lugar, $mapa],
        ];
        if ($climaTxt) {
            $filas[] = ['Clima', $climaTxt, null];
        }
        $html = self::plantilla("{$invitado['nombre']}, te esperamos $cuando en", $evento['nombre'], $filas,
            'Ver invitación', $enlace, 'Recibes este correo porque confirmaste tu asistencia.',
            urlImagen($evento['imagen_clave'] ?? null, 'portada', 7 * 86400));

        return ['asunto' => "Recordatorio: {$evento['nombre']} es $cuando", 'texto' => $texto, 'html' => $html];
    }
}

/** 2026-11-24 -> "martes 24 de noviembre de 2026" (sin depender de intl) */
function fechaLarga(string $fecha): string
{
    $t = strtotime($fecha);
    $dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    $meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    return $dias[(int) date('w', $t)] . ' ' . date('j', $t) . ' de ' . $meses[(int) date('n', $t) - 1] . ' de ' . date('Y', $t);
}
