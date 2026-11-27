<?php
declare(strict_types=1);

function catalog_lower(string $value): string {
    if (function_exists('mb_strtolower')) return mb_strtolower($value, 'UTF-8');
    return strtolower(strtr($value, ['Á'=>'á','À'=>'à','Â'=>'â','Ã'=>'ã','Ä'=>'ä','É'=>'é','È'=>'è','Ê'=>'ê','Ë'=>'ë','Í'=>'í','Ì'=>'ì','Î'=>'î','Ï'=>'ï','Ó'=>'ó','Ò'=>'ò','Ô'=>'ô','Õ'=>'õ','Ö'=>'ö','Ú'=>'ú','Ù'=>'ù','Û'=>'û','Ü'=>'ü','Ç'=>'ç','Ñ'=>'ñ']));
}
function catalog_slug(string $value): string {
    $value = catalog_lower($value);
    $value = strtr($value, ['á'=>'a','à'=>'a','â'=>'a','ã'=>'a','ä'=>'a','é'=>'e','è'=>'e','ê'=>'e','ë'=>'e','í'=>'i','ì'=>'i','î'=>'i','ï'=>'i','ó'=>'o','ò'=>'o','ô'=>'o','õ'=>'o','ö'=>'o','ú'=>'u','ù'=>'u','û'=>'u','ü'=>'u','ç'=>'c','ñ'=>'n']);
    if (class_exists('Normalizer')) $value = preg_replace('/\p{Mn}/u', '', Normalizer::normalize($value, Normalizer::FORM_D)) ?? $value;
    return trim(preg_replace('/[^a-z0-9]+/', '-', $value) ?? '', '-');
}
function catalog_keywords(string $value): array {
    return array_values(array_unique(array_filter(preg_split('/\s+/', preg_replace('/[^a-z0-9\s]/', ' ', catalog_lower($value)) ?? '') ?: [], fn($item) => $item !== '')));
}
function catalog_materials(mixed $value): array {
    $items = is_array($value) ? $value : (is_string($value) ? explode(',', $value) : []);
    return array_values(array_filter(array_map(fn($item) => trim(is_scalar($item) ? (string)$item : (is_array($item) ? 'Array' : '')), $items), fn($item) => $item !== ''));
}
function catalog_with_images(ApiContext $ctx, array $item): array {
    $paths = array_slice(array_values(array_filter(is_array($item['images'] ?? null) ? $item['images'] : [], 'is_string')), 0, 3);
    try { $item['imageUrls'] = array_map(fn($path) => $ctx->storage->signedUrl($path, 'read', '', 3600), $paths); }
    catch (Throwable) { $item['imageUrls'] = []; }
    return $item;
}
function catalog_list(ApiContext $ctx, array $input): array {
    $safeLimit = max(1, min(200, (int)($input['limit'] ?? 100)));
    $filters = [];
    foreach (['type', 'category', 'status'] as $key) if (!empty($input[$key])) $filters[] = [$key, '==', $input[$key]];
    $search = is_string($input['search'] ?? null) ? $input['search'] : '';
    if ($search !== '') {
        $needle = catalog_lower($search);
        $filters[] = ['nameLower', '>=', $needle];
        $filters[] = ['nameLower', '<=', $needle . "\u{f8ff}"];
    }
    $nameOrder = $search !== '' || ($input['sort'] ?? '') === 'name';
    try {
        $items = $ctx->db->list('catalog', $filters, $nameOrder ? 'nameLower' : 'createdAt', $nameOrder ? 'ASCENDING' : 'DESCENDING', $safeLimit);
    } catch (Throwable) {
        try {
            $items = $ctx->db->list('catalog', [], 'createdAt', 'DESCENDING', 200);
            $items = array_values(array_filter($items, function(array $item) use ($input, $search): bool {
                foreach (['type', 'category', 'status'] as $key) if (!empty($input[$key]) && ($item[$key] ?? null) !== $input[$key]) return false;
                if ($search !== '') {
                    $parts = [];
                    foreach (['name','description','category','type'] as $key) if (!empty($item[$key])) $parts[] = (string)$item[$key];
                    foreach (['materials','keywords'] as $key) if (is_array($item[$key] ?? null)) $parts[] = implode(' ', $item[$key]);
                    return str_contains(catalog_lower(implode(' ', $parts)), catalog_lower($search));
                }
                return true;
            }));
            usort($items, fn($a, $b) => $nameOrder ? strcmp(catalog_lower((string)($a['nameLower'] ?? $a['name'] ?? '')), catalog_lower((string)($b['nameLower'] ?? $b['name'] ?? ''))) : ((strtotime((string)($b['createdAt'] ?? '')) ?: 0) <=> (strtotime((string)($a['createdAt'] ?? '')) ?: 0)));
            $items = array_slice($items, 0, $safeLimit);
        } catch (Throwable) { throw new ApiError('Failed to load catalog', 500); }
    }
    return array_map(fn($item) => catalog_with_images($ctx, $item), $items);
}
function api_catalog(ApiContext $ctx): bool {
    if ($ctx->path === '/api/catalog' && $ctx->method === 'GET') $ctx->json(['items' => catalog_list($ctx, $ctx->query)]);
    if ($ctx->path === '/api/catalog/search' && $ctx->method === 'POST') {
        $input = is_array($ctx->body['filters'] ?? null) ? $ctx->body['filters'] : [];
        foreach (['sort','limit'] as $key) if (array_key_exists($key, $ctx->body)) $input[$key] = $ctx->body[$key];
        $ctx->json(['items' => catalog_list($ctx, $input)]);
    }
    if ($ctx->path === '/api/catalog' && $ctx->method === 'POST') {
        $ctx->requireRole(['admin']);
        $body = $ctx->body;
        if (empty($body['name']) || empty($body['type']) || !is_string($body['name'])) throw new ApiError('name and type are required', 400);
        $name = $body['name'];
        $materials = catalog_materials($body['materials'] ?? null);
        $data = ['name'=>$name,'type'=>$body['type'],'category'=>$body['category']??'','description'=>$body['description']??'','images'=>is_array($body['images']??null)?$body['images']:[],'materials'=>$materials,'nameLower'=>catalog_lower($name),'slug'=>catalog_slug($name),'keywords'=>catalog_keywords($name.' '.($body['category']??'').' '.implode(' ',$materials)),'status'=>$body['status']??'Ativo','createdAt'=>$ctx->now()];
        if (isset($body['price']) && $body['price'] !== '' && is_numeric($body['price']) && is_finite((float)$body['price'])) $data['price'] = (float)$body['price'];
        $item = $ctx->db->create('catalog', $data);
        $ctx->json(['id'=>$item['id']], 201);
    }
    if (!preg_match('~^/api/catalog/([^/]+)$~', $ctx->path, $match) || $match[1] === 'search') return false;
    $id = $match[1];
    if ($ctx->method === 'GET') {
        $item = $ctx->db->get('catalog/'.$id);
        if (!$item) throw new ApiError('Not found', 404);
        $ctx->json($item);
    }
    if ($ctx->method === 'PATCH') {
        $ctx->requireRole(['admin']);
        $body = $ctx->body;
        $data = ['updatedAt'=>$ctx->now()];
        foreach (['type','category','description','status'] as $key) if (!empty($body[$key])) $data[$key] = $body[$key];
        if (!empty($body['name']) && is_string($body['name'])) $data += ['name'=>$body['name'],'nameLower'=>catalog_lower($body['name']),'slug'=>catalog_slug($body['name']),'keywords'=>catalog_keywords($body['name'].' '.($body['category']??''))];
        if (is_array($body['images']??null)) $data['images'] = $body['images'];
        if (array_key_exists('materials', $body)) $data['materials'] = catalog_materials($body['materials']);
        if (isset($body['price']) && $body['price'] !== '' && is_numeric($body['price']) && is_finite((float)$body['price'])) $data['price'] = (float)$body['price'];
        $ctx->db->set('catalog/'.$id, $data, true);
        $ctx->json(['id'=>$id]);
    }
    if ($ctx->method === 'DELETE') {
        $ctx->requireRole(['admin']);
        $ctx->db->delete('catalog/'.$id);
        $ctx->json([], 204);
    }
    return false;
}
