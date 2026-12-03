<?php
// =====================================================
// Cobro del plan mensual del proveedor ($250 MXN)
//  - Stripe Checkout: la página de pago es de Stripe; Eventia nunca recibe ni guarda datos de tarjeta.
//    El pago se confirma por webhook firmado (Stripe-Signature).
//  - Sin claves en .env: modo simulación (el pago se aprueba al instante) para pruebas y presentaciones.
// =====================================================

final class PagosService
{
    public static function stripeConfigurado(): bool
    {
        return (bool) env('STRIPE_SECRET');
    }

    /** Crea la sesión de pago de Stripe y devuelve [id, url] */
    public static function crearCheckout(array $perfil, array $usuario): array
    {
        $centavos = (int) round(PLAN_PRECIO * 100);
        [$codigo, $cuerpo] = Http::peticion('POST', 'https://api.stripe.com/v1/checkout/sessions',
            ['Authorization: Bearer ' . env('STRIPE_SECRET'), 'Content-Type: application/x-www-form-urlencoded'],
            http_build_query([
                'mode' => 'payment',
                'customer_email' => $usuario['email'],
                'client_reference_id' => (string) $perfil['id'],
                'line_items' => [[
                    'quantity' => 1,
                    'price_data' => [
                        'currency' => 'mxn',
                        'unit_amount' => $centavos,
                        'product_data' => ['name' => 'Plan destacado Eventia (' . PLAN_DIAS . ' días)'],
                    ],
                ]],
                'metadata' => ['perfil_id' => $perfil['id'], 'usuario_id' => $usuario['id']],
                'success_url' => URL_APP . '/#/proveedor?pago=ok',
                'cancel_url' => URL_APP . '/#/proveedor?pago=cancelado',
            ]));
        $r = json_decode($cuerpo, true);
        if ($codigo !== 200 || empty($r['id']) || empty($r['url'])) {
            error_log("Eventia Stripe $codigo: $cuerpo");
            throw new RuntimeException('Stripe no pudo crear el pago');
        }
        return [$r['id'], $r['url']];
    }

    /**
     * Verifica la firma del webhook: HMAC-SHA256 de "timestamp.cuerpo" con el secreto del endpoint.
     * Rechaza firmas viejas (más de 5 minutos) para evitar reenvíos.
     */
    public static function firmaWebhookValida(string $cuerpo, string $cabecera, string $secreto, int $tolerancia = 300, ?int $ahora = null): bool
    {
        $t = null;
        $firmas = [];
        foreach (explode(',', $cabecera) as $parte) {
            [$k, $v] = array_pad(explode('=', trim($parte), 2), 2, '');
            if ($k === 't') {
                $t = (int) $v;
            } elseif ($k === 'v1') {
                $firmas[] = $v;
            }
        }
        if (!$t || !$firmas || abs(($ahora ?? time()) - $t) > $tolerancia) {
            return false;
        }
        $esperada = hash_hmac('sha256', $t . '.' . $cuerpo, $secreto);
        foreach ($firmas as $f) {
            if (hash_equals($esperada, $f)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Marca un pago como pagado y extiende el periodo destacado (idempotente:
     * si el pago ya estaba aplicado no hace nada).
     */
    public static function aplicarPago(int $pagoId): void
    {
        $db = db();
        $db->beginTransaction();
        try {
            $st = $db->prepare('SELECT * FROM pagos WHERE id = ? FOR UPDATE');
            $st->execute([$pagoId]);
            $pago = $st->fetch();
            if (!$pago || $pago['estado'] === 'pagado') {
                $db->commit();
                return;
            }
            $st = $db->prepare('SELECT destacado_hasta FROM perfiles_proveedor WHERE id = ? FOR UPDATE');
            $st->execute([$pago['perfil_id']]);
            $actual = $st->fetchColumn();
            // Si aún tiene días, el nuevo mes se suma al final
            $inicio = ($actual && strtotime($actual) > time()) ? $actual : date('Y-m-d H:i:s');
            $fin = date('Y-m-d H:i:s', strtotime($inicio . ' +' . PLAN_DIAS . ' days'));

            $db->prepare("UPDATE pagos SET estado = 'pagado', periodo_inicio = ?, periodo_fin = ? WHERE id = ?")
                ->execute([$inicio, $fin, $pagoId]);
            $db->prepare('UPDATE perfiles_proveedor SET destacado_hasta = ? WHERE id = ?')->execute([$fin, $pago['perfil_id']]);
            $db->commit();
        } catch (Throwable $e) {
            $db->rollBack();
            throw $e;
        }
        crearNotificacion((int) $pago['usuario_id'], null, 'plan', 'Plan activado',
            'Tu perfil aparece destacado en el directorio hasta el ' . date('d/m/Y', strtotime($fin)) . '.', 'plan-' . $pagoId);
    }
}
