<?php
use PHPUnit\Framework\TestCase;

final class ConflictosTest extends TestCase
{
    public function testDetectaActividadesEmpalmadas(): void
    {
        $r = Conflictos::cronograma([
            ['id' => 1, 'hora_inicio' => '18:00:00', 'hora_fin' => '19:00:00'],
            ['id' => 2, 'hora_inicio' => '18:30:00', 'hora_fin' => '20:00:00'],
            ['id' => 3, 'hora_inicio' => '20:00:00', 'hora_fin' => '21:00:00'],
        ]);
        $this->assertSame([1 => [2], 2 => [1]], $r);
    }

    public function testActividadesSeguidasNoChocan(): void
    {
        $this->assertSame([], Conflictos::cronograma([
            ['id' => 1, 'hora_inicio' => '19:00', 'hora_fin' => '20:00'],
            ['id' => 2, 'hora_inicio' => '20:00', 'hora_fin' => '21:30'],
        ]));
    }

    public function testActividadQueCruzaMedianoche(): void
    {
        // Baile 21:30–01:00 choca con un brindis a las 00:00 del mismo programa (24:00)
        $this->assertSame([1350, 1500], Conflictos::intervalo('22:30', '01:00'));
        $this->assertTrue(Conflictos::seEmpalman(Conflictos::intervalo('21:30', '01:00'), Conflictos::intervalo('23:00', '23:30')));
    }

    public function testActividadSinHoraFinEsUnInstante(): void
    {
        $r = Conflictos::cronograma([
            ['id' => 1, 'hora_inicio' => '18:00', 'hora_fin' => '19:00'],
            ['id' => 2, 'hora_inicio' => '18:15', 'hora_fin' => null],
            ['id' => 3, 'hora_inicio' => '19:00', 'hora_fin' => null],
        ]);
        $this->assertSame([1 => [2], 2 => [1]], $r);
    }

    public function testEventosDelMismoDia(): void
    {
        $a = ['fecha' => '2026-12-12', 'hora' => '17:00:00'];
        $this->assertTrue(Conflictos::eventosChocan($a, ['fecha' => '2026-12-12', 'hora' => '19:00:00']));
        $this->assertFalse(Conflictos::eventosChocan($a, ['fecha' => '2026-12-12', 'hora' => '22:00:00']));
        $this->assertTrue(Conflictos::eventosChocan($a, ['fecha' => '2026-12-12', 'hora' => null]));
        $this->assertFalse(Conflictos::eventosChocan($a, ['fecha' => '2026-12-13', 'hora' => '17:00:00']));
    }
}
