<?php
declare(strict_types=1);

function uploads_valid_path(mixed $path): string {
    if (!is_string($path) || $path === '' || strlen($path) > 1024 || str_contains($path, '\\') || preg_match('/[\x00-\x1f\x7f]/', $path)) throw new ApiError('Invalid storage path', 400);
    foreach (explode('/', $path) as $segment) if ($segment === '' || $segment === '.' || $segment === '..') throw new ApiError('Invalid storage path', 400);
    return $path;
}
function uploads_content_type(mixed $value): string {
    $value ??= 'application/octet-stream';
    if (!is_string($value) || preg_match('/[\x00-\x1f\x7f]/', $value)) throw new ApiError('Invalid contentType', 400);
    return $value;
}
function uploads_branch_owned(ApiContext $ctx, string $id): bool {
    if ($id === '' || str_contains($id, '/')) return false;
    $branch = api_client_record($ctx, $id) ?? api_client_main_branch($ctx, $id);
    if (!$branch) return $ctx->user['role'] === 'client' && $id === $ctx->user['uid'] && api_client_branches($ctx,$id) === [];
    if ($ctx->user['role'] === 'seller') return ($branch['sellerId'] ?? null) === $ctx->user['uid'];
    return ($branch['accountId'] ?? $id) === $ctx->user['uid'];
}
function uploads_shipment_owned(ApiContext $ctx, array $shipment): bool {
    $branchId = (string)($shipment['clientBranchId'] ?? $shipment['clientId'] ?? '');
    if ($ctx->user['role'] === 'seller') {
        $seller = $shipment['sellerId'] ?? null;
        return is_string($seller) && $seller !== '' ? $seller === $ctx->user['uid'] : uploads_branch_owned($ctx, $branchId);
    }
    return ($shipment['clientAccountId'] ?? null) === $ctx->user['uid'] || uploads_branch_owned($ctx, $branchId);
}
function uploads_document_owned(ApiContext $ctx, array $document): bool {
    if ($ctx->user['role'] === 'seller' && is_string($document['sellerId'] ?? null) && $document['sellerId'] !== '') return $document['sellerId'] === $ctx->user['uid'];
    return uploads_branch_owned($ctx, (string)($document['clientId'] ?? ''));
}
function uploads_reference_matches(mixed $value, string $path): bool {
    if (is_string($value)) return $value === $path;
    if (!is_array($value)) return false;
    if (array_is_list($value)) {
        foreach ($value as $item) if (uploads_reference_matches($item, $path)) return true;
    } else {
        foreach (['path','storagePath','url'] as $field) if (isset($value[$field]) && is_string($value[$field]) && $value[$field] === $path) return true;
    }
    return false;
}
function uploads_scoped_records(ApiContext $ctx, string $collection): array {
    $uid = $ctx->user['uid'];
    $records = [];
    $add = static function(array $items) use (&$records): void { foreach ($items as $item) $records[(string)$item['id']] = $item; };
    if ($ctx->user['role'] === 'client') $branches = api_client_branches($ctx, $uid);
    else {
        $branches = [];
        foreach (['partners','clients'] as $branchCollection) foreach ($ctx->db->list($branchCollection, [['sellerId','==',$uid]], null, 'ASCENDING', 0) as $branch) {
            $current = api_client_record($ctx, (string)$branch['id']);
            if ($current && ($current['sellerId'] ?? null) === $uid) $branches[(string)$current['id']] = $current;
        }
        $branches = array_values($branches);
    }
    $branchIds = $ctx->user['role'] === 'client' ? [$uid] : [];
    foreach ($branches as $branch) $branchIds = array_merge($branchIds,api_client_branch_aliases($ctx,$branch));
    $branchIds = array_values(array_unique($branchIds));
    if ($collection === 'shipments') {
        $add($ctx->db->list('shipments', [[$ctx->user['role'] === 'client' ? 'clientAccountId' : 'sellerId','==',$uid]], null, 'ASCENDING', 0));
        foreach ($branchIds as $branchId) foreach (['clientId','clientBranchId'] as $field) $add($ctx->db->list('shipments', [[$field,'==',$branchId]], null, 'ASCENDING', 0));
        return array_values(array_filter($records, fn($record) => uploads_shipment_owned($ctx, $record)));
    }
    if ($ctx->user['role'] === 'seller') $add($ctx->db->list('documents', [['sellerId','==',$uid]], null, 'ASCENDING', 0));
    foreach ($branchIds as $branchId) $add($ctx->db->list('documents', [['clientId','==',$branchId]], null, 'ASCENDING', 0));
    return array_values(array_filter($records, fn($record) => uploads_document_owned($ctx, $record)));
}
/** Used by issue handlers too: attachment references must not create signing authority. */
function uploads_authorize_path(ApiContext $ctx, string $path, string $action = 'read'): void {
    uploads_valid_path($path);
    if (!in_array($action, ['read','write'], true)) throw new ApiError('Invalid upload action', 400);
    $ctx->requireRole(['admin','seller','client']);
    if ($ctx->user['role'] === 'admin') return;
    $role = $ctx->user['role'];
    if (str_starts_with($path, $role.'/'.$ctx->user['uid'].'/')) return;
    $parts = explode('/', $path);
    if ($parts[0] === 'shipments' && count($parts) >= 3) {
        $shipment = $ctx->db->get('shipments/'.$parts[1]);
        if ($shipment && uploads_shipment_owned($ctx, $shipment)) {
            if ($role === 'seller' || (count($parts) >= 4 && $parts[2] === 'issues')) return;
            // Staff-controlled photos/documents are safe references; client-editable
            // issuePhotos/issueReports are intentionally excluded from this grant.
            if ($action === 'read' && (uploads_reference_matches($shipment['photos'] ?? null, $path) || uploads_reference_matches($shipment['documents'] ?? null, $path))) return;
        }
        if ($role === 'seller' && !$shipment && uploads_branch_owned($ctx, $parts[1])) return;
    }
    if ($role === 'seller' && count($parts) >= 3 && in_array($parts[0], ['clients','documents','partners'], true) && uploads_branch_owned($ctx, $parts[1])) return;
    if ($action === 'write') throw new ApiError('Forbidden storage path', 403);
    foreach (uploads_scoped_records($ctx, 'shipments') as $shipment) {
        if (uploads_reference_matches($shipment['photos'] ?? null, $path) || uploads_reference_matches($shipment['documents'] ?? null, $path)) return;
    }
    foreach (uploads_scoped_records($ctx, 'documents') as $document) if (uploads_reference_matches($document, $path)) return;
    // Older staff uploads may be linked only through completion metadata. A
    // client-created metadata record cannot authorize an arbitrary legacy path.
    foreach ($ctx->db->list('uploads', [['path','==',$path]], null, 'ASCENDING', 0) as $upload) {
        if (!in_array($upload['ownerRole'] ?? '', ['admin','seller'], true)) continue;
        $related = $upload['relatedId'] ?? '';
        if (!is_string($related) || $related === '' || str_contains($related, '/')) continue;
        $shipment = $ctx->db->get('shipments/'.$related);
        if ($shipment && uploads_shipment_owned($ctx, $shipment)) return;
        $document = $ctx->db->get('documents/'.$related);
        if ($document && uploads_document_owned($ctx, $document)) return;
        if (uploads_branch_owned($ctx, $related)) return;
    }
    throw new ApiError('Forbidden storage path', 403);
}

function api_uploads(ApiContext $ctx): bool {
    if (!in_array($ctx->path,['/api/uploads/direct','/api/uploads/signed-url','/api/uploads/complete'],true) || $ctx->method !== 'POST') return false;
    $ctx->requireRole(['admin','seller','client']);
    $body = $ctx->body;
    $contentType = uploads_content_type($body['contentType'] ?? null);
    $milliseconds = (int)floor(microtime(true)*1000);
    if ($ctx->path === '/api/uploads/direct') {
        if (empty($body['data']) || empty($body['filename']) || !is_string($body['data']) || !is_string($body['filename'])) throw new ApiError('data and filename are required',400);
        $path = uploads_valid_path($body['path'] ?? ($ctx->user['role'].'/'.$ctx->user['uid'].'/'.$milliseconds.'-'.$body['filename']));
        uploads_authorize_path($ctx, $path, 'write');
        $raw = base64_decode(preg_replace('~^data:[^;]+;base64,~','',(string)$body['data'])??'',false);
        if ($raw === false || $raw === '') throw new ApiError('invalid file data',400);
        $ctx->storage->upload($path,$raw,$contentType);
        $ctx->json(['path'=>$path,'size'=>strlen($raw)]);
    }
    if ($ctx->path === '/api/uploads/signed-url') {
        $action = ($body['action']??'') === 'read' ? 'read' : 'write';
        if ($action === 'read' && empty($body['path'])) throw new ApiError('path is required for read',400);
        if (isset($body['filename']) && !is_string($body['filename'])) throw new ApiError('Invalid filename',400);
        $path = uploads_valid_path($body['path'] ?? ($ctx->user['role'].'/'.$ctx->user['uid'].'/'.$milliseconds.'-'.($body['filename']??'file')));
        uploads_authorize_path($ctx, $path, $action);
        $url = $ctx->storage->signedUrl($path,$action,$action==='write'?$contentType:'',900);
        $ctx->json(['path'=>$path,'url'=>$url,'method'=>$action==='write'?'PUT':'GET','action'=>$action]);
    }
    if (empty($body['path'])) throw new ApiError('path is required',400);
    $path = uploads_valid_path($body['path']);
    uploads_authorize_path($ctx, $path, 'write');
    $item = $ctx->db->create('uploads',['path'=>$path,'contentType'=>$contentType,'size'=>is_numeric($body['size']??0)?(float)($body['size']??0):0,'relatedType'=>$body['relatedType']??'','relatedId'=>$body['relatedId']??'','description'=>$body['description']??'','tags'=>is_array($body['tags']??null)?$body['tags']:[],'ownerId'=>$ctx->user['uid'],'ownerRole'=>$ctx->user['role'],'createdAt'=>$ctx->now()]);
    $ctx->json(['id'=>$item['id']],201);
}
