<?php
declare(strict_types=1);

$config = require __DIR__ . '/config.php';
date_default_timezone_set('America/Sao_Paulo');
ini_set('display_errors', '0');
ini_set('log_errors', '1');

function h(mixed $value): string { return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function intro_preload_markup(string $path): string {
    if(($_GET['heatmap']??null)==='1')return '';
    $path='/'.trim($path,'/');
    if(!in_array($path,['/','/catalogo','/produtos-e-servicos','/cadastro/cliente','/login','/login/cliente','/login/administrador','/login/vendedor','/login/recuperar'],true))return '';
    return '<link rel="preload" as="image" type="image/gif" href="/intro/intro-mobile.gif" media="(max-width: 1024px)"><link rel="preload" as="image" type="image/gif" href="/intro/intro-desktop.gif" media="not all and (max-width: 1024px)">';
}
function json_response(array $value, int $status = 200): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    if ($status === 204 || ($_SERVER['REQUEST_METHOD'] ?? '') === 'HEAD') exit;
    echo json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function is_https(): bool {
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ||
        ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
}
function start_app_session(): void {
    global $config;
    if (session_status() === PHP_SESSION_ACTIVE) return;
    if (!is_dir($config['storage_path'])) mkdir($config['storage_path'], 0700, true);
    $sessions = $config['storage_path'] . '/sessions';
    if (!is_dir($sessions)) mkdir($sessions, 0700, true);
    session_save_path($sessions);
    session_name('megabox_admin');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
    ini_set('session.use_strict_mode', '1');
    ini_set('session.gc_maxlifetime', (string)$config['session_lifetime']);
    session_start();
    if (isset($_SESSION['last_activity']) && time() - $_SESSION['last_activity'] > $config['session_lifetime']) {
        $_SESSION = [];
        session_regenerate_id(true);
    }
    $_SESSION['last_activity'] = time();
    $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
}
function input_data(): array {
    if (str_contains($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) {
        $data = json_decode(file_get_contents('php://input'), true);
        return is_array($data) ? $data : [];
    }
    return $_POST;
}
function check_csrf(?string $submitted = null): void {
    start_app_session();
    $token = $submitted ?? ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    if (!hash_equals($_SESSION['csrf'], $token)) json_response(['error' => 'Sua sessão expirou. Atualize a página e tente novamente.'], 419);
}
function remote_request(string $url, string $method = 'GET', ?string $body = null, array $headers = []): array {
    global $config;
    if (!extension_loaded('curl')) return ['status' => 503, 'body' => '{"error":"Ative a extensão cURL do PHP na hospedagem."}', 'content_type' => 'application/json'];
    $curl = curl_init($url);
    curl_setopt_array($curl, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => (int)$config['request_timeout'],
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_ENCODING => '',
        CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
    ]);
    // Use the Windows certificate store for a portable development runtime.
    if (PHP_OS_FAMILY === 'Windows' && defined('CURLSSLOPT_NATIVE_CA')) curl_setopt($curl, CURLOPT_SSL_OPTIONS, CURLSSLOPT_NATIVE_CA);
    if ($body !== null) curl_setopt($curl, CURLOPT_POSTFIELDS, $body);
    $result = curl_exec($curl);
    $status = (int)curl_getinfo($curl, CURLINFO_HTTP_CODE);
    $contentType = curl_getinfo($curl, CURLINFO_CONTENT_TYPE) ?: 'application/json; charset=utf-8';
    $failed = $result === false;
    curl_close($curl);
    if ($failed) return ['status' => 502, 'body' => '{"error":"Não foi possível conectar ao serviço de dados. Tente novamente em instantes."}', 'content_type' => 'application/json; charset=utf-8'];
    return ['status' => $status ?: 502, 'body' => $result, 'content_type' => $contentType];
}
function firebase_request(string $action, array $payload): array {
    global $config;
    $response = remote_request(rtrim($config['firebase_auth_base_url'], '/') . '/accounts:' . $action . '?key=' . rawurlencode($config['firebase_api_key']), 'POST', json_encode($payload), ['Content-Type: application/json']);
    $response['data'] = json_decode($response['body'], true) ?: [];
    return $response;
}
function session_token(): ?string {
    global $config;
    start_app_session();
    if (empty($_SESSION['auth'])) return null;
    if ($_SESSION['auth']['expires_at'] > time() + 90) return $_SESSION['auth']['id_token'];
    $response = remote_request(rtrim($config['firebase_token_base_url'], '/') . '/token?key=' . rawurlencode($config['firebase_api_key']), 'POST', http_build_query(['grant_type' => 'refresh_token', 'refresh_token' => $_SESSION['auth']['refresh_token']]), ['Content-Type: application/x-www-form-urlencoded']);
    $data = json_decode($response['body'], true);
    if ($response['status'] !== 200 || empty($data['id_token'])) { unset($_SESSION['auth']); return null; }
    $_SESSION['auth']['id_token'] = $data['id_token'];
    $_SESSION['auth']['refresh_token'] = $data['refresh_token'] ?? $_SESSION['auth']['refresh_token'];
    $_SESSION['auth']['expires_at'] = time() + (int)($data['expires_in'] ?? 3600);
    return $data['id_token'];
}
function render_with_tracking(string $file, array $variables = []): never {
    global $config;
    extract($variables, EXTR_SKIP);
    ob_start();
    require $file;
    $html = ob_get_clean();
    $tracking = file_get_contents(__DIR__ . '/views/tracking.php');
    $trackingBody = file_get_contents(__DIR__ . '/views/tracking-body.php');
    $requestPath=rawurldecode(parse_url($_SERVER['REQUEST_URI']??'/',PHP_URL_PATH)?:'/');
    // The exported client login had this pixel; keep it on its existing URL.
    // Other login routes retain their previous tracking behavior.
    if (basename($file) === 'login.php' && !preg_match('~^/login/cliente(?:/index\.html)?/?$~',$requestPath)) {
        $tracking = preg_replace('~<script id="meta-pixel">.*?</script>~s', '', $tracking);
        $trackingBody = preg_replace('~<noscript><img.*?</noscript>~s', '', $trackingBody);
    }
    $html = str_replace('</head>', intro_preload_markup($requestPath) . $tracking . '</head>', $html);
    echo preg_replace('~<body([^>]*)>~', '<body$1>' . $trackingBody, $html, 1);
    exit;
}
