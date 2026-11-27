<?php
declare(strict_types=1);

require __DIR__ . '/_app/bootstrap.php';
require_once __DIR__ . '/_app/site-analytics.php';
$path = rawurldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
if (str_contains($path, "\0") || str_contains($path, '\\') || preg_match('~(?:^|/)\.{1,2}(?:/|$)~', $path)) { http_response_code(400); exit; }
$path = '/' . trim(preg_replace('~/+~', '/', $path), '/');
// Existing export files may remain after an upload overlay. Resolve their
// index.html URLs before applying private-route authentication and aliases.
if ($path === '/index.php' || $path === '/index.html') $path = '/';
elseif (!str_starts_with($path, '/api/') && !str_starts_with($path, '/_system/') && str_ends_with($path, '/index.html')) $path = substr($path, 0, -11) ?: '/';
if (preg_match('~(?:^|/)\.|^/_app(?:/|$)~i', $path)) { http_response_code(404); exit; }
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
if (str_starts_with($path, '/api/')) { require __DIR__ . '/_app/proxy.php'; proxy_api($path); }
if (str_starts_with($path, '/_system/')) { require __DIR__ . '/_app/auth.php'; system_endpoint($path); }
if ($config['read_only'] && preg_match('~^/cadastro(?:/|$)~',$path)) {
    http_response_code(423); header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Prévia de consulta</title><p>Cadastros estão desativados nesta prévia de consulta dos dados atuais.</p></html>'; exit;
}

// php -S uses this file as its router; Apache serves these assets directly.
if(str_starts_with($path,'/imagens_megabox/')){require_once __DIR__.'/_app/image-variants.php';serve_lossless_image($path);}
$asset = __DIR__ . $path;
$ext = strtolower(pathinfo($asset, PATHINFO_EXTENSION));
if (is_file($asset) && in_array($ext, ['js','css','txt','json','xml','png','jpg','jpeg','gif','webp','avif','svg','ico','woff','woff2','ttf','mp4','glb','map'], true)) {
    if (PHP_SAPI === 'cli-server') return false;
    http_response_code(404); exit;
}
$aliases = ['/sobre' => '/quem-somos', '/contato' => '/#contato'];
if (isset($aliases[$path])) { header('Location: ' . $aliases[$path], true, 301); exit; }

if ($path === '/login' || preg_match('~^/login/(administrador|vendedor|cliente)$~', $path)) {
    start_app_session();
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex, nofollow');
    $token = session_token();
    $areas = ['admin'=>'administrador','seller'=>'vendedor'];
    $currentRole = $_SESSION['auth']['role'] ?? '';
    if ($token && isset($areas[$currentRole])) { header('Location: /painel/'.$areas[$currentRole].'/'); exit; }
    render_with_tracking(__DIR__ . '/_app/views/login.php', ['role'=>'auto', 'csrf'=>$_SESSION['csrf'], 'recovery'=>false]);
}
if (preg_match('~^/painel/(administrador|vendedor)(?:/(heatmap))?$~', $path, $matches)) {
    $role = $matches[1] === 'administrador' ? 'admin' : 'seller';
    start_app_session();
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex, nofollow');
    $token = session_token();
    if (!$token || ($_SESSION['auth']['role'] ?? '') !== $role) { header('Location: /login/' . $matches[1] . '/'); exit; }
    render_with_tracking(__DIR__ . '/_app/views/dashboard.php', ['role' => $role, 'user' => $_SESSION['auth']['user'], 'csrf' => $_SESSION['csrf'], 'initialTab' => isset($matches[2]) ? 'heatmap' : 'overview']);
}
if ($path === '/login/recuperar') {
    start_app_session();
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex, nofollow');
    render_with_tracking(__DIR__ . '/_app/views/login.php', ['role' => 'admin', 'csrf' => $_SESSION['csrf'], 'recovery' => true]);
}

$routes = json_decode(file_get_contents(__DIR__ . '/_app/routes.json'), true);
$route = $routes[$path] ?? null;
if ($route === null) { http_response_code(404); $route = $routes['/404.html'] ?? $routes['/404'] ?? null; }
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
if ($route) {
    $snapshot=__DIR__ . '/_app/pages/' . $route;
    $compat=__DIR__ . '/assets/php-compat.js';
    $html = file_get_contents($snapshot);
    // These bundles contain repaired private-portal flows. The original names
    // were cached as immutable, so their current content needs a fresh URL.
    foreach (['7233ab4cb7798741.railwayfix1.js','94d2a6712199a13d.js','87549cb0fae3c0db.js'] as $bundle) {
        $bundlePath=__DIR__.'/_next/static/chunks/'.$bundle;
        if(!is_file($bundlePath))continue;
        $bundleVersion=substr(hash_file('sha256',$bundlePath),0,12);
        $html=str_replace('/_next/static/chunks/'.$bundle.'"','/_next/static/chunks/'.$bundle.'?v='.$bundleVersion.'"',$html);
    }
    $version=substr(hash_file('sha256',$compat),0,12);
    $clientSupport='';
    if(preg_match('~^/(?:login/cliente|painel/cliente|cadastro/cliente)(?:/|$)~',$path)){
        $support=__DIR__.'/assets/client-portal-support.js';
        if(is_file($support))$clientSupport='<script src="/assets/client-portal-support.js?v='.substr(hash_file('sha256',$support),0,12).'"></script>';
    }
    $html=preg_replace('~<head([^>]*)>~i', '<head$1>'.intro_preload_markup($path).site_analytics_markup($path,http_response_code()!==404).'<script src="/assets/php-compat.js?v='.$version.'"></script>'.$clientSupport, $html, 1);
    if(preg_match('~^/painel/cliente(?:/|$)~',$path)){
        $clientStyle=__DIR__.'/assets/client-polish.css';
        if(is_file($clientStyle)){
            $clientStyleVersion=substr(hash_file('sha256',$clientStyle),0,12);
            $html=preg_replace('~<html([^>]*)>~i','<html$1 data-megabox-panel="client">',$html,1);
            $clientAssets='<link rel="stylesheet" href="/assets/client-polish.css?v='.$clientStyleVersion.'">';
            $clientMobileStyle=__DIR__.'/assets/client-mobile.css';
            $clientMobileScript=__DIR__.'/assets/client-mobile-nav.js';
            if(is_file($clientMobileStyle) && is_file($clientMobileScript)){
                $clientAssets.='<link rel="stylesheet" href="/assets/client-mobile.css?v='.substr(hash_file('sha256',$clientMobileStyle),0,12).'">';
                $clientAssets.='<script src="/assets/client-mobile-nav.js?v='.substr(hash_file('sha256',$clientMobileScript),0,12).'" defer></script>';
            }
            $html=str_replace('</head>',$clientAssets.'</head>',$html);
        }
    }
    if(preg_match('~^/(?:login|painel|cadastro)(?:/|$)~',$path))header('Cache-Control: no-store');
    else {
        require_once __DIR__.'/_app/http-cache.php';
        if(public_html_not_modified($html,max(filemtime($snapshot),filemtime($compat),filemtime(__FILE__),filemtime(__DIR__.'/_app/bootstrap.php'),filemtime(__DIR__.'/_app/site-analytics.php'),filemtime(__DIR__.'/assets/site-analytics.js'),filemtime(__DIR__.'/assets/analytics-pages.json')))){http_response_code(304);exit;}
    }
    if(($_SERVER['REQUEST_METHOD']??'GET')!=='HEAD')echo $html;
}
else echo 'Página não encontrada.';
