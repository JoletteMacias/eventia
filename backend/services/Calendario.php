<?php
// =====================================================
// Exportación del cronograma a Google Calendar
//  - Enlaces "Agregar a Google Calendar" (plantilla de evento de Google Calendar)
//  - Archivo .ics (iCalendar), que Google Calendar, Outlook y el calendario
//    del teléfono pueden importar completo.
// =====================================================

final class Calendario
{
    /** Fecha/hora de inicio y fin de una actividad del día del evento */
    public static function rango(string $fecha, string $inicio, ?string $fin, int $minutosPorDefecto = 60): array
    {
        $tz = new DateTimeZone(date_default_timezone_get());
        $ini = new DateTimeImmutable("$fecha " . substr($inicio, 0, 5), $tz);
        if ($fin) {
            $f = new DateTimeImmutable("$fecha " . substr($fin, 0, 5), $tz);
            if ($f <= $ini) {
                $f = $f->modify('+1 day'); // termina después de medianoche
            }
        } else {
            $f = $ini->modify("+$minutosPorDefecto minutes");
        }
        return [$ini, $f];
    }

    public static function urlGoogle(string $titulo, DateTimeInterface $inicio, DateTimeInterface $fin, string $detalles = '', string $lugar = ''): string
    {
        return 'https://calendar.google.com/calendar/render?' . http_build_query([
            'action'   => 'TEMPLATE',
            'text'     => $titulo,
            'dates'    => $inicio->format('Ymd\THis') . '/' . $fin->format('Ymd\THis'),
            'ctz'      => date_default_timezone_get(),
            'details'  => $detalles,
            'location' => $lugar,
        ], '', '&', PHP_QUERY_RFC3986);
    }

    /** Enlace para un evento sin hora (todo el día) */
    public static function urlGoogleDiaCompleto(string $titulo, string $fecha, string $detalles = '', string $lugar = ''): string
    {
        $d = new DateTimeImmutable($fecha);
        return 'https://calendar.google.com/calendar/render?' . http_build_query([
            'action' => 'TEMPLATE', 'text' => $titulo,
            'dates' => $d->format('Ymd') . '/' . $d->modify('+1 day')->format('Ymd'),
            'details' => $detalles, 'location' => $lugar,
        ], '', '&', PHP_QUERY_RFC3986);
    }

    public static function escaparIcs(string $t): string
    {
        return str_replace(["\\", ';', ',', "\r\n", "\n"], ['\\\\', '\\;', '\\,', '\\n', '\\n'], $t);
    }

    /** Divide líneas de más de 75 bytes como pide el estándar RFC 5545 */
    public static function plegar(string $linea): string
    {
        $out = '';
        while (strlen($linea) > 75) {
            $corte = 75;
            // No partir un carácter UTF-8 a la mitad
            while ($corte > 0 && (ord($linea[$corte]) & 0xC0) === 0x80) {
                $corte--;
            }
            $out .= substr($linea, 0, $corte) . "\r\n ";
            $linea = substr($linea, $corte);
        }
        return $out . $linea;
    }

    public static function ics(array $evento, array $actividades): string
    {
        $tz = date_default_timezone_get();
        $ahora = gmdate('Ymd\THis\Z');
        $l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Eventia//Cronograma//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
            'X-WR-CALNAME:' . self::escaparIcs($evento['nombre'])];

        $lugar = self::escaparIcs((string) ($evento['lugar'] ?? ''));
        $l[] = 'BEGIN:VEVENT';
        $l[] = "UID:evento-{$evento['id']}@eventia";
        $l[] = "DTSTAMP:$ahora";
        if (!empty($evento['hora'])) {
            [$i, $f] = self::rango($evento['fecha'], $evento['hora'], null, Conflictos::DURACION_EVENTO_MIN);
            $l[] = "DTSTART;TZID=$tz:" . $i->format('Ymd\THis');
            $l[] = "DTEND;TZID=$tz:" . $f->format('Ymd\THis');
        } else {
            $d = new DateTimeImmutable($evento['fecha']);
            $l[] = 'DTSTART;VALUE=DATE:' . $d->format('Ymd');
            $l[] = 'DTEND;VALUE=DATE:' . $d->modify('+1 day')->format('Ymd');
        }
        $l[] = 'SUMMARY:' . self::escaparIcs($evento['nombre']);
        if ($lugar !== '') {
            $l[] = "LOCATION:$lugar";
        }
        if (!empty($evento['descripcion'])) {
            $l[] = 'DESCRIPTION:' . self::escaparIcs($evento['descripcion']);
        }
        $l[] = 'END:VEVENT';

        foreach ($actividades as $a) {
            [$i, $f] = self::rango($evento['fecha'], $a['hora_inicio'], $a['hora_fin'] ?? null);
            $l[] = 'BEGIN:VEVENT';
            $l[] = "UID:actividad-{$a['id']}@eventia";
            $l[] = "DTSTAMP:$ahora";
            $l[] = "DTSTART;TZID=$tz:" . $i->format('Ymd\THis');
            $l[] = "DTEND;TZID=$tz:" . $f->format('Ymd\THis');
            $l[] = 'SUMMARY:' . self::escaparIcs($a['actividad'] . ' · ' . $evento['nombre']);
            $desc = trim(($a['descripcion'] ?? '') . (!empty($a['responsable']) ? "\nResponsable: {$a['responsable']}" : ''));
            if ($desc !== '') {
                $l[] = 'DESCRIPTION:' . self::escaparIcs($desc);
            }
            if ($lugar !== '') {
                $l[] = "LOCATION:$lugar";
            }
            $l[] = 'END:VEVENT';
        }
        $l[] = 'END:VCALENDAR';
        return implode("\r\n", array_map([self::class, 'plegar'], $l)) . "\r\n";
    }
}
