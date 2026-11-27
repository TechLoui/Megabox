<?php
declare(strict_types=1);

function api_shipment_string(mixed $value): string { return is_string($value) ? trim($value) : ''; }
function api_shipment_truthy(mixed $value): bool { return !($value === null || $value === false || $value === '' || $value === 0 || $value === 0.0); }
function api_shipment_branch_id(array $data): string { return api_shipment_string($data['clientBranchId'] ?? null) ?: api_shipment_string($data['clientId'] ?? null); }
function api_shipment_branch(ApiContext $ctx, string $id): ?array {
    if ($id === '') return null;
    $data = api_client_record($ctx, $id) ?? api_client_main_branch($ctx, $id);
    if ($data === null) return null;
    return ['id'=>$data['id'],'data'=>$data,'accountId'=>$data['accountId'],
        'sellerId'=>api_client_seller($data['sellerId'] ?? null),
        'branchName'=>api_shipment_string($data['branchName'] ?? null) ?: (api_shipment_string($data['razaoSocial'] ?? null) ?: (api_shipment_string($data['company'] ?? null) ?: 'Filial'))];
}
function api_shipment_scope(ApiContext $ctx): array {
    $id = '';
    foreach ([$ctx->query,$ctx->body] as $input) {
        foreach (['branchId','clientBranchId','clientId'] as $field) if (($id = api_shipment_string($input[$field] ?? null)) !== '') break 2;
    }
    if ($id === '') throw new ApiError('branchId is required', 400);
    $branch = api_shipment_branch($ctx, $id);
    if ($branch === null) {
        if ($id === $ctx->user['uid']) return ['branchId'=>$id,'branch'=>null];
        throw new ApiError('Not found', 404);
    }
    if ($branch['accountId'] !== $ctx->user['uid']) throw new ApiError('Not found', 404);
    return ['branchId'=>$branch['id'],'branch'=>$branch];
}
function api_shipment_iso(mixed $value): string {
    if ($value instanceof DateTimeInterface) return DateTimeImmutable::createFromInterface($value)->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s.v\Z');
    $text = api_shipment_string($value);
    if ($text === '') return '';
    try { return (new DateTimeImmutable($text, new DateTimeZone('UTC')))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s.v\Z'); }
    catch (Throwable) { return ''; }
}
function api_shipment_time(mixed $value): float {
    $iso = api_shipment_iso($value);
    return $iso === '' ? 0 : (float)(new DateTimeImmutable($iso))->format('U.u');
}
function api_shipment_photos(mixed $value): array {
    return is_array($value) ? array_values(array_filter(array_map('api_shipment_string', $value), static fn(string $text): bool => $text !== '')) : [];
}
function api_shipment_authorize_client_photos(ApiContext $ctx, array $photos, array $existing=[]): void {
    foreach ($photos as $path) if (!in_array($path, $existing, true)) uploads_authorize_path($ctx, $path, 'write');
}
function api_shipment_issues(array $data, string $now): array {
    $items = [];
    foreach (is_array($data['issueReports'] ?? null) ? $data['issueReports'] : [] as $index=>$raw) {
        if (!is_array($raw)) continue;
        $description = api_shipment_string($raw['description'] ?? null);
        $photos = api_shipment_photos($raw['photos'] ?? null);
        if ($description === '' && !$photos) continue;
        $created = api_shipment_iso($raw['createdAt'] ?? null) ?: $now;
        $item = ['id'=>api_shipment_string($raw['id'] ?? null) ?: 'issue-'.((int)$index+1),
            'description'=>$description,'photos'=>$photos,'createdAt'=>$created,
            'updatedAt'=>api_shipment_iso($raw['updatedAt'] ?? null) ?: $created,
            'createdBy'=>api_shipment_string($raw['createdBy'] ?? null),'resolved'=>(bool)($raw['resolved'] ?? false)];
        if (($date = api_shipment_iso($raw['resolvedAt'] ?? null)) !== '') $item['resolvedAt'] = $date;
        foreach (['resolvedBy','resolutionNote'] as $field) if (($text = api_shipment_string($raw[$field] ?? null)) !== '') $item[$field] = $text;
        $items[] = $item;
    }
    usort($items, static fn(array $a, array $b): int => api_shipment_time($b['createdAt']) <=> api_shipment_time($a['createdAt']));
    if ($items) return $items;
    $description = api_shipment_string($data['issueDescription'] ?? null);
    $photos = api_shipment_photos($data['issuePhotos'] ?? null);
    if ($description === '' && !$photos) return [];
    $created = api_shipment_iso($data['updatedAt'] ?? null) ?: (api_shipment_iso($data['createdAt'] ?? null) ?: $now);
    return [['id'=>'legacy-issue','description'=>$description ?: 'Problema reportado','photos'=>$photos,
        'createdAt'=>$created,'updatedAt'=>$created,'createdBy'=>api_shipment_string($data['clientAccountId'] ?? null),'resolved'=>false]];
}
function api_shipment_summary(array $issues): array {
    $current = $issues[0] ?? null;
    $unresolved = 0;
    foreach ($issues as $issue) if (!$issue['resolved']) { if ($unresolved === 0) $current = $issue; $unresolved++; }
    return ['issueDescription'=>$current['description'] ?? '', 'issuePhotos'=>$current['photos'] ?? [], 'issueUnresolvedCount'=>$unresolved];
}
function api_shipment_response(ApiContext $ctx, array $data): array {
    $issues = api_shipment_issues($data, $ctx->now());
    return array_merge($data, ['issueReports'=>$issues], api_shipment_summary($issues));
}
function api_shipment_access(ApiContext $ctx, string $id): array {
    $data = $ctx->db->get('shipments/'.$id);
    if ($data === null) throw new ApiError('Not found', 404);
    $branchId = api_shipment_branch_id($data);
    $branch = $branchId !== '' ? api_shipment_branch($ctx, $branchId) : null;
    return ['id'=>$id,'data'=>$data,'branchId'=>$branch['id'] ?? $branchId,'branch'=>$branch,
        'ownerSellerId'=>api_shipment_string($data['sellerId'] ?? null) ?: ($branch['sellerId'] ?? null)];
}
function api_shipment_client_access(array $context, string $uid, string $scope): bool {
    if ($context['branchId'] === '' || ($scope !== '' && $context['branchId'] !== $scope)) return false;
    return $context['branch'] !== null ? $context['branch']['accountId'] === $uid : $context['branchId'] === $uid;
}
function api_shipment_staff_access(ApiContext $ctx, array $context): void {
    if ($ctx->user['role'] === 'seller' && (!$context['ownerSellerId'] || $context['ownerSellerId'] !== $ctx->user['uid'])) throw new ApiError('Not found', 404);
}
function api_shipment_list(ApiContext $ctx): array {
    $role = $ctx->user['role'];
    $rawLimit = $ctx->query['limit'] ?? null;
    $default = $role === 'admin' ? 500 : 200;
    $limit = is_numeric($rawLimit) ? min(max((int)$rawLimit, 1), 1000) : $default;
    $selected = [];
    $sellerId = $role === 'seller' ? $ctx->user['uid'] : ($role === 'admin' ? api_shipment_string($ctx->query['sellerId'] ?? null) : '');
    if ($role === 'client') {
        $scope = api_shipment_scope($ctx);
        $selected = $scope['branch'] !== null ? api_client_branch_aliases($ctx, $scope['branch']['data']) : [$scope['branchId']];
    } else {
        $requested = api_shipment_string($ctx->query['branchId'] ?? null) ?: api_shipment_string($ctx->query['clientId'] ?? null);
        if ($requested !== '') {
            $branch = api_shipment_branch($ctx, $requested);
            if ($role === 'seller' && ($branch === null || $branch['sellerId'] !== $sellerId)) throw new ApiError('Not found', 404);
            $selected = $branch !== null ? api_client_branch_aliases($ctx, $branch['data']) : [$requested];
        }
    }
    $owned = [];
    if ($sellerId !== '') {
        $accounts = [];
        foreach (api_client_staff_records($ctx, $sellerId) as $branch) {
            $owned[(string)$branch['id']] = true;
            if ($branch['id'] !== $branch['accountId'] && $branch['isMainBranch']) $accounts[$branch['accountId']] = true;
        }
        foreach (array_keys($accounts) as $accountId) {
            $main = api_client_main_branch($ctx, (string)$accountId);
            if ($main !== null && api_client_seller($main['sellerId'] ?? null) === $sellerId) $owned[(string)$accountId] = true;
        }
    }
    $byId = [];
    $add = static function(array $items) use (&$byId): void { foreach ($items as $item) $byId[(string)$item['id']] = $item; };
    if ($selected) $queryIds = $selected;
    elseif ($sellerId !== '') {
        $add($ctx->db->list('shipments', [['sellerId','==',$sellerId]], null, 'ASCENDING', 0));
        $queryIds = array_map('strval', array_keys($owned));
    } else {
        $add($ctx->db->list('shipments', [], null, 'ASCENDING', 0));
        $queryIds = [];
    }
    foreach (array_chunk($queryIds, 30) as $chunk) foreach (['clientBranchId','clientId'] as $field) $add($ctx->db->list('shipments', [[$field,'in',$chunk]], null, 'ASCENDING', 0));
    $items = array_values(array_filter($byId, static function(array $item) use ($selected, $sellerId, $owned): bool {
        $branchId = api_shipment_branch_id($item);
        if ($selected && !in_array($branchId, $selected, true)) return false;
        if ($sellerId !== '') {
            $explicit = api_client_seller($item['sellerId'] ?? null);
            if ($explicit !== null) return $explicit === $sellerId;
            return isset($owned[$branchId]);
        }
        return true;
    }));
    usort($items, static fn(array $a, array $b): int => api_shipment_time($b['createdAt'] ?? null) <=> api_shipment_time($a['createdAt'] ?? null));
    return array_slice($items, 0, $limit);
}
function api_shipment_issue_patch(ApiContext $ctx, string $id, string $issueId): never {
    $ctx->requireRole(['admin','seller','client']);
    $context = api_shipment_access($ctx, $id);
    $client = $ctx->user['role'] === 'client';
    if ($client) {
        $scope = api_shipment_scope($ctx);
        if (!api_shipment_client_access($context, $ctx->user['uid'], $scope['branchId'])) throw new ApiError('Forbidden', 403);
    } else api_shipment_staff_access($ctx, $context);
    $now = $ctx->now();
    $issues = api_shipment_issues($context['data'], $now);
    $index = null;
    foreach ($issues as $key=>$issue) if ($issue['id'] === $issueId) { $index = $key; break; }
    if ($index === null) throw new ApiError('Not found', 404);
    $current = $issues[$index];
    $next = $current;
    $body = $ctx->body;
    if ($client) {
        if ($current['createdBy'] !== '' && $current['createdBy'] !== $ctx->user['uid'] && api_shipment_string($context['data']['clientAccountId'] ?? null) !== $ctx->user['uid']) throw new ApiError('Forbidden', 403);
        $hasDescription = is_string($body['description'] ?? null);
        $hasPhotos = is_array($body['photos'] ?? null);
        if (!$hasDescription && !$hasPhotos) throw new ApiError('description or photos are required', 400);
        $description = $hasDescription ? api_shipment_string($body['description']) : $current['description'];
        $photos = $hasPhotos ? api_shipment_photos($body['photos']) : $current['photos'];
        if ($description === '' && !$photos) throw new ApiError('description or photos are required', 400);
        api_shipment_authorize_client_photos($ctx, $photos, $current['photos']);
        $next['description'] = $description ?: 'Problema reportado';
        $next['photos'] = $photos;
    } else {
        $hasResolved = is_bool($body['resolved'] ?? null);
        $hasNote = is_string($body['resolutionNote'] ?? null);
        if (!$hasResolved && !$hasNote) throw new ApiError('resolved or resolutionNote is required', 400);
        if ($hasResolved) {
            $next['resolved'] = $body['resolved'];
            if ($body['resolved']) { $next['resolvedAt'] = $now; $next['resolvedBy'] = $ctx->user['uid']; }
            else { unset($next['resolvedAt'], $next['resolvedBy']); }
        }
        if ($hasNote) {
            $note = api_shipment_string($body['resolutionNote']);
            if ($note !== '') $next['resolutionNote'] = $note;
            else unset($next['resolutionNote']);
        }
    }
    $next['updatedAt'] = $now;
    $issues[$index] = $next;
    $summary = api_shipment_summary($issues);
    $payload = ['issueReports'=>$issues,'issueDescription'=>$summary['issueDescription'],'issuePhotos'=>$summary['issuePhotos'],'updatedAt'=>$now];
    if (!$next['resolved']) $payload['status'] = 'Problema reportado';
    $ctx->db->set('shipments/'.$id, $payload, true);
    $ctx->json(['id'=>$id,'item'=>$next]);
}

function api_shipments(ApiContext $ctx): bool {
    if ($ctx->path === '/api/shipments') {
        if ($ctx->method === 'GET') {
            $ctx->requireRole(['admin','seller','client']);
            $items = api_shipment_list($ctx);
            $ctx->json(['items'=>array_map(fn(array $data): array => api_shipment_response($ctx, $data), $items)]);
        }
        if ($ctx->method === 'POST') {
            $ctx->requireRole(['admin','seller']);
            $body = $ctx->body;
            $accountId = api_shipment_string($body['clientId'] ?? null);
            $explicitBranchId = api_shipment_string($body['clientBranchId'] ?? null);
            $branchId = $explicitBranchId ?: $accountId;
            if ($branchId === '' || !api_shipment_truthy($body['code'] ?? null) || !api_shipment_truthy($body['eta'] ?? null)) throw new ApiError('clientId, code and eta are required', 400);
            $branch = api_shipment_branch($ctx, $branchId);
            if ($branch === null) throw new ApiError('Not found', 404);
            if ($explicitBranchId !== '' && $accountId !== '' && $accountId !== $branch['accountId']) throw new ApiError('clientId must match the selected clientBranchId', 400);
            $seller = $ctx->user['role'] === 'seller';
            if ($seller && $branch['sellerId'] !== $ctx->user['uid']) throw new ApiError('Not found', 404);
            $sellerId = $seller ? $ctx->user['uid'] : ($branch['sellerId'] ?? (api_shipment_string($body['sellerId'] ?? null) ?: null));
            $payload = ['clientId'=>$branchId,'clientBranchId'=>$branchId,'clientAccountId'=>$branch['accountId'],'clientBranchName'=>$branch['branchName'],
                'code'=>$body['code'],'description'=>$body['description'] ?? '','eta'=>$body['eta'],'status'=>$body['status'] ?? 'Em transito',
                'photos'=>is_array($body['photos'] ?? null) ? $body['photos'] : [],'documents'=>is_array($body['documents'] ?? null) ? $body['documents'] : [],
                'issueReports'=>[],'issueDescription'=>'','issuePhotos'=>[],'createdAt'=>$ctx->now()];
            if ($sellerId !== null && $sellerId !== '') $payload['sellerId'] = $sellerId;
            $created = $ctx->db->create('shipments', $payload);
            $ctx->json(['id'=>$created['id']], 201);
        }
        return false;
    }
    if (preg_match('~^/api/shipments/([^/]+)/issues/([^/]+)$~', $ctx->path, $match)) {
        if ($ctx->method === 'PATCH') api_shipment_issue_patch($ctx, $match[1], $match[2]);
        if ($ctx->method === 'DELETE') {
            $ctx->requireRole(['client']);
            $context = api_shipment_access($ctx, $match[1]);
            $scope = api_shipment_scope($ctx);
            if (!api_shipment_client_access($context, $ctx->user['uid'], $scope['branchId'])) throw new ApiError('Forbidden', 403);
            $issues = api_shipment_issues($context['data'], $ctx->now());
            $current = null;
            foreach ($issues as $issue) if ($issue['id'] === $match[2]) { $current = $issue; break; }
            if ($current === null) throw new ApiError('Not found', 404);
            if ($current['createdBy'] !== '' && $current['createdBy'] !== $ctx->user['uid'] && api_shipment_string($context['data']['clientAccountId'] ?? null) !== $ctx->user['uid']) throw new ApiError('Forbidden', 403);
            $issues = array_values(array_filter($issues, static fn(array $issue): bool => $issue['id'] !== $match[2]));
            $summary = api_shipment_summary($issues);
            $ctx->db->set('shipments/'.$match[1], ['issueReports'=>$issues,'issueDescription'=>$summary['issueDescription'],'issuePhotos'=>$summary['issuePhotos'],'updatedAt'=>$ctx->now()], true);
            $ctx->json([], 204);
        }
        return false;
    }
    if (preg_match('~^/api/shipments/([^/]+)/issues$~', $ctx->path, $match) && $ctx->method === 'POST') {
        $ctx->requireRole(['client']);
        $description = api_shipment_string($ctx->body['description'] ?? null);
        $photos = api_shipment_photos($ctx->body['photos'] ?? null);
        if ($description === '' && !$photos) throw new ApiError('description or photos are required', 400);
        $context = api_shipment_access($ctx, $match[1]);
        $scope = api_shipment_scope($ctx);
        if (!api_shipment_client_access($context, $ctx->user['uid'], $scope['branchId'])) throw new ApiError('Forbidden', 403);
        api_shipment_authorize_client_photos($ctx, $photos);
        $now = $ctx->now();
        $item = ['id'=>'issue-'.(string)(int)(microtime(true)*1000).'-'.substr($ctx->id(), 0, 6),'description'=>$description ?: 'Problema reportado','photos'=>$photos,
            'createdAt'=>$now,'updatedAt'=>$now,'createdBy'=>$ctx->user['uid'],'resolved'=>false];
        $issues = array_merge([$item], api_shipment_issues($context['data'], $now));
        $summary = api_shipment_summary($issues);
        $ctx->db->set('shipments/'.$match[1], ['issueReports'=>$issues,'issueDescription'=>$summary['issueDescription'],'issuePhotos'=>$summary['issuePhotos'],'status'=>'Problema reportado','updatedAt'=>$now], true);
        $ctx->json(['id'=>$match[1],'item'=>$item], 201);
    }
    if (!preg_match('~^/api/shipments/([^/]+)$~', $ctx->path, $match)) return false;
    $id = $match[1];
    if ($ctx->method === 'DELETE') {
        $ctx->requireRole(['admin','seller']);
        $context = api_shipment_access($ctx, $id);
        api_shipment_staff_access($ctx, $context);
        $ctx->db->delete('shipments/'.$id);
        $ctx->json([], 204);
    }
    if ($ctx->method !== 'PATCH') return false;
    $ctx->requireRole(['admin','seller','client']);
    $body = $ctx->body;
    if ($ctx->user['role'] === 'client') {
        $scope = api_shipment_scope($ctx);
        $context = api_shipment_access($ctx, $id);
        $data = $context['data'];
        if (!api_shipment_client_access($context, $ctx->user['uid'], $scope['branchId'])) throw new ApiError('Forbidden', 403);
        $payload = ['updatedAt'=>$ctx->now()];
        foreach (['status','issueDescription','confirmedAt'] as $field) if (api_shipment_truthy($body[$field] ?? null)) $payload[$field] = $body[$field];
        if (is_array($body['issuePhotos'] ?? null)) {
            $photos = api_shipment_photos($body['issuePhotos']);
            api_shipment_authorize_client_photos($ctx, $photos, api_shipment_photos($data['issuePhotos'] ?? null));
            $payload['issuePhotos'] = $photos;
        }
        $ctx->db->set('shipments/'.$id, $payload, true);
        $ctx->json(['id'=>$id]);
    }
    $context = api_shipment_access($ctx, $id);
    api_shipment_staff_access($ctx, $context);
    $accountId = api_shipment_string($body['clientId'] ?? null);
    $explicitBranchId = api_shipment_string($body['clientBranchId'] ?? null);
    $nextId = $explicitBranchId ?: $accountId;
    $nextBranch = $nextId !== '' ? api_shipment_branch($ctx, $nextId) : null;
    $seller = $ctx->user['role'] === 'seller';
    if ($nextId !== '') {
        if ($nextBranch === null) throw new ApiError('Not found', 404);
        if ($explicitBranchId !== '' && $accountId !== '' && $accountId !== $nextBranch['accountId']) throw new ApiError('clientId must match the selected clientBranchId', 400);
        if ($seller && $nextBranch['sellerId'] !== $ctx->user['uid']) throw new ApiError('Not found', 404);
    }
    $oldSeller = api_shipment_string($context['data']['sellerId'] ?? null) ?: null;
    $newSeller = $seller ? $ctx->user['uid'] : ($nextBranch['sellerId'] ?? (api_shipment_string($body['sellerId'] ?? null) ?: $oldSeller));
    $payload = ['updatedAt'=>$ctx->now()];
    if ($nextId !== '') $payload = array_merge($payload, ['clientId'=>$nextId,'clientBranchId'=>$nextId,'clientAccountId'=>$nextBranch['accountId'],'clientBranchName'=>$nextBranch['branchName']]);
    foreach (['code','eta','status','description'] as $field) if (api_shipment_truthy($body[$field] ?? null)) $payload[$field] = $body[$field];
    foreach (['photos','documents'] as $field) if (is_array($body[$field] ?? null)) $payload[$field] = $body[$field];
    if ($newSeller !== null && $newSeller !== '') $payload['sellerId'] = $newSeller;
    $ctx->db->set('shipments/'.$id, $payload, true);
    $ctx->json(['id'=>$id]);
}
