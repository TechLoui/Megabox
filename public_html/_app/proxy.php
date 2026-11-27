<?php
declare(strict_types=1);

function proxy_api(string $path): never {
    global $config;
    $method = $_SERVER['REQUEST_METHOD'];
    if (!in_array($method, ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'], true)) json_response(['error' => 'Método não permitido.'], 405);
    if ($method === 'OPTIONS') { http_response_code(204); exit; }
    $body = in_array($method, ['GET', 'HEAD'], true) ? null : file_get_contents('php://input');
    if (strlen($body ?? '') > 32 * 1024 * 1024) json_response(['error' => 'O envio excede o limite de 32 MB.'], 413);
    $readSignedUrl = $method === 'POST' && $path === '/api/uploads/signed-url' && (json_decode($body ?? '',true)['action'] ?? '') === 'read';
    if ($config['read_only'] && !in_array($method,['GET','HEAD'],true) && !$readSignedUrl) json_response(['error'=>'Alterações estão desativadas nesta prévia de consulta dos dados atuais.'],423);
    $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    $usesSession = false;
    $sessionEndpoint = preg_match('~^/api/(?:admin|seller|uploads)(?:/|$)|^/api/analytics/(?:report|heatmap|items|leads|insights|revision)$~', $path);
    if ($auth === '' && $sessionEndpoint && isset($_COOKIE['megabox_admin'])) {
        $token = session_token();
        if ($token) { $auth = 'Bearer ' . $token; $usesSession = true; }
    }
    if ($usesSession) {
        $adminListsSellers = $_SESSION['auth']['role'] === 'admin' && $path === '/api/seller/users' && $method === 'GET';
        if (preg_match('~^/api/(admin|seller)(?:/|$)~', $path, $match) && $match[1] !== $_SESSION['auth']['role'] && !$adminListsSellers) json_response(['error' => 'Acesso não autorizado.'], 403);
        if (!in_array($method, ['GET', 'HEAD'], true)) check_csrf();
    }
    $headers = ['Accept: application/json'];
    if ($auth !== '') $headers[] = 'Authorization: ' . $auth;
    if (isset($_SERVER['CONTENT_TYPE'])) $headers[] = 'Content-Type: ' . $_SERVER['CONTENT_TYPE'];
    $query = $_SERVER['QUERY_STRING'] ?? '';
    // Native staff routes carry a scope locally; the original API stores these
    // collections at /api/<collection>. Its Firebase claims still enforce access.
    $upstreamPath = $usesSession && !($path === '/api/admin/clients' && $method === 'POST')
        ? preg_replace('~^/api/(?:admin|seller)/(clients|partners|shipments|catalog|documents|shipment-statuses|invites|uploads)(?=/|$)~', '/api/$1', $path)
        : $path;
    if ($config['api_mode'] === 'native') {
        require_once __DIR__ . '/native.php';
        $payload = $body !== null ? json_decode($body, true) : [];
        $result = native_dispatch($upstreamPath,$method,$_GET,is_array($payload)?$payload:[],$auth);
        json_response($result['data'],$result['status']);
    }
    $encodedPath = implode('/', array_map('rawurlencode', explode('/', $upstreamPath)));
    $url = rtrim($config['api_base_url'], '/') . $encodedPath . ($query !== '' ? '?' . $query : '');
    // Release the session lock so parallel dashboard requests and uploads can proceed.
    if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
    $result = remote_request($url, $method, $body, $headers);
    http_response_code($result['status']);
    header('Content-Type: ' . $result['content_type']);
    header('Cache-Control: no-store');
    if ($method !== 'HEAD') echo $result['body'];
    exit;
}
