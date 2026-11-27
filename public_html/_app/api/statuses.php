<?php
declare(strict_types=1);

function api_status_slug(string $name): string {
    $name = strtr($name, [
        'Á'=>'a','À'=>'a','Â'=>'a','Ã'=>'a','Ä'=>'a','Å'=>'a','á'=>'a','à'=>'a','â'=>'a','ã'=>'a','ä'=>'a','å'=>'a',
        'É'=>'e','È'=>'e','Ê'=>'e','Ë'=>'e','é'=>'e','è'=>'e','ê'=>'e','ë'=>'e',
        'Í'=>'i','Ì'=>'i','Î'=>'i','Ï'=>'i','í'=>'i','ì'=>'i','î'=>'i','ï'=>'i',
        'Ó'=>'o','Ò'=>'o','Ô'=>'o','Õ'=>'o','Ö'=>'o','ó'=>'o','ò'=>'o','ô'=>'o','õ'=>'o','ö'=>'o',
        'Ú'=>'u','Ù'=>'u','Û'=>'u','Ü'=>'u','ú'=>'u','ù'=>'u','û'=>'u','ü'=>'u',
        'Ç'=>'c','ç'=>'c','Ñ'=>'n','ñ'=>'n','Ý'=>'y','ý'=>'y','ÿ'=>'y',
    ]);
    return trim((string)preg_replace('/[^a-z0-9]+/', '-', strtolower($name)), '-');
}

function api_status_exclusive_ops(ApiContext $ctx, string $field, string $excludeId): array {
    $ops = [];
    foreach ($ctx->db->list('shipment_statuses', [[$field, '==', true]], null, 'ASCENDING', 0) as $record) {
        if ((string)$record['id'] !== $excludeId) $ops[] = ['type'=>'set', 'path'=>'shipment_statuses/'.$record['id'], 'data'=>[$field=>false], 'merge'=>true];
    }
    return $ops;
}

function api_statuses(ApiContext $ctx): bool {
    $base = $ctx->path === '/api/shipment-statuses';
    $match = [];
    $item = preg_match('~^/api/shipment-statuses/([^/]+)$~', $ctx->path, $match) === 1;
    if (!$base && !$item) return false;
    if ($base && $ctx->method === 'GET') {
        $ctx->requireRole(['admin','seller','client']);
        $ctx->json(['items'=>$ctx->db->list('shipment_statuses', [], 'name', 'ASCENDING', 0)]);
    }
    if (($base && $ctx->method === 'POST') || ($item && $ctx->method === 'PATCH')) {
        $ctx->requireRole(['admin','seller']);
        $body = $ctx->body;
        $name = is_scalar($body['name'] ?? null) ? trim((string)$body['name']) : '';
        if ($name === '') throw new ApiError('name is required', 400);
        $id = $base ? api_status_slug($name) : $match[1];
        if ($id === '') throw new ApiError('invalid name', 400);
        $existing = $ctx->db->get('shipment_statuses/'.$id);
        if (!$base && $existing === null) throw new ApiError('status not found', 404);
        $initial = is_bool($body['isInitial'] ?? null) ? $body['isInitial'] : false;
        $final = is_bool($body['isFinal'] ?? null) ? $body['isFinal'] : false;
        if ($base && $existing !== null) $ctx->json(['id'=>$id,'name'=>$name,'isInitial'=>$initial,'isFinal'=>$final,'color'=>$body['color'] ?? ''], 201);
        $payload = ['name'=>$name, $base ? 'createdAt' : 'updatedAt'=>$ctx->now()];
        if ($base || is_bool($body['isInitial'] ?? null)) $payload['isInitial'] = $initial;
        if ($base || is_bool($body['isFinal'] ?? null)) $payload['isFinal'] = $final;
        if ($base) $payload['color'] = $body['color'] ?? '';
        elseif (is_string($body['color'] ?? null)) $payload['color'] = $body['color'];
        $ops = [];
        if ($initial) $ops = array_merge($ops, api_status_exclusive_ops($ctx, 'isInitial', $id));
        if ($final) $ops = array_merge($ops, api_status_exclusive_ops($ctx, 'isFinal', $id));
        $ops[] = ['type'=>'set','path'=>'shipment_statuses/'.$id,'data'=>$payload,'merge'=>!$base];
        $ctx->db->batch($ops);
        unset($payload['createdAt'], $payload['updatedAt']);
        $ctx->json(array_merge(['id'=>$id], $payload), $base ? 201 : 200);
    }
    if ($item && $ctx->method === 'DELETE') {
        $ctx->requireRole(['admin','seller']);
        $ctx->db->delete('shipment_statuses/'.$match[1]);
        $ctx->json([], 204);
    }
    return false;
}
