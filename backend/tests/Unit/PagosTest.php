<?php
use PHPUnit\Framework\TestCase;

final class PagosTest extends TestCase
{
    private string $secreto = 'whsec_prueba';

    private function firma(string $cuerpo, int $t): string
    {
        return "t=$t,v1=" . hash_hmac('sha256', "$t.$cuerpo", $this->secreto);
    }

    public function testAceptaWebhookDeStripeFirmadoCorrectamente(): void
    {
        $cuerpo = '{"type":"checkout.session.completed"}';
        $this->assertTrue(PagosService::firmaWebhookValida($cuerpo, $this->firma($cuerpo, 1000), $this->secreto, 300, 1010));
    }

    public function testRechazaCuerpoModificado(): void
    {
        $firma = $this->firma('{"monto":250}', 1000);
        $this->assertFalse(PagosService::firmaWebhookValida('{"monto":1}', $firma, $this->secreto, 300, 1000));
    }

    public function testRechazaFirmaViejaParaEvitarReenvios(): void
    {
        $cuerpo = '{}';
        $this->assertFalse(PagosService::firmaWebhookValida($cuerpo, $this->firma($cuerpo, 1000), $this->secreto, 300, 2000));
    }

    public function testRechazaCabeceraIncompleta(): void
    {
        $this->assertFalse(PagosService::firmaWebhookValida('{}', 'v1=abc', $this->secreto));
        $this->assertFalse(PagosService::firmaWebhookValida('{}', '', $this->secreto));
    }

    public function testPlanDeDoscientosCincuentaPorTreintaDias(): void
    {
        $this->assertSame(250.0, PLAN_PRECIO);
        $this->assertSame(30, PLAN_DIAS);
    }

    public function testCategoriasDelDirectorio(): void
    {
        foreach (['lugar', 'comida', 'fotografia', 'musica'] as $c) {
            $this->assertArrayHasKey($c, CATEGORIAS_PROVEEDOR);
        }
    }
}
