<?php
// =====================================================
// Archivos: comprobantes de pago y descarga con URL firmada
// =====================================================

/** Sube el comprobante de un gasto (JPG, PNG, WEBP o PDF) */
function gastosSubirComprobante(int $id): void
{
    $gasto = recursoObtenerPropio('gastos', $id);
    [$tmp, $mime, $ext] = validarArchivoSubido('archivo', array_keys(ARCHIVO_TIPOS));
    $clave = "comprobantes/{$gasto['evento_id']}/" . bin2hex(random_bytes(16)) . ".$ext";
    $alm = AlmacenamientoFactory::crear();
    $alm->guardar($tmp, $clave, $mime);
    db()->prepare('UPDATE gastos SET comprobante_clave = ?, comprobante_tipo = ? WHERE id = ?')->execute([$clave, $mime, $id]);
    if (!empty($gasto['comprobante_clave'])) {
        $alm->eliminar($gasto['comprobante_clave']);
    }
    recursoResponderFila('gastos', $id);
}

function gastosEliminarComprobante(int $id): void
{
    $gasto = recursoObtenerPropio('gastos', $id);
    if (!empty($gasto['comprobante_clave'])) {
        AlmacenamientoFactory::crear()->eliminar($gasto['comprobante_clave']);
        db()->prepare('UPDATE gastos SET comprobante_clave = NULL, comprobante_tipo = NULL WHERE id = ?')->execute([$id]);
    }
    recursoResponderFila('gastos', $id);
}

/**
 * Entrega un archivo guardado localmente. Igual que en S3, el enlace lleva
 * fecha de expiración y una firma HMAC, así que no se puede inventar ni reutilizar.
 */
function archivosDescargar(): void
{
    $clave = (string) ($_GET['c'] ?? '');
    $expira = (int) ($_GET['e'] ?? 0);
    $firma = (string) ($_GET['f'] ?? '');
    if (!preg_match(PATRON_CLAVE_ARCHIVO, $clave) || $expira < time()
        || !hash_equals(AlmacenamientoLocal::firma($clave, $expira), $firma)) {
        logSeguridad('archivo_firma_invalida', ['clave' => substr($clave, 0, 80)]);
        error('Enlace inválido o vencido', 403);
    }
    $ruta = (new AlmacenamientoLocal())->ruta($clave);
    if (!is_file($ruta)) {
        error('Archivo no encontrado', 404);
    }
    $mime = detectarMime($ruta) ?: 'application/octet-stream';
    header_remove('Content-Type');
    header_remove('Content-Security-Policy'); // permite que el visor de PDF/imágenes del navegador lo muestre
    header('Content-Type: ' . $mime);
    header('Content-Length: ' . filesize($ruta));
    header('Content-Disposition: inline; filename="' . basename($ruta) . '"');
    header('Cache-Control: private, max-age=600');
    readfile($ruta);
    exit;
}
