<?php
declare(strict_types=1);

// These Firebase identifiers are the public browser configuration of the original site.
// Private credentials and hosting overrides belong in config.local.php or environment variables.
$config = [
    'api_mode' => getenv('MEGABOX_API_MODE') ?: 'proxy',
    'read_only' => in_array(strtolower(getenv('MEGABOX_READ_ONLY') ?: ''), ['1','true','yes'], true),
    'api_base_url' => getenv('MEGABOX_API_BASE_URL') ?: 'https://megabox-production.up.railway.app',
    'firebase_api_key' => getenv('MEGABOX_FIREBASE_API_KEY') ?: 'AIzaSyDEstiBrGFbUhDMZyjcz53zO-ca8fX-nIs',
    'firebase_auth_base_url' => getenv('FIREBASE_AUTH_BASE_URL') ?: 'https://identitytoolkit.googleapis.com/v1',
    'firebase_token_base_url' => getenv('FIREBASE_TOKEN_BASE_URL') ?: 'https://securetoken.googleapis.com/v1',
    'request_timeout' => 40,
    'session_lifetime' => 28800,
    'storage_path' => getenv('MEGABOX_STORAGE_PATH') ?: __DIR__ . '/storage',
    'firebase_project_id' => getenv('FIREBASE_PROJECT_ID') ?: 'megabox-2f011',
    'firebase_client_email' => getenv('FIREBASE_CLIENT_EMAIL') ?: '',
    'firebase_private_key' => str_replace('\\n', "\n", getenv('FIREBASE_PRIVATE_KEY') ?: ''),
    'firebase_storage_bucket' => getenv('FIREBASE_STORAGE_BUCKET') ?: 'megabox-2f011.firebasestorage.app',
    'invite_base_urls' => array_values(array_filter(array_map('trim', explode(',', getenv('INVITE_BASE_URLS') ?: 'https://www.grupomegabox.com.br')))),
];
$local = __DIR__ . '/config.local.php';
if (is_file($local)) {
    $overrides = require $local;
    if (is_array($overrides)) $config = array_replace($config, $overrides);
}
return $config;
