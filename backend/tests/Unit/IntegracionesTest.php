<?php
use PHPUnit\Framework\TestCase;

/** Pruebas de Cloudinary, Brevo, OpenWeather y enlaces de mapa (sin llamar a internet) */
final class IntegracionesTest extends TestCase
{
    /** Ejemplo oficial de la documentación de Cloudinary ("Generating authentication signatures") */
    public function testFirmaDeCloudinaryCoincideConLaDocumentacion(): void
    {
        $firma = AlmacenamientoCloudinary::firmar([
            'eager'     => 'w_400,h_300,c_pad|w_260,h_200,c_crop',
            'public_id' => 'sample_image',
            'timestamp' => '1315060510',
            'api_key'   => '123', // no se firma
            'file'      => 'x',   // no se firma
        ], 'abcd');
        $this->assertSame('bfd09f95f331f558cbd1320e67aa8d488770583e', $firma);
    }

    public function testUrlDeCloudinaryConTransformacion(): void
    {
        putenv('CLOUDINARY_URL=cloudinary://111:secreto@mi-nube');
        $c = new AlmacenamientoCloudinary();
        $clave = AlmacenamientoCloudinary::PREFIJO . 'eventia/logos/3/' . str_repeat('a', 32);
        $this->assertTrue(AlmacenamientoCloudinary::esClave($clave));
        $this->assertSame(
            'https://res.cloudinary.com/mi-nube/image/upload/' . ESTILOS_IMAGEN['logo'] . '/eventia/logos/3/' . str_repeat('a', 32),
            urlImagen($clave, 'logo')
        );
        $this->assertStringContainsString('/eventia/logos/3/', $c->urlTemporal($clave));
        $this->assertInstanceOf(AlmacenamientoCloudinary::class, AlmacenamientoFactory::paraClave($clave));
        $this->assertNotInstanceOf(AlmacenamientoCloudinary::class, AlmacenamientoFactory::paraClave('invitaciones/1/' . str_repeat('b', 32) . '.jpg'));
        putenv('CLOUDINARY_URL');
    }

    public function testCuerpoDeBrevo(): void
    {
        putenv('BREVO_REMITENTE=eventos@eventia.test');
        $c = CorreoService::cuerpoBrevo('ana@correo.com', 'Invitación', '<b>Hola</b>', 'Hola', ['nombre' => 'Ana', 'etiquetas' => ['invitacion']]);
        $this->assertSame(['name' => 'Eventia', 'email' => 'eventos@eventia.test'], $c['sender']);
        $this->assertSame([['email' => 'ana@correo.com', 'name' => 'Ana']], $c['to']);
        $this->assertSame('<b>Hola</b>', $c['htmlContent']);
        $this->assertSame(['invitacion'], $c['tags']);
        putenv('BREVO_REMITENTE');
    }

    public function testClimaEligeLaLecturaMasCercanaALaHoraDelEvento(): void
    {
        $tz = new DateTimeZone(date_default_timezone_get());
        $ts = fn(string $h) => (new DateTimeImmutable("2026-11-20 $h", $tz))->getTimestamp();
        $lectura = fn(string $h, float $t, float $pop, string $desc) => [
            'dt' => $ts($h), 'pop' => $pop,
            'main' => ['temp' => $t, 'feels_like' => $t, 'temp_min' => $t - 1, 'temp_max' => $t + 1, 'humidity' => 40],
            'weather' => [['description' => $desc, 'icon' => '10d']], 'wind' => ['speed' => 5],
        ];
        $datos = ['city' => ['name' => 'Aguascalientes'], 'list' => [
            $lectura('09:00', 12, 0.0, 'cielo claro'),
            $lectura('18:00', 22, 0.5, 'lluvia ligera'),
            $lectura('21:00', 17, 0.2, 'nubes'),
        ]];
        $c = ClimaService::elegir($datos, '2026-11-20', '19:00:00');
        $this->assertTrue($c['disponible']);
        $this->assertSame('18:00', $c['hora_pronostico']);
        $this->assertSame(22, $c['temperatura']);
        $this->assertSame('Lluvia ligera', $c['descripcion']);
        $this->assertSame(11, $c['minima']);
        $this->assertSame(23, $c['maxima']);
        $this->assertSame(50, $c['prob_lluvia_dia']);
        $this->assertSame(18, $c['viento_kmh']);
        $this->assertStringContainsString('paraguas', $c['consejo']);
        $this->assertNull(ClimaService::elegir($datos, '2026-11-25', null));
    }

    public function testClimaFueraDelRangoDelPronostico(): void
    {
        $lejos = date('Y-m-d', strtotime('+20 days'));
        $c = ClimaService::paraEvento($lejos, null, 21.88, -102.29);
        $this->assertFalse($c['disponible']);
        $this->assertSame(15, $c['faltan_dias']);
        $this->assertFalse(ClimaService::paraEvento('2020-01-01', null, null, null)['disponible']);
    }

    public function testEnlaceComoLlegar(): void
    {
        $url = Notificador::enlaceMapa(['lugar' => 'Jardín Las Flores', 'lat' => 21.9, 'lng' => -102.3]);
        $this->assertStringStartsWith('https://www.google.com/maps/dir/?api=1', $url);
        $this->assertStringContainsString('destination=21.9%2C-102.3', $url);
        $this->assertStringContainsString('destination=Sal', Notificador::enlaceMapa(['lugar' => 'Salón', 'lat' => null, 'lng' => null]));
        $this->assertNull(Notificador::enlaceMapa(['lugar' => '', 'lat' => null, 'lng' => null]));
    }
}
