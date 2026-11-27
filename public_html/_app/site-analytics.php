<?php
declare(strict_types=1);

function site_analytics_catalogue(): array {
    static $catalogue = null;
    if ($catalogue === null) {
        $file = dirname(__DIR__) . '/assets/analytics-pages.json';
        $decoded = is_file($file) ? json_decode((string)file_get_contents($file),true) : [];
        $catalogue = is_array($decoded) ? $decoded : [];
    }
    return $catalogue;
}

function site_analytics_markup(string $path, bool $enabled = true): string {
    global $config;
    $file = dirname(__DIR__) . '/assets/site-analytics.js';
    if (!is_file($file)) return '';
    $paths = array_column(site_analytics_catalogue()['pages'] ?? [],'path');
    $enabled = $enabled && !($config['read_only'] ?? false) && ($_GET['heatmap'] ?? '') !== '1' && in_array($path,$paths,true);
    $settings = ['enabled'=>$enabled,'publicPaths'=>$paths];
    if ($enabled) {
        $base = rtrim((string)($config['api_base_url'] ?? ''),'/');
        $url = parse_url($base);
        if (is_array($url) && !isset($url['user']) && !isset($url['pass']) && !isset($url['query']) && !isset($url['fragment']) &&
            (($url['scheme'] ?? '') === 'https' || (($url['scheme'] ?? '') === 'http' && in_array($url['host'] ?? '',['127.0.0.1','localhost','::1'],true)))) {
            $settings['locationEndpoint'] = $base.'/api/analytics/location';
        }
    }
    return '<script>window.MEGABOX_ANALYTICS='.json_encode($settings,JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT|JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE).';</script><script src="/assets/site-analytics.js?v='.substr(hash_file('sha256',$file),0,12).'"></script>';
}
