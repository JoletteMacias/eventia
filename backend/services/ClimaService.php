<?php
// =====================================================
// Clima del día del evento con OpenWeather (plan gratuito)
// API: "5 day / 3 hour forecast"  https://api.openweathermap.org/data/2.5/forecast
//  - Pronóstico disponible solo para los próximos 5 días (OpenWeather no da más en el plan gratis).
//  - La clave vive en el backend (.env), nunca en la app.
//  - Respuestas en caché 1 hora por coordenada para no gastar llamadas.
// =====================================================

final class ClimaService
{
    private const URL = 'https://api.openweathermap.org/data/2.5/forecast';
    private const CACHE_SEGUNDOS = 3600;
    public const DIAS_PRONOSTICO = 5;

    public static function configurado(): bool
    {
        return (bool) env('OPENWEATHER_API_KEY');
    }

    /**
     * Clima del evento (fecha AAAA-MM-DD, hora HH:MM opcional, coordenadas opcionales).
     * Sin coordenadas usa la ciudad por defecto (Aguascalientes).
     */
    public static function paraEvento(string $fecha, ?string $hora, $lat, $lng): array
    {
        $usaCiudad = $lat === null || $lng === null || $lat === '' || $lng === '';
        $lat = $usaCiudad ? (float) env('CLIMA_LAT_DEFECTO', 21.8818) : (float) $lat;
        $lng = $usaCiudad ? (float) env('CLIMA_LNG_DEFECTO', -102.2916) : (float) $lng;

        $dias = (int) floor((strtotime($fecha) - strtotime(date('Y-m-d'))) / 86400);
        if ($dias < 0) {
            return self::noDisponible('El evento ya pasó');
        }
        if ($dias > self::DIAS_PRONOSTICO) {
            return self::noDisponible('El pronóstico se publica ' . self::DIAS_PRONOSTICO . ' días antes del evento', $dias - self::DIAS_PRONOSTICO);
        }
        if (!self::configurado()) {
            return self::noDisponible('Falta OPENWEATHER_API_KEY en backend/.env');
        }
        try {
            $datos = self::pronostico($lat, $lng);
        } catch (Throwable $e) {
            error_log('Eventia clima: ' . $e->getMessage());
            return self::noDisponible('No se pudo consultar el clima');
        }
        $r = self::elegir($datos, $fecha, $hora);
        if ($r === null) {
            return self::noDisponible('Aún no hay pronóstico para esa hora');
        }
        $r['aproximado'] = $usaCiudad;
        return $r;
    }

    private static function noDisponible(string $motivo, ?int $faltanDias = null): array
    {
        return array_filter(['disponible' => false, 'motivo' => $motivo, 'faltan_dias' => $faltanDias], fn($v) => $v !== null);
    }

    /** Llama a OpenWeather (con caché en logs/clima/) */
    private static function pronostico(float $lat, float $lng): array
    {
        $dir = dirname(__DIR__) . '/logs/clima';
        $archivo = $dir . '/' . sprintf('%.2f_%.2f', $lat, $lng) . '.json';
        if (is_readable($archivo) && filemtime($archivo) > time() - self::CACHE_SEGUNDOS) {
            $c = json_decode((string) file_get_contents($archivo), true);
            if (is_array($c)) {
                return $c;
            }
        }
        $url = self::URL . '?' . http_build_query([
            'lat' => round($lat, 4), 'lon' => round($lng, 4), 'units' => 'metric', 'lang' => 'es',
            'appid' => env('OPENWEATHER_API_KEY'),
        ]);
        [$codigo, $cuerpo] = Http::peticion('GET', $url, ['Accept: application/json'], null, null, 10);
        if ($codigo !== 200) {
            // 401 = clave inválida o aún no activada (tarda hasta 2 horas después de crearla)
            throw new RuntimeException("OpenWeather respondió $codigo");
        }
        $datos = json_decode($cuerpo, true);
        if (!is_array($datos) || empty($datos['list'])) {
            throw new RuntimeException('Respuesta de OpenWeather inválida');
        }
        if (!is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }
        @file_put_contents($archivo, $cuerpo, LOCK_EX);
        return $datos;
    }

    /**
     * Toma la lectura de 3 horas más cercana a la hora del evento (12:00 si no tiene hora)
     * y calcula mínima / máxima / probabilidad de lluvia de ese día. Pública para pruebas.
     */
    public static function elegir(array $datos, string $fecha, ?string $hora): ?array
    {
        $tz = new DateTimeZone(date_default_timezone_get());
        $objetivo = (new DateTimeImmutable($fecha . ' ' . ($hora ? substr($hora, 0, 5) : '12:00'), $tz))->getTimestamp();

        $delDia = array_values(array_filter($datos['list'] ?? [], fn($p) =>
            (new DateTimeImmutable('@' . $p['dt']))->setTimezone($tz)->format('Y-m-d') === $fecha));
        if (!$delDia) {
            return null;
        }
        usort($delDia, fn($a, $b) => abs($a['dt'] - $objetivo) <=> abs($b['dt'] - $objetivo));
        $p = $delDia[0];

        $temps = array_merge(...array_map(fn($x) => [$x['main']['temp_min'], $x['main']['temp_max']], $delDia));
        $lluvia = (int) round(max(array_map(fn($x) => (float) ($x['pop'] ?? 0), $delDia)) * 100);
        $icono = (string) ($p['weather'][0]['icon'] ?? '01d');
        $descripcion = (string) ($p['weather'][0]['description'] ?? '');

        return [
            'disponible'      => true,
            'fecha'           => $fecha,
            'hora_pronostico' => (new DateTimeImmutable('@' . $p['dt']))->setTimezone($tz)->format('H:i'),
            'temperatura'     => (int) round($p['main']['temp']),
            'sensacion'       => (int) round($p['main']['feels_like'] ?? $p['main']['temp']),
            'minima'          => (int) round(min($temps)),
            'maxima'          => (int) round(max($temps)),
            'descripcion'     => mb_strtoupper(mb_substr($descripcion, 0, 1)) . mb_substr($descripcion, 1),
            'icono'           => $icono,
            'icono_url'       => "https://openweathermap.org/img/wn/{$icono}@2x.png",
            'prob_lluvia'     => (int) round(((float) ($p['pop'] ?? 0)) * 100),
            'prob_lluvia_dia' => $lluvia,
            'humedad'         => (int) ($p['main']['humidity'] ?? 0),
            'viento_kmh'      => (int) round(((float) ($p['wind']['speed'] ?? 0)) * 3.6),
            'ciudad'          => (string) ($datos['city']['name'] ?? ''),
            'consejo'         => self::consejo($lluvia, (float) max($temps), (float) min($temps)),
            'fuente'          => 'OpenWeather',
        ];
    }

    public static function consejo(int $lluvia, float $max, float $min): string
    {
        return match (true) {
            $lluvia >= 60 => 'Alta probabilidad de lluvia: considera un plan bajo techo o carpas.',
            $lluvia >= 30 => 'Podría llover: lleva paraguas.',
            $max >= 32    => 'Hará calor: ten agua y sombra para los invitados.',
            $min <= 8     => 'Hará frío: lleva abrigo.',
            default       => 'Buen clima para el evento.',
        };
    }

    /** Texto corto para correos y notificaciones */
    public static function resumenTexto(array $c): string
    {
        if (empty($c['disponible'])) {
            return '';
        }
        return "{$c['descripcion']}, {$c['temperatura']} °C (mín. {$c['minima']} / máx. {$c['maxima']}), "
            . "lluvia {$c['prob_lluvia_dia']} %. {$c['consejo']}";
    }
}
