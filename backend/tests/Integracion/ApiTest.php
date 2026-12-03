<?php
use PHPUnit\Framework\TestCase;

/**
 * Pruebas de integración contra la API encendida (XAMPP).
 * Ejecutar:  EVENTIA_API_URL=http://localhost:8081/eventia/backend/index.php/api/v1 vendor/bin/phpunit --testsuite Integracion
 */
final class ApiTest extends TestCase
{
    private static ?string $url;

    public static function setUpBeforeClass(): void
    {
        self::$url = getenv('EVENTIA_API_URL') ?: null;
    }

    protected function setUp(): void
    {
        if (!self::$url) {
            $this->markTestSkipped('Define EVENTIA_API_URL para correr las pruebas de integración');
        }
    }

    private function llamar(string $metodo, string $ruta, ?array $cuerpo = null, ?string $token = null): array
    {
        $cab = ['Content-Type: application/json'];
        if ($token) {
            $cab[] = "Authorization: Bearer $token";
        }
        [$codigo, $resp] = Http::peticion($metodo, self::$url . $ruta, $cab, $cuerpo !== null ? json_encode($cuerpo) : null);
        return [$codigo, json_decode($resp, true)];
    }

    public function testLaApiResponde(): void
    {
        [$c, $j] = $this->llamar('GET', '');
        $this->assertSame(200, $c);
        $this->assertSame('Eventia', $j['api']);
    }

    public function testRechazaContrasenaIncorrecta(): void
    {
        [$c] = $this->llamar('POST', '/auth/login', ['email' => 'demo@eventia.com', 'password' => 'incorrecta']);
        $this->assertSame(401, $c);
    }

    public function testRutaPrivadaSinTokenDa401(): void
    {
        [$c] = $this->llamar('GET', '/eventos');
        $this->assertSame(401, $c);
    }

    public function testLoginDevuelveJwtYPermiteListarEventos(): void
    {
        [$c, $j] = $this->llamar('POST', '/auth/login', ['email' => 'demo@eventia.com', 'password' => 'demo1234']);
        $this->assertSame(200, $c);
        $this->assertMatchesRegularExpression('/^[\w-]+\.[\w-]+\.[\w-]+$/', $j['token']);
        [$c2, $eventos] = $this->llamar('GET', '/eventos', null, $j['token']);
        $this->assertSame(200, $c2);
        $this->assertIsArray($eventos);
    }

    public function testInvitacionConTokenInexistenteDa404(): void
    {
        [$c] = $this->llamar('GET', '/invitacion/' . str_repeat('0', 32));
        $this->assertSame(404, $c);
    }
}
