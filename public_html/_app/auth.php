<?php
declare(strict_types=1);

function throttle_login(bool $failure = false, bool $clear = false): void {
    global $config;
    $path = $config['storage_path'] . '/login-' . hash('sha256', $_SERVER['REMOTE_ADDR'] ?? 'unknown') . '.json';
    $handle = fopen($path, 'c+');
    if (!$handle) json_response(['error' => 'Não foi possível iniciar a autenticação.'], 503);
    flock($handle, LOCK_EX);
    $data = json_decode(stream_get_contents($handle), true) ?: ['count' => 0, 'since' => time()];
    if (time() - $data['since'] > 900 || $clear) $data = ['count' => 0, 'since' => time()];
    if ($failure) $data['count']++;
    rewind($handle); ftruncate($handle, 0); fwrite($handle, json_encode($data)); flock($handle, LOCK_UN); fclose($handle);
    if ($data['count'] >= 12 && !$clear) json_response(['error' => 'Muitas tentativas. Aguarde 15 minutos para tentar novamente.'], 429);
}
function system_endpoint(string $path): never {
    global $config;
    start_app_session();
    $method = $_SERVER['REQUEST_METHOD'];
    if ($path === '/_system/session' && $method === 'GET') {
        $token = session_token();
        json_response(['authenticated' => $token !== null, 'user' => $token ? $_SESSION['auth']['user'] : null, 'role' => $token ? $_SESSION['auth']['role'] : null, 'csrf' => $_SESSION['csrf'], 'readOnly' => $config['read_only']]);
    }
    if ($method !== 'POST') json_response(['error' => 'Método não permitido.'], 405);
    $input = input_data();
    check_csrf($input['csrf'] ?? null);
    if ($path === '/_system/logout') {
        $_SESSION = [];
        session_regenerate_id(true);
        json_response(['ok' => true]);
    }
    if ($path === '/_system/recover') {
        if ($config['read_only']) json_response(['error' => 'O envio de e-mails está desativado nesta prévia de consulta.'], 423);
        throttle_login();
        $email = trim((string)($input['email'] ?? ''));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) json_response(['error' => 'Informe um e-mail válido.'], 422);
        $result = firebase_request('sendOobCode', ['requestType' => 'PASSWORD_RESET', 'email' => $email]);
        throttle_login(true);
        // Return the same result for unknown addresses, preserving account privacy.
        $code = $result['data']['error']['message'] ?? '';
        if ($result['status'] !== 200 && !in_array($code, ['EMAIL_NOT_FOUND', 'INVALID_EMAIL'], true)) json_response(['error' => 'Não foi possível solicitar a recuperação agora. Tente novamente em instantes.'], 503);
        json_response(['ok' => true, 'message' => 'Se o e-mail estiver cadastrado, você receberá as instruções para redefinir a senha.']);
    }
    if ($path !== '/_system/login') json_response(['error' => 'Recurso não encontrado.'], 404);
    throttle_login();
    // The form may keep an old role hint; it never selects the permission.
    $requestedRole = $input['role'] ?? 'auto';
    $email = trim((string)($input['email'] ?? ''));
    $password = (string)($input['password'] ?? '');
    if (!in_array($requestedRole, ['auto', 'admin', 'seller', 'client'], true) || !filter_var($email, FILTER_VALIDATE_EMAIL) || $password === '') json_response(['error' => 'Informe seu e-mail e senha.'], 422);
    $result = firebase_request('signInWithPassword', ['email' => $email, 'password' => $password, 'returnSecureToken' => true]);
    if ($result['status'] !== 200 || empty($result['data']['idToken'])) {
        throttle_login(true);
        $unavailable = $result['status'] >= 500;
        json_response(['error' => $unavailable ? 'Autenticação indisponível. Tente novamente em instantes.' : 'E-mail ou senha inválidos, ou acesso indisponível.'], $unavailable ? 503 : 401);
    }
    $data = $result['data'];
    require_once __DIR__ . '/native.php';
    // This existing endpoint verifies the token for every authenticated role.
    // Reading the signed identity avoids choosing a role from an email address.
    $profile = staff_backend_request('/api/admin/me','GET',[],$data['idToken']);
    $profileData = json_decode($profile['body'], true) ?: [];
    $profileUser = $profileData['user'] ?? $profileData['admin'] ?? $profileData['seller'] ?? $profileData;
    $role = $profileUser['role'] ?? 'unknown';
    if ($role === 'partner') $role = 'client';
    if ($profile['status'] === 200 && $role === 'unknown' && !$config['read_only']) {
        // Preserve recovery of a pre-existing staff profile. Never auto-create
        // a first administrator/seller or choose one when both records exist.
        $sellerProfile = staff_backend_request('/api/seller/me','GET',[],$data['idToken']);
        $sellerData = json_decode($sellerProfile['body'], true) ?: [];
        $recoverable = [];
        if (($profileData['bootstrapState'] ?? '') === 'recoverable-admin') $recoverable[] = 'admin';
        if ($sellerProfile['status'] === 200 && ($sellerData['bootstrapState'] ?? '') === 'recoverable-seller') $recoverable[] = 'seller';
        if ($sellerProfile['status'] >= 500) json_response(['error' => 'O serviço de dados está indisponível. Tente novamente em instantes.'], 503);
        $bootstrap = count($recoverable) === 1 ? staff_backend_request('/api/'.$recoverable[0].'/bootstrap','POST',[],$data['idToken']) : ['status'=>403];
        if ($bootstrap['status'] === 200) {
            $fresh = remote_request(rtrim($config['firebase_token_base_url'],'/').'/token?key='.rawurlencode($config['firebase_api_key']),'POST',http_build_query(['grant_type'=>'refresh_token','refresh_token'=>$data['refreshToken']]),['Content-Type: application/x-www-form-urlencoded']);
            $freshData=json_decode($fresh['body'],true);
            if($fresh['status']!==200||empty($freshData['id_token']))json_response(['error'=>'Não foi possível atualizar sua autenticação. Tente novamente.'],503);
            $data['idToken']=$freshData['id_token'];$data['refreshToken']=$freshData['refresh_token']??$data['refreshToken'];$data['expiresIn']=$freshData['expires_in']??3600;
            $profile = staff_backend_request('/api/admin/me','GET',[],$data['idToken']);
        }
    }
    if ($profile['status'] !== 200) {
        throttle_login(true);
        json_response(['error' => $profile['status'] >= 500 ? 'O serviço de dados está indisponível. Tente novamente em instantes.' : 'Seu usuário não possui permissão para acessar este painel.'], $profile['status'] >= 500 ? 503 : 403);
    }
    $profileData = json_decode($profile['body'], true) ?: [];
    $user = $profileData['user'] ?? $profileData['admin'] ?? $profileData['seller'] ?? $profileData;
    $role = ($user['role'] ?? '') === 'partner' ? 'client' : ($user['role'] ?? 'unknown');
    if (!in_array($role, ['admin','seller','client'], true) || ($user['uid'] ?? '') !== ($data['localId'] ?? null)) {
        throttle_login(true);
        json_response(['error'=>'Seu acesso ainda precisa ser regularizado. Entre em contato com a equipe Megabox.'],403);
    }
    $user = array_intersect_key(is_array($user) ? $user : [], array_flip(['uid', 'email', 'displayName', 'role', 'name']));
    $user['email'] ??= $data['email'] ?? $email;
    $user['uid'] ??= $data['localId'] ?? '';
    $user['role'] = $role;
    session_regenerate_id(true);
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    if ($role === 'client') {
        // The existing client portal signs in with its browser Firebase SDK.
        // Its own logout must not leave a PHP session causing a redirect loop.
        unset($_SESSION['auth']);
    } else {
        $_SESSION['auth'] = ['role' => $role, 'user' => $user, 'id_token' => $data['idToken'], 'refresh_token' => $data['refreshToken'], 'expires_at' => time() + (int)($data['expiresIn'] ?? 3600)];
    }
    throttle_login(false, true);
    $areas = ['admin'=>'administrador','seller'=>'vendedor','client'=>'cliente'];
    json_response(['ok' => true, 'role' => $role, 'uid' => $user['uid'], 'csrf' => $_SESSION['csrf'], 'redirect' => '/painel/' . $areas[$role] . '/']);
}
