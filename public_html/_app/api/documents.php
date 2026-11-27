<?php
declare(strict_types=1);

function documents_seller_id(mixed $value): ?string { return is_string($value) && trim($value) !== '' ? trim($value) : null; }
function documents_client_record(ApiContext $ctx,string $id): ?array { return api_client_record($ctx,$id) ?? api_client_main_branch($ctx,$id); }
function documents_resolved_seller(ApiContext $ctx,array $document): ?string {
    $seller=documents_seller_id($document['sellerId']??null);
    if($seller!==null)return $seller;
    $client=!empty($document['clientId'])?documents_client_record($ctx,(string)$document['clientId']):null;
    return documents_seller_id($client['sellerId']??null);
}
function documents_time(mixed $value): int { return $value instanceof DateTimeInterface?$value->getTimestamp():(is_string($value)?(strtotime($value)?:0):0); }
function documents_seller_branches(ApiContext $ctx,string $seller): array {
    $branches=[];
    foreach(['partners','clients'] as $collection)foreach($ctx->db->list($collection,[['sellerId','==',$seller]],null,'ASCENDING',0) as $branch){
        $current=documents_client_record($ctx,(string)$branch['id']);
        if($current&&documents_seller_id($current['sellerId']??null)===$seller)$branches[(string)$current['id']]=$current;
    }
    return array_values($branches);
}
function documents_check_seller(ApiContext $ctx, array $document): void {
    if ($ctx->user['role'] !== 'seller') return;
    $seller = documents_seller_id($document['sellerId'] ?? null);
    if ($seller !== null) {
        if ($seller !== $ctx->user['uid']) throw new ApiError('Not found', 404);
        return;
    }
    $client = !empty($document['clientId']) ? documents_client_record($ctx,(string)$document['clientId']) : null;
    if (empty($client['sellerId']) || $client['sellerId'] !== $ctx->user['uid']) throw new ApiError('Not found', 404);
}
function api_documents(ApiContext $ctx): bool {
    if ($ctx->path !== '/api/documents' && !preg_match('~^/api/documents/([^/]+)$~', $ctx->path, $match)) return false;
    $ctx->requireRole(['admin','seller','client']);
    $role = $ctx->user['role'];
    $uid = $ctx->user['uid'];
    if ($ctx->path === '/api/documents' && $ctx->method === 'GET') {
        $clientId = $role === 'client' ? $uid : ($ctx->query['clientId'] ?? null);
        $sellerId = $role === 'seller' ? $uid : ($role === 'admin' ? ($ctx->query['sellerId'] ?? null) : null);
        if ($role === 'seller' && !empty($ctx->query['clientId'])) {
            $client = documents_client_record($ctx,(string)$ctx->query['clientId']);
            if (empty($client['sellerId']) || $client['sellerId'] !== $uid) throw new ApiError('Not found', 404);
        }
        $filters = [];
        if ($role !== 'client' && $sellerId) $filters[] = ['sellerId','==',$sellerId];
        if ($clientId) $filters[] = ['clientId','==',$clientId];
        try { $items = $ctx->db->list('documents', $filters, 'createdAt', 'DESCENDING', 100); }
        catch (Throwable $error) {
            if ($error->getCode() !== 9 && !str_contains($error->getMessage(), 'requires an index') && !str_contains($error->getMessage(),'FAILED_PRECONDITION')) throw new ApiError('Failed to load documents', 500);
            $fallbackFilters = $clientId ? [['clientId','==',$clientId]] : ($sellerId ? [['sellerId','==',$sellerId]] : []);
            try {
                $items = $ctx->db->list('documents', $fallbackFilters, null, 'ASCENDING', 200);
                $items = array_values(array_filter($items, fn($item) => !$sellerId || empty($item['sellerId']) || $item['sellerId'] === $sellerId));
                usort($items, fn($a,$b) => documents_time($b['createdAt']??null) <=> documents_time($a['createdAt']??null));
                $items = array_slice($items,0,100);
            } catch (Throwable) { throw new ApiError('Failed to load documents',500); }
        }
        // Older documents may have no sellerId and may point at a branch UID
        // or the partners collection. Merge only records inside the real scope.
        $branchIds=[];
        if($role==='client')$branchIds=array_merge([$uid],array_column(api_client_branches($ctx,$uid),'id'));
        elseif($clientId)$branchIds=[(string)$clientId];
        elseif($sellerId)foreach(documents_seller_branches($ctx,(string)$sellerId) as $branch)$branchIds=array_merge($branchIds,api_client_branch_aliases($ctx,$branch));
        $merged=[];foreach($items as $item)$merged[(string)$item['id']]=$item;
        foreach(array_chunk(array_values(array_unique($branchIds)),10) as $ids)foreach($ctx->db->list('documents',[['clientId','in',$ids]],null,'ASCENDING',0) as $item)$merged[(string)$item['id']]=$item;
        $items=array_values(array_filter($merged,function(array $item)use($ctx,$role,$uid,$clientId,$sellerId):bool{
            if($role==='client'){
                $id=(string)($item['clientId']??'');$branch=$id!==''?documents_client_record($ctx,$id):null;
                return $branch?($branch['accountId']===$uid):($id===$uid&&api_client_branches($ctx,$id)===[]);
            }
            if($clientId&&($item['clientId']??null)!==$clientId)return false;
            return !$sellerId||documents_resolved_seller($ctx,$item)===$sellerId;
        }));
        usort($items,fn($a,$b)=>documents_time($b['createdAt']??null)<=>documents_time($a['createdAt']??null));
        $items=array_slice($items,0,100);
        $ctx->json(['items'=>$items]);
    }
    if ($ctx->path === '/api/documents' && $ctx->method === 'POST') {
        $ctx->requireRole(['admin','seller']);
        $body = $ctx->body;
        if (empty($body['clientId']) || empty($body['name']) || (empty($body['url']) && empty($body['storagePath']))) throw new ApiError('clientId, name and url or storagePath are required',400);
        $client = documents_client_record($ctx,(string)$body['clientId']);
        $owner = documents_seller_id($client['sellerId']??null);
        if ($role === 'seller' && $owner !== $uid) throw new ApiError('Not found',404);
        $seller = $role === 'seller' ? $uid : ($owner ?? documents_seller_id($body['sellerId']??null));
        $data = ['clientId'=>$body['clientId'],'name'=>$body['name'],'type'=>$body['type']??'','description'=>$body['description']??'','url'=>$body['url']??'','storagePath'=>$body['storagePath']??'','createdAt'=>$ctx->now()];
        if ($seller) $data['sellerId']=$seller;
        $item = $ctx->db->create('documents',$data);
        $ctx->json(['id'=>$item['id']],201);
    }
    if (!isset($match[1]) || !in_array($ctx->method,['PATCH','DELETE'],true)) return false;
    $ctx->requireRole(['admin','seller']);
    $id = $match[1];
    $existing = $ctx->db->get('documents/'.$id);
    if (!$existing) throw new ApiError('Not found',404);
    documents_check_seller($ctx,$existing);
    if ($ctx->method === 'DELETE') { $ctx->db->delete('documents/'.$id); $ctx->json([],204); }
    $body = $ctx->body;
    $nextOwner = null;
    if (!empty($body['clientId'])) {
        $client = documents_client_record($ctx,(string)$body['clientId']);
        $nextOwner = documents_seller_id($client['sellerId']??null);
        if ($role === 'seller' && $nextOwner !== $uid) throw new ApiError('Not found',404);
    }
    $seller = $role === 'seller' ? $uid : ($nextOwner ?? documents_seller_id($body['sellerId']??null) ?? documents_seller_id($existing['sellerId']??null));
    $data = ['updatedAt'=>$ctx->now()];
    foreach (['clientId','name','type','description','url','storagePath'] as $key) if (!empty($body[$key])) $data[$key]=$body[$key];
    if ($seller) $data['sellerId']=$seller;
    $ctx->db->set('documents/'.$id,$data,true);
    $ctx->json(['id'=>$id]);
}
