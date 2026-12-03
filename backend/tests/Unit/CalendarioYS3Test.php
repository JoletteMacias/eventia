<?php
use PHPUnit\Framework\TestCase;

final class CalendarioYS3Test extends TestCase
{
    public function testEnlaceDeGoogleCalendar(): void
    {
        [$i, $f] = Calendario::rango('2026-12-12', '21:30', '01:00');
        $this->assertSame('2026-12-13 01:00', $f->format('Y-m-d H:i'));
        $url = Calendario::urlGoogle('Baile', $i, $f, 'Pista', 'Salón');
        $this->assertStringStartsWith('https://calendar.google.com/calendar/render?action=TEMPLATE', $url);
        $this->assertStringContainsString('dates=20261212T213000%2F20261213T010000', $url);
    }

    public function testArchivoIcs(): void
    {
        $ics = Calendario::ics(
            ['id' => 1, 'nombre' => 'Boda; Ana, Luis', 'fecha' => '2026-12-12', 'hora' => '17:00:00', 'lugar' => 'Jardín', 'descripcion' => null],
            [['id' => 5, 'actividad' => 'Ceremonia', 'hora_inicio' => '17:00:00', 'hora_fin' => '18:00:00', 'descripcion' => null, 'responsable' => 'Juez']]
        );
        $this->assertStringStartsWith("BEGIN:VCALENDAR\r\n", $ics);
        $this->assertSame(2, substr_count($ics, 'BEGIN:VEVENT'));
        $this->assertStringContainsString('SUMMARY:Boda\; Ana\, Luis', $ics);
        foreach (explode("\r\n", $ics) as $linea) {
            $this->assertLessThanOrEqual(75, strlen($linea));
        }
    }

    /** Ejemplo oficial de AWS: "Authenticating Requests: Using Query Parameters" (Signature V4) */
    public function testUrlPrefirmadaDeS3CoincideConEjemploDeAws(): void
    {
        putenv('AWS_BUCKET=examplebucket');
        putenv('AWS_REGION=us-east-1');
        putenv('AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE');
        putenv('AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY');
        $s3 = new AlmacenamientoS3('examplebucket.s3.amazonaws.com');
        $url = $s3->urlTemporal('test.txt', 86400, gmmktime(0, 0, 0, 5, 24, 2013));
        $this->assertStringEndsWith('X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404', $url);
    }

    /** Ejemplo oficial de AWS: "GET Object" con cabecera Range (Signature V4 en cabeceras) */
    public function testFirmaDeCabecerasS3CoincideConEjemploDeAws(): void
    {
        putenv('AWS_BUCKET=examplebucket');
        putenv('AWS_REGION=us-east-1');
        putenv('AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE');
        putenv('AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY');
        $s3 = new AlmacenamientoS3('examplebucket.s3.amazonaws.com');
        $cab = $s3->firmarPeticion('GET', 'test.txt', hash('sha256', ''), ['range' => 'bytes=0-9'], gmmktime(0, 0, 0, 5, 24, 2013));
        $auth = end($cab);
        $this->assertStringEndsWith('Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41', $auth);
    }
}
