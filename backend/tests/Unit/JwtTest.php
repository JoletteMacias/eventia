<?php
use PHPUnit\Framework\TestCase;

final class JwtTest extends TestCase
{
    private string $secreto = 'secreto-de-prueba-de-al-menos-32-caracteres';

    public function testCreaYVerificaUnTokenValido(): void
    {
        $jwt = jwtCrear(['sub' => 7, 'jti' => 'abc', 'exp' => time() + 60], $this->secreto);
        $this->assertCount(3, explode('.', $jwt));
        $p = jwtVerificar($jwt, $this->secreto);
        $this->assertSame(7, $p['sub']);
    }

    public function testRechazaTokenVencido(): void
    {
        $jwt = jwtCrear(['sub' => 1, 'exp' => 1000], $this->secreto);
        $this->assertNull(jwtVerificar($jwt, $this->secreto, 2000));
    }

    public function testLaVigenciaEsDeOchoHoras(): void
    {
        $this->assertSame(8, JWT_HORAS);
        $ahora = time();
        $jwt = jwtCrear(['sub' => 1, 'exp' => $ahora + JWT_HORAS * 3600], $this->secreto);
        $this->assertNotNull(jwtVerificar($jwt, $this->secreto, $ahora + 7 * 3600));
        $this->assertNull(jwtVerificar($jwt, $this->secreto, $ahora + 8 * 3600));
    }

    public function testRechazaFirmaConOtraClave(): void
    {
        $jwt = jwtCrear(['sub' => 1, 'exp' => time() + 60], $this->secreto);
        $this->assertNull(jwtVerificar($jwt, 'otra-clave-distinta-de-32-caracteres-xx'));
    }

    public function testRechazaPayloadModificado(): void
    {
        $jwt = jwtCrear(['sub' => 1, 'exp' => time() + 60], $this->secreto);
        [$c, , $f] = explode('.', $jwt);
        $falso = base64UrlCodificar(json_encode(['sub' => 999, 'exp' => time() + 60]));
        $this->assertNull(jwtVerificar("$c.$falso.$f", $this->secreto));
    }

    public function testRechazaAlgoritmoNone(): void
    {
        $c = base64UrlCodificar(json_encode(['alg' => 'none', 'typ' => 'JWT']));
        $p = base64UrlCodificar(json_encode(['sub' => 1, 'exp' => time() + 60]));
        $this->assertNull(jwtVerificar("$c.$p.", $this->secreto));
    }
}
