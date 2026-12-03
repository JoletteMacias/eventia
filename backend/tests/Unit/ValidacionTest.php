<?php
use PHPUnit\Framework\TestCase;

final class ValidacionTest extends TestCase
{
    public function testPoliticaDeContrasenas(): void
    {
        $this->assertTrue((bool) passwordSegura('Segura#2026abc'));
        $this->assertFalse((bool) passwordSegura('demo1234'));          // corta y sin mayúscula ni símbolo
        $this->assertFalse((bool) passwordSegura('sinmayuscula#2026'));
        $this->assertFalse((bool) passwordSegura('SINMINUSCULA#2026'));
        $this->assertFalse((bool) passwordSegura('SinSimbolo2026ab'));
        $this->assertFalse((bool) passwordSegura('SinNumero#Abcdef'));
        $this->assertFalse((bool) passwordSegura(str_repeat('Aa1#', 19))); // más de 72
    }

    public function testSanitizaEtiquetasPeroRespetaTextoNormal(): void
    {
        $this->assertSame('Hola', sanitizarTexto('<script>alert(1)</script>Hola'));
        $this->assertSame('Ana López', sanitizarTexto('<b>Ana</b> López'));
        $this->assertSame('te quiero <3 y 2 < 5', sanitizarTexto('te quiero <3 y 2 < 5'));
        $this->assertSame('ab', sanitizarTexto("a\x00b"));
    }

    public function testValidarLimpiaYConvierteTipos(): void
    {
        $r = validar(
            ['nombre' => '  Boda  ', 'fecha' => '2026-12-12', 'hora' => '17:30', 'presupuesto' => '1500.456', 'lat' => '21.88', 'pagado' => 'true'],
            [
                'nombre' => ['tipo' => 'string', 'req' => true, 'max' => 150],
                'fecha' => ['tipo' => 'date', 'req' => true],
                'hora' => ['tipo' => 'time'],
                'presupuesto' => ['tipo' => 'decimal'],
                'lat' => ['tipo' => 'lat'],
                'pagado' => ['tipo' => 'bool'],
            ]
        );
        $this->assertSame('Boda', $r['nombre']);
        $this->assertSame('17:30:00', $r['hora']);
        $this->assertSame(1500.46, $r['presupuesto']);
        $this->assertSame(21.88, $r['lat']);
        $this->assertSame(1, $r['pagado']);
    }

    public function testVigenciaDeInvitacion(): void
    {
        $this->assertSame('2026-12-13 23:59:59', vigenciaInvitacion('2026-12-12'));
        $this->assertStringStartsWith('https://eventia.test/#/invitacion/', enlaceInvitacion(str_repeat('a', 32)));
    }

    public function testTelefonosParaTwilio(): void
    {
        $this->assertSame('+524491234567', TwilioService::normalizarTelefono('449 123 4567'));
        $this->assertSame('+524491234567', TwilioService::normalizarTelefono('52 449 123 4567'));
        $this->assertSame('+14155550100', TwilioService::normalizarTelefono('+1 415 555 0100'));
        $this->assertNull(TwilioService::normalizarTelefono('12345'));
    }

    public function testDetectaTipoRealDeArchivo(): void
    {
        $tmp = tempnam(sys_get_temp_dir(), 'ev');
        file_put_contents($tmp, "%PDF-1.7\n...");
        $this->assertSame('application/pdf', detectarMime($tmp));
        file_put_contents($tmp, "MZ\x90\x00 ejecutable disfrazado");
        $this->assertSame('', detectarMime($tmp));
        unlink($tmp);
    }
}
