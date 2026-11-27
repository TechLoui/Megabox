<?php
declare(strict_types=1);

function parity_normalize(mixed $value, bool $recordList = false, int $depth = 0): mixed {
    if (is_array($value)) {
        foreach ($value as $key => $item) $value[$key] = parity_normalize($item, $depth === 0 && in_array($key, ['items','users','sellers','leads'], true), $depth + 1);
        if (($recordList || $depth === 0) && array_is_list($value) && $value && is_array($value[0]) && (isset($value[0]['id']) || isset($value[0]['uid']))) usort($value, static fn($a,$b) => strcmp((string)($a['id'] ?? $a['uid'] ?? ''), (string)($b['id'] ?? $b['uid'] ?? '')));
        elseif (!array_is_list($value)) ksort($value);
        return $value;
    }
    if (!is_string($value) || !preg_match('~^https://(?:storage\.googleapis\.com|firebasestorage\.googleapis\.com)/~', $value)) return $value;
    $url = parse_url($value);
    if (!is_array($url) || empty($url['query'])) return $value;
    $pieces = explode('&', $url['query']);
    $names = array_map(static fn($part) => strtolower(rawurldecode(explode('=', $part, 2)[0])), $pieces);
    if (!in_array('x-goog-signature', $names, true) && !(in_array('signature', $names, true) && in_array('googleaccessid', $names, true))) return $value;
    $volatile = ['x-goog-algorithm','x-goog-credential','x-goog-date','x-goog-expires','x-goog-signedheaders','x-goog-signature','googleaccessid','expires','signature'];
    $preserved = [];
    foreach ($pieces as $index => $piece) if (!in_array($names[$index], $volatile, true)) $preserved[] = $piece;
    return ($url['scheme'] ?? 'https').'://'.$url['host'].(isset($url['port']) ? ':'.$url['port'] : '').($url['path'] ?? '').($preserved ? '?'.implode('&', $preserved) : '').(isset($url['fragment']) ? '#'.$url['fragment'] : '');
}
function parity_items(mixed $value): array {
    if (!is_array($value)) return [];
    foreach (['items','users','sellers','leads'] as $key) if (is_array($value[$key] ?? null)) return $value[$key];
    return array_is_list($value) ? $value : [];
}
/** The callback performs GET only. Opaque page tokens never leave memory. */
function parity_fetch_resource(callable $get, string $path, bool $allUserPages = false): array {
    $response = $get($path);
    $data = json_decode($response['body'], true);
    if (!$allUserPages || $response['status'] !== 200 || !is_array($data)) return ['status'=>$response['status'],'data'=>$data,'pages'=>1,'complete'=>!$allUserPages || $response['status'] === 200];
    $users = [];
    $seenTokens = [];
    $pages = 0;
    for (;;) {
        if ($response['status'] !== 200 || !is_array($data) || !is_array($data['users'] ?? null)) return ['status'=>$response['status'],'data'=>['users'=>array_values($users)],'pages'=>$pages + 1,'complete'=>false];
        $pages++;
        foreach ($data['users'] as $user) {
            if (!is_array($user) || !is_string($user['uid'] ?? null) || $user['uid'] === '') return ['status'=>200,'data'=>['users'=>array_values($users)],'pages'=>$pages,'complete'=>false];
            $users[$user['uid']] = $user;
        }
        $token = $data['nextPageToken'] ?? $data['pageToken'] ?? '';
        if ($token === '' || $token === null) return ['status'=>200,'data'=>['users'=>array_values($users),'nextPageToken'=>null],'pages'=>$pages,'complete'=>true];
        if (!is_string($token) || isset($seenTokens[$token]) || $pages >= 1000) return ['status'=>200,'data'=>['users'=>array_values($users)],'pages'=>$pages,'complete'=>false];
        $seenTokens[$token] = true;
        $query = [];
        parse_str(parse_url($path, PHP_URL_QUERY) ?? '', $query);
        $query['pageToken'] = $token;
        $next = (parse_url($path, PHP_URL_PATH) ?: '/api/admin/users').'?'.http_build_query($query, '', '&', PHP_QUERY_RFC3986);
        $response = $get($next);
        $data = json_decode($response['body'], true);
    }
}
function parity_file_path(mixed $value): ?string {
    if (is_string($value) && trim($value) !== '') return trim($value);
    if (!is_array($value)) return null;
    foreach (['path','storagePath','url','downloadUrl'] as $field) if (is_string($value[$field] ?? null) && trim($value[$field]) !== '') return trim($value[$field]);
    return null;
}
function parity_attachment_candidates(array $items, string $resource): array {
    $files = [];
    $add = static function(mixed $value, string $kind) use (&$files): void { if (($path = parity_file_path($value)) !== null) $files[$kind.'|'.$path] = ['path'=>$path,'kind'=>$kind]; };
    foreach ($items as $item) {
        if (!is_array($item)) continue;
        if ($resource === 'documentos') { $add($item, 'documento_cadastrado'); continue; }
        if (!str_starts_with($resource, 'envios')) continue;
        foreach (is_array($item['documents'] ?? null) ? $item['documents'] : [] as $document) $add($document, 'documento_envio');
        foreach (is_array($item['photos'] ?? null) ? $item['photos'] : [] as $photo) $add($photo, 'foto_envio');
        foreach (is_array($item['issuePhotos'] ?? null) ? $item['issuePhotos'] : [] as $photo) $add($photo, 'foto_ocorrencia');
        foreach (is_array($item['issueReports'] ?? null) ? $item['issueReports'] : [] as $issue) if (is_array($issue)) foreach (is_array($issue['photos'] ?? null) ? $issue['photos'] : [] as $photo) $add($photo, 'foto_ocorrencia');
    }
    return array_values($files);
}
function parity_pick_attachments(array $candidates, int $limit = 3): array {
    $selected = [];
    $types = [];
    foreach ($candidates as $candidate) {
        $group = str_starts_with($candidate['kind'],'documento_') ? 'documento' : $candidate['kind'];
        if (!isset($types[$group])) { $types[$group] = true; $selected[$candidate['path']] = $candidate; if (count($selected) >= $limit) break; }
    }
    if (count($selected) < $limit) foreach ($candidates as $candidate) { $selected[$candidate['path']] = $candidate; if (count($selected) >= $limit) break; }
    return array_values($selected);
}
/** Never retain a file body. Abort after the first received chunk if Range is ignored. */
function parity_probe_file(string $url): array {
    if (!extension_loaded('curl')) return ['status'=>0,'bytesObserved'=>0];
    $curl = curl_init($url);
    $bytes = 0;
    curl_setopt_array($curl, [CURLOPT_HTTPGET=>true,CURLOPT_RETURNTRANSFER=>false,CURLOPT_CONNECTTIMEOUT=>10,CURLOPT_TIMEOUT=>20,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_HTTPHEADER=>['Range: bytes=0-0'],CURLOPT_PROTOCOLS=>CURLPROTO_HTTP|CURLPROTO_HTTPS,CURLOPT_WRITEFUNCTION=>static function($handle,string $chunk) use (&$bytes): int { $bytes += strlen($chunk); return 0; }]);
    if (PHP_OS_FAMILY === 'Windows' && defined('CURLSSLOPT_NATIVE_CA')) curl_setopt($curl,CURLOPT_SSL_OPTIONS,CURLSSLOPT_NATIVE_CA);
    curl_exec($curl);
    $status = (int)curl_getinfo($curl,CURLINFO_HTTP_CODE);
    curl_close($curl);
    return ['status'=>$status,'bytesObserved'=>$bytes];
}
