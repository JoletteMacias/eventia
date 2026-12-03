<?php
// =====================================================
// Detección de conflictos de horario
//  - Actividades del cronograma que se empalman dentro del mismo evento
//  - Eventos del mismo organizador que caen el mismo día a horas cercanas
// Funciones puras (sin BD) para poder probarlas con PHPUnit.
// =====================================================

final class Conflictos
{
    /** Duración que se asume para un evento sin hora de fin (minutos) */
    public const DURACION_EVENTO_MIN = 240;

    public static function minutos(string $hora): int
    {
        [$h, $m] = array_map('intval', explode(':', $hora) + [0, 0]);
        return $h * 60 + $m;
    }

    /**
     * Convierte inicio/fin a un intervalo [inicio, fin) en minutos.
     * Si la hora de fin es menor o igual al inicio, la actividad termina al día siguiente (ej. 21:30–01:00).
     * Sin hora de fin se toma como un instante.
     */
    public static function intervalo(string $inicio, ?string $fin): array
    {
        $s = self::minutos($inicio);
        if ($fin === null || $fin === '') {
            return [$s, $s + 1];
        }
        $e = self::minutos($fin);
        if ($e <= $s) {
            $e += 1440;
        }
        return [$s, $e];
    }

    public static function seEmpalman(array $a, array $b): bool
    {
        return $a[0] < $b[1] && $b[0] < $a[1];
    }

    /**
     * @param array $actividades filas con id, hora_inicio, hora_fin
     * @return array<int, int[]> id => ids de actividades con las que choca
     */
    public static function cronograma(array $actividades): array
    {
        $res = [];
        $n = count($actividades);
        for ($i = 0; $i < $n; $i++) {
            $a = $actividades[$i];
            $ia = self::intervalo($a['hora_inicio'], $a['hora_fin'] ?? null);
            for ($j = $i + 1; $j < $n; $j++) {
                $b = $actividades[$j];
                $ib = self::intervalo($b['hora_inicio'], $b['hora_fin'] ?? null);
                if (self::seEmpalman($ia, $ib)) {
                    $res[(int) $a['id']][] = (int) $b['id'];
                    $res[(int) $b['id']][] = (int) $a['id'];
                }
            }
        }
        return $res;
    }

    /**
     * ¿Dos eventos chocan? Mismo día y, si ambos tienen hora, separados menos de la duración estimada.
     * Si alguno no tiene hora, se considera posible conflicto por ser el mismo día.
     */
    public static function eventosChocan(array $a, array $b): bool
    {
        if ($a['fecha'] !== $b['fecha']) {
            return false;
        }
        if (empty($a['hora']) || empty($b['hora'])) {
            return true;
        }
        return abs(self::minutos($a['hora']) - self::minutos($b['hora'])) < self::DURACION_EVENTO_MIN;
    }
}

/** Eventos activos del mismo organizador que chocan con el evento indicado */
function eventosEnConflicto(array $evento): array
{
    if (in_array($evento['estado'], ['cancelado', 'realizado'], true)) {
        return [];
    }
    $st = db()->prepare(
        "SELECT id, nombre, fecha, hora FROM eventos
          WHERE usuario_id = ? AND id <> ? AND fecha = ? AND estado IN ('planeacion','confirmado')"
    );
    $st->execute([$evento['usuario_id'], $evento['id'], $evento['fecha']]);
    return array_values(array_filter($st->fetchAll(), fn($o) => Conflictos::eventosChocan($evento, $o)));
}

/** Notifica los conflictos de un evento (cronograma y otros eventos del mismo día) */
function notificarConflictos(array $evento): void
{
    $uid = (int) $evento['usuario_id'];
    foreach (eventosEnConflicto($evento) as $o) {
        [$x, $y] = $evento['id'] < $o['id'] ? [$evento['id'], $o['id']] : [$o['id'], $evento['id']];
        crearNotificacion($uid, (int) $evento['id'], 'conflicto', 'Conflicto de horario',
            sprintf('"%s" y "%s" son el mismo día (%s) a horas cercanas.', $evento['nombre'], $o['nombre'], date('d/m/Y', strtotime($evento['fecha']))),
            "conf-ev-$x-$y-{$evento['fecha']}");
    }

    $st = db()->prepare('SELECT id, actividad, hora_inicio, hora_fin FROM cronograma WHERE evento_id = ? ORDER BY hora_inicio');
    $st->execute([$evento['id']]);
    $acts = $st->fetchAll();
    $porId = array_column($acts, null, 'id');
    foreach (Conflictos::cronograma($acts) as $id => $choques) {
        foreach ($choques as $otro) {
            if ($id < $otro) {
                $a = $porId[$id];
                $b = $porId[$otro];
                crearNotificacion($uid, (int) $evento['id'], 'conflicto', 'Actividades empalmadas',
                    sprintf('En "%s", "%s" (%s) se empalma con "%s" (%s).', $evento['nombre'],
                        $a['actividad'], substr($a['hora_inicio'], 0, 5), $b['actividad'], substr($b['hora_inicio'], 0, 5)),
                    "conf-act-$id-$otro-" . substr($a['hora_inicio'], 0, 5) . substr($b['hora_inicio'], 0, 5));
            }
        }
    }
}
