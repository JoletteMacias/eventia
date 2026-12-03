<?php
// =====================================================
// Almacenamiento de archivos
//  - local:      carpeta backend/uploads (desarrollo con XAMPP)
//  - s3:         Amazon S3, firmado con AWS Signature Version 4 (comprobantes privados)
//  - cloudinary: imágenes (portada del evento, logo y galería del proveedor) con
//                recorte, compresión y formato automático (f_auto, q_auto) en su CDN.
// Los comprobantes (PDF / fotos de tickets) siempre van a local o S3 porque son privados.
// Las imágenes se suben a Cloudinary cuando está configurado; si no, también a local o S3.
// =====================================================

interface Almacenamiento
{
    public function guardar(string $rutaTemporal, string $clave, string $mime): void;
    public function urlTemporal(string $clave, int $segundos = 900): string;
    public function eliminar(string $clave): void;
}

final class AlmacenamientoFactory
{
    /** Archivos privados (comprobantes) */
    public static function crear(): Almacenamiento
    {
        return ALMACENAMIENTO === 's3' ? new AlmacenamientoS3() : new AlmacenamientoLocal();
    }

    /** Imágenes públicas de la app: Cloudinary si está configurado */
    public static function imagenes(): Almacenamiento
    {
        return AlmacenamientoCloudinary::configurado() ? new AlmacenamientoCloudinary() : self::crear();
    }

    /** El almacenamiento donde vive una clave ya guardada (las de Cloudinary llevan el prefijo "cloudinary:") */
    public static function paraClave(string $clave): Almacenamiento
    {
        return AlmacenamientoCloudinary::esClave($clave) ? new AlmacenamientoCloudinary() : self::crear();
    }
}

/** Transformaciones de Cloudinary por uso de la imagen */
const ESTILOS_IMAGEN = [
    'portada'   => 'c_fill,g_auto,w_1200,h_630,f_auto,q_auto',   // portada del evento / invitación (16:9 aprox.)
    'miniatura' => 'c_fill,g_auto,w_480,h_320,f_auto,q_auto',    // tarjetas del directorio
    'logo'      => 'c_pad,b_white,w_256,h_256,f_auto,q_auto',    // logo cuadrado del proveedor
    'galeria'   => 'c_limit,w_1600,f_auto,q_auto',               // fotos de trabajos
];

/** Clave nueva para una imagen: en Cloudinary "cloudinary:eventia/<carpeta>/<id>/<aleatorio>" */
function nuevaClaveImagen(Almacenamiento $alm, string $carpeta, int $id, string $ext): string
{
    $aleatorio = bin2hex(random_bytes(16));
    return $alm instanceof AlmacenamientoCloudinary
        ? AlmacenamientoCloudinary::PREFIJO . "eventia/$carpeta/$id/$aleatorio"
        : "$carpeta/$id/$aleatorio.$ext";
}

/** URL para mostrar una imagen guardada (Cloudinary con transformación, o URL firmada local/S3) */
function urlImagen(?string $clave, string $estilo = 'galeria', int $segundos = 3600): ?string
{
    if (empty($clave)) {
        return null;
    }
    try {
        $alm = AlmacenamientoFactory::paraClave($clave);
        return $alm instanceof AlmacenamientoCloudinary
            ? $alm->url($clave, ESTILOS_IMAGEN[$estilo] ?? ESTILOS_IMAGEN['galeria'])
            : $alm->urlTemporal($clave, $segundos);
    } catch (Throwable $e) {
        error_log('Eventia imagen: ' . $e->getMessage());
        return null;
    }
}

/** Borra un archivo sin interrumpir la petición si el servicio falla */
function eliminarArchivo(?string $clave): void
{
    if (empty($clave)) {
        return;
    }
    try {
        AlmacenamientoFactory::paraClave($clave)->eliminar($clave);
    } catch (Throwable $e) {
        error_log('Eventia archivos: ' . $e->getMessage());
    }
}

/** Tipos de archivo permitidos (se valida el contenido real, no la extensión) */
const ARCHIVO_TIPOS = [
    'image/jpeg'      => 'jpg',
    'image/png'       => 'png',
    'image/webp'      => 'webp',
    'application/pdf' => 'pdf',
];
const PATRON_CLAVE_ARCHIVO = '#^(invitaciones|comprobantes|proveedores|logos)/\d+/[a-f0-9]{32}\.(jpg|png|webp|pdf)$#';

final class AlmacenamientoLocal implements Almacenamiento
{
    private string $base;

    public function __construct()
    {
        $this->base = dirname(__DIR__) . '/uploads';
    }

    public function ruta(string $clave): string
    {
        if (!preg_match(PATRON_CLAVE_ARCHIVO, $clave)) {
            throw new InvalidArgumentException('Clave de archivo inválida');
        }
        return $this->base . '/' . $clave;
    }

    public function guardar(string $rutaTemporal, string $clave, string $mime): void
    {
        $destino = $this->ruta($clave);
        if (!is_dir(dirname($destino))) {
            mkdir(dirname($destino), 0750, true);
        }
        $ok = is_uploaded_file($rutaTemporal) ? move_uploaded_file($rutaTemporal, $destino) : copy($rutaTemporal, $destino);
        if (!$ok) {
            throw new RuntimeException('No se pudo guardar el archivo');
        }
    }

    public function urlTemporal(string $clave, int $segundos = 900): string
    {
        $expira = time() + $segundos;
        return URL_API_PUBLICA . '/archivos?' . http_build_query([
            'c' => $clave, 'e' => $expira, 'f' => self::firma($clave, $expira),
        ]);
    }

    public static function firma(string $clave, int $expira): string
    {
        return hash_hmac('sha256', $clave . '|' . $expira, JWT_SECRETO);
    }

    public function eliminar(string $clave): void
    {
        $ruta = $this->ruta($clave);
        if (is_file($ruta)) {
            unlink($ruta);
        }
    }
}

final class AlmacenamientoS3 implements Almacenamiento
{
    private string $region;
    private string $bucket;
    private string $llave;
    private string $secreto;
    private ?string $hostPersonalizado;

    /** $host permite usar servicios compatibles con S3 (o los ejemplos oficiales de AWS en las pruebas) */
    public function __construct(?string $host = null)
    {
        $this->hostPersonalizado = $host ?? (env('AWS_S3_HOST') ?: null);
        $this->region = (string) env('AWS_REGION', 'us-east-1');
        $this->bucket = (string) env('AWS_BUCKET', '');
        $this->llave = (string) env('AWS_ACCESS_KEY_ID', '');
        $this->secreto = (string) env('AWS_SECRET_ACCESS_KEY', '');
        if ($this->bucket === '' || $this->llave === '' || $this->secreto === '') {
            throw new RuntimeException('Faltan AWS_BUCKET / AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY en .env');
        }
    }

    private function host(): string
    {
        return $this->hostPersonalizado ?? "{$this->bucket}.s3.{$this->region}.amazonaws.com";
    }

    private static function codificarRuta(string $clave): string
    {
        return '/' . implode('/', array_map('rawurlencode', explode('/', $clave)));
    }

    private function llaveFirma(string $fecha): string
    {
        $k = hash_hmac('sha256', $fecha, 'AWS4' . $this->secreto, true);
        $k = hash_hmac('sha256', $this->region, $k, true);
        $k = hash_hmac('sha256', 's3', $k, true);
        return hash_hmac('sha256', 'aws4_request', $k, true);
    }

    /** Firma una petición y devuelve las cabeceras listas para cURL */
    public function firmarPeticion(string $metodo, string $clave, string $hashCuerpo, array $extra = [], ?int $ahora = null): array
    {
        $ahora ??= time();
        $amzFecha = gmdate('Ymd\THis\Z', $ahora);
        $fecha = gmdate('Ymd', $ahora);
        $cab = array_change_key_case($extra + [
            'host' => $this->host(), 'x-amz-content-sha256' => $hashCuerpo, 'x-amz-date' => $amzFecha,
        ]);
        ksort($cab);
        $canonCab = '';
        foreach ($cab as $k => $v) {
            $canonCab .= $k . ':' . trim((string) $v) . "\n";
        }
        $firmadas = implode(';', array_keys($cab));
        $canonica = implode("\n", [$metodo, self::codificarRuta($clave), '', $canonCab, $firmadas, $hashCuerpo]);
        $alcance = "$fecha/{$this->region}/s3/aws4_request";
        $aFirmar = "AWS4-HMAC-SHA256\n$amzFecha\n$alcance\n" . hash('sha256', $canonica);
        $firma = hash_hmac('sha256', $aFirmar, $this->llaveFirma($fecha));

        $salida = [];
        foreach ($cab as $k => $v) {
            if ($k !== 'host') {
                $salida[] = "$k: $v";
            }
        }
        $salida[] = "Authorization: AWS4-HMAC-SHA256 Credential={$this->llave}/$alcance, SignedHeaders=$firmadas, Signature=$firma";
        return $salida;
    }

    public function guardar(string $rutaTemporal, string $clave, string $mime): void
    {
        $cuerpo = (string) file_get_contents($rutaTemporal);
        $cab = $this->firmarPeticion('PUT', $clave, hash('sha256', $cuerpo), ['content-type' => $mime]);
        [$codigo, $resp] = Http::peticion('PUT', 'https://' . $this->host() . self::codificarRuta($clave), $cab, $cuerpo, null, 60);
        if ($codigo !== 200) {
            error_log("Eventia S3 PUT $codigo: $resp");
            throw new RuntimeException('Amazon S3 rechazó el archivo');
        }
    }

    public function urlTemporal(string $clave, int $segundos = 900, ?int $ahora = null): string
    {
        $ahora ??= time();
        $amzFecha = gmdate('Ymd\THis\Z', $ahora);
        $fecha = gmdate('Ymd', $ahora);
        $alcance = "$fecha/{$this->region}/s3/aws4_request";
        $q = [
            'X-Amz-Algorithm'     => 'AWS4-HMAC-SHA256',
            'X-Amz-Credential'    => "{$this->llave}/$alcance",
            'X-Amz-Date'          => $amzFecha,
            'X-Amz-Expires'       => (string) $segundos,
            'X-Amz-SignedHeaders' => 'host',
        ];
        ksort($q);
        $canonQuery = implode('&', array_map(fn($k, $v) => rawurlencode($k) . '=' . rawurlencode($v), array_keys($q), $q));
        $canonica = implode("\n", ['GET', self::codificarRuta($clave), $canonQuery, 'host:' . $this->host() . "\n", 'host', 'UNSIGNED-PAYLOAD']);
        $aFirmar = "AWS4-HMAC-SHA256\n$amzFecha\n$alcance\n" . hash('sha256', $canonica);
        $firma = hash_hmac('sha256', $aFirmar, $this->llaveFirma($fecha));
        return 'https://' . $this->host() . self::codificarRuta($clave) . "?$canonQuery&X-Amz-Signature=$firma";
    }

    public function eliminar(string $clave): void
    {
        $cab = $this->firmarPeticion('DELETE', $clave, hash('sha256', ''));
        Http::peticion('DELETE', 'https://' . $this->host() . self::codificarRuta($clave), $cab);
    }
}

/**
 * Cloudinary (API de subida firmada). La API secret nunca sale del backend.
 * Configuración en .env: CLOUDINARY_URL=cloudinary://API_KEY:API_SECRET@CLOUD_NAME
 * (o CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET por separado).
 */
final class AlmacenamientoCloudinary implements Almacenamiento
{
    public const PREFIJO = 'cloudinary:';
    private string $nube;
    private string $llave;
    private string $secreto;

    public function __construct()
    {
        [$this->nube, $this->llave, $this->secreto] = self::credenciales();
        if ($this->nube === '' || $this->llave === '' || $this->secreto === '') {
            throw new RuntimeException('Faltan las credenciales de Cloudinary en .env');
        }
    }

    /** @return array{0:string,1:string,2:string} [cloud_name, api_key, api_secret] */
    public static function credenciales(): array
    {
        $url = (string) env('CLOUDINARY_URL', '');
        if (preg_match('#^cloudinary://([^:]+):([^@]+)@(.+)$#', $url, $m)) {
            return [trim($m[3]), trim($m[1]), trim($m[2])];
        }
        return [(string) env('CLOUDINARY_CLOUD_NAME', ''), (string) env('CLOUDINARY_API_KEY', ''), (string) env('CLOUDINARY_API_SECRET', '')];
    }

    public static function configurado(): bool
    {
        [$n, $k, $s] = self::credenciales();
        return $n !== '' && $k !== '' && $s !== '';
    }

    public static function esClave(string $clave): bool
    {
        return str_starts_with($clave, self::PREFIJO);
    }

    private static function publicId(string $clave): string
    {
        $id = self::esClave($clave) ? substr($clave, strlen(self::PREFIJO)) : $clave;
        if (!preg_match('#^[a-z0-9_/\-]{3,200}$#', $id)) {
            throw new InvalidArgumentException('Clave de Cloudinary inválida');
        }
        return $id;
    }

    /**
     * Firma de Cloudinary: parámetros ordenados "a=1&b=2" + API secret, con SHA-1.
     * (No se firman file, api_key, resource_type ni cloud_name.)
     */
    public static function firmar(array $parametros, string $secreto): string
    {
        $parametros = array_filter($parametros, fn($v, $k) => $v !== null && $v !== ''
            && !in_array($k, ['file', 'api_key', 'resource_type', 'cloud_name', 'signature'], true), ARRAY_FILTER_USE_BOTH);
        ksort($parametros);
        $cadena = implode('&', array_map(fn($k, $v) => "$k=$v", array_keys($parametros), $parametros));
        return sha1($cadena . $secreto);
    }

    private function peticionFirmada(string $accion, array $parametros, ?CURLFile $archivo = null): array
    {
        $parametros['timestamp'] = (string) time();
        $cuerpo = $parametros + ['api_key' => $this->llave, 'signature' => self::firmar($parametros, $this->secreto)];
        if ($archivo) {
            $cuerpo['file'] = $archivo;
        }
        [$codigo, $resp] = Http::peticion('POST', "https://api.cloudinary.com/v1_1/{$this->nube}/image/$accion", [], $cuerpo, null, 60);
        $json = json_decode($resp, true) ?: [];
        if ($codigo !== 200) {
            error_log("Eventia Cloudinary $accion $codigo: " . substr($resp, 0, 300));
            throw new RuntimeException('Cloudinary rechazó la operación');
        }
        return $json;
    }

    public function guardar(string $rutaTemporal, string $clave, string $mime): void
    {
        $this->peticionFirmada('upload', ['public_id' => self::publicId($clave), 'overwrite' => 'false'],
            new CURLFile($rutaTemporal, $mime, 'imagen'));
    }

    /** URL de entrega con transformación (CDN de Cloudinary) */
    public function url(string $clave, string $transformacion = 'f_auto,q_auto'): string
    {
        return "https://res.cloudinary.com/{$this->nube}/image/upload/" . ($transformacion ? "$transformacion/" : '') . self::publicId($clave);
    }

    /** Las imágenes de Cloudinary son públicas (con nombre aleatorio de 128 bits), no vencen */
    public function urlTemporal(string $clave, int $segundos = 900): string
    {
        return $this->url($clave);
    }

    public function eliminar(string $clave): void
    {
        $this->peticionFirmada('destroy', ['public_id' => self::publicId($clave), 'invalidate' => 'true']);
    }
}

/**
 * Valida un archivo subido ($_FILES[campo]) y devuelve [rutaTmp, mime, extensión].
 * Revisa errores, tamaño máximo y el tipo real del contenido.
 */
function validarArchivoSubido(string $campo, array $tiposPermitidos): array
{
    $f = $_FILES[$campo] ?? null;
    if (!$f || !is_array($f) || ($f['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
        error('Selecciona un archivo', 422);
    }
    if ($f['error'] === UPLOAD_ERR_INI_SIZE || $f['error'] === UPLOAD_ERR_FORM_SIZE || $f['size'] > ARCHIVO_MAX_MB * 1024 * 1024) {
        error('El archivo supera ' . ARCHIVO_MAX_MB . ' MB', 413);
    }
    if ($f['error'] !== UPLOAD_ERR_OK) {
        error('No se pudo recibir el archivo', 400);
    }
    $mime = detectarMime($f['tmp_name']);
    if (!in_array($mime, $tiposPermitidos, true) || !isset(ARCHIVO_TIPOS[$mime])) {
        error('Tipo de archivo no permitido', 415);
    }
    return [$f['tmp_name'], $mime, ARCHIVO_TIPOS[$mime]];
}

/** Detecta el tipo real por la "firma" de los primeros bytes (no confía en la extensión) */
function detectarMime(string $ruta): string
{
    $h = @fopen($ruta, 'rb');
    if (!$h) {
        return '';
    }
    $b = (string) fread($h, 12);
    fclose($h);
    return match (true) {
        str_starts_with($b, "\xFF\xD8\xFF")                              => 'image/jpeg',
        str_starts_with($b, "\x89PNG\r\n\x1A\n")                        => 'image/png',
        str_starts_with($b, 'RIFF') && substr($b, 8, 4) === 'WEBP'       => 'image/webp',
        str_starts_with($b, '%PDF-')                                     => 'application/pdf',
        default                                                          => '',
    };
}
