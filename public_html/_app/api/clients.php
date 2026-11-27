<?php
declare(strict_types=1);

function api_client_string(mixed $value): string { return is_string($value) ? trim($value) : ''; }
function api_client_pick(mixed ...$values): string {
    foreach ($values as $value) if (($text = api_client_string($value)) !== '') return $text;
    return '';
}
function api_client_seller(mixed $value): ?string { $text = api_client_string($value); return $text !== '' ? $text : null; }
function api_client_cnpj(mixed $value): string { return (string)preg_replace('/\D/', '', api_client_string($value)); }
function api_client_normalize(string $id, array $data): array {
    $responsavel = api_client_pick($data['responsavel'] ?? null, $data['responsavel_nome'] ?? null, $data['name'] ?? null);
    $company = api_client_pick($data['razaoSocial'] ?? null, $data['razao_social'] ?? null, $data['company'] ?? null);
    $address = api_client_pick($data['endereco'] ?? null, $data['city'] ?? null);
    $phone = api_client_pick($data['telefone'] ?? null, $data['phone'] ?? null);
    $state = api_client_pick($data['state'] ?? null, $data['uf'] ?? null);
    $account = api_client_pick($data['accountId'] ?? null, $data['uid'] ?? null);
    if ($account === '') $account = $id;
    return array_merge(['id'=>$id], $data, [
        'responsavel'=>$responsavel, 'razaoSocial'=>$company, 'endereco'=>$address, 'telefone'=>$phone,
        'name'=>$responsavel, 'company'=>$company, 'phone'=>$phone,
        'city'=>api_client_pick($data['city'] ?? null, $data['endereco'] ?? null), 'state'=>$state, 'uf'=>$state,
        'accountId'=>$account,
        'branchName'=>api_client_pick($data['branchName'] ?? null, $data['filialNome'] ?? null, $data['razaoSocial'] ?? null, $data['company'] ?? null) ?: 'Matriz',
        'isMainBranch'=>(bool)($data['isMainBranch'] ?? ($id === $account || api_client_string($data['uid'] ?? null) === $account)),
    ]);
}
function api_client_legacy(string $id, array $data): array {
    // Preserve the complete legacy record, including seller assignment and fields
    // added by later deployments. Normalization is read-only and never migrates it.
    return api_client_normalize($id, array_replace(['cnpj'=>'','email'=>'','notes'=>'','status'=>'Ativo'], $data));
}
function api_client_has_identity(array $data): bool {
    foreach (['uid','accountId','sellerId','responsavel','responsavel_nome','name','razaoSocial','razao_social','company','cnpj','email','telefone','phone','endereco','city','branchName','filialNome'] as $field) {
        if (api_client_string($data[$field] ?? null) !== '') return true;
    }
    return false;
}
function api_client_record(ApiContext $ctx, string $id, mixed $db=null): ?array {
    $db ??= $ctx->db;
    $legacy = $db->get('partners/'.$id);
    $current = $db->get('clients/'.$id);
    if ($legacy === null && $current === null) return null;
    $data = array_replace($legacy ?? [], $current ?? []);
    return $legacy !== null ? api_client_legacy($id, $data) : api_client_normalize($id, $data);
}
function api_client_records_by_id(ApiContext $ctx, array $ids, bool $normalize=true): array {
    $records = [];
    foreach (array_chunk(array_values(array_unique($ids)), 100) as $chunk) {
        $paths = [];
        foreach ($chunk as $id) { $paths[] = 'partners/'.$id; $paths[] = 'clients/'.$id; }
        $rows = method_exists($ctx->db, 'getAll') ? $ctx->db->getAll($paths) : array_map(fn(string $path): ?array => $ctx->db->get($path), $paths);
        foreach ($chunk as $index=>$id) {
            $id = (string)$id;
            $legacy = $rows[$index*2] ?? null;
            $current = $rows[$index*2+1] ?? null;
            if ($legacy === null && $current === null) continue;
            $data = array_replace($legacy ?? [], $current ?? []);
            $records[$id] = $normalize ? ($legacy !== null ? api_client_legacy($id, $data) : api_client_normalize($id, $data)) : $data;
        }
    }
    return $records;
}
function api_client_storage_paths(ApiContext $ctx, string $id): array {
    $paths = [];
    foreach (['clients','partners'] as $collection) if ($ctx->db->get($collection.'/'.$id) !== null) $paths[] = $collection.'/'.$id;
    return $paths;
}
function api_client_storage_path(ApiContext $ctx, string $id): string {
    return api_client_storage_paths($ctx, $id)[0] ?? 'clients/'.$id;
}
function api_client_staff_records(ApiContext $ctx, ?string $sellerId=null): array {
    $byId = [];
    $filters = $sellerId !== null && $sellerId !== '' ? [['sellerId','==',$sellerId]] : [];
    // Unordered queries include records lacking createdAt. Firestore orderBy
    // silently omits those records even when the query succeeds.
    foreach (['partners','clients'] as $collection) foreach ($ctx->db->list($collection, $filters, null, 'ASCENDING', 0) as $data) $byId[(string)$data['id']][$collection] = $data;
    if ($sellerId !== null && $sellerId !== '') {
        // A modern row assigned elsewhere takes precedence over a stale legacy
        // assignment. Batch reads avoid one network request per counterpart.
        return array_values(array_filter(api_client_records_by_id($ctx, array_keys($byId)), static fn(array $record): bool => api_client_seller($record['sellerId'] ?? null) === $sellerId));
    }
    $items = [];
    foreach ($byId as $id=>$sources) {
        $id = (string)$id;
        // An old bootstrap could leave a completely blank partners shell.
        // Keep it stored and directly addressable, but do not invent an active
        // customer for it in staff lists. Identified legacy customers remain.
        if (!isset($sources['clients']) && !api_client_has_identity($sources['partners'] ?? [])) continue;
        $data = array_replace($sources['partners'] ?? [], $sources['clients'] ?? []);
        $items[] = isset($sources['partners']) ? api_client_legacy($id, $data) : api_client_normalize($id, $data);
    }
    return $items;
}
function api_client_branches(ApiContext $ctx, string $uid): array {
    $ids = [$uid=>true];
    foreach (['partners','clients'] as $collection) foreach (['accountId','uid'] as $field) {
        foreach ($ctx->db->list($collection, [[$field,'==',$uid]], null, 'ASCENDING', 0) as $data) $ids[(string)$data['id']] = true;
    }
    $items = [];
    foreach (api_client_records_by_id($ctx, array_keys($ids)) as $record) if ($record['accountId'] === $uid) $items[] = $record;
    usort($items, static fn(array $a, array $b): int => ((int)($b['id'] === $uid) <=> (int)($a['id'] === $uid)) ?: (((int)$b['isMainBranch'] <=> (int)$a['isMainBranch']) ?: strnatcasecmp((string)$a['branchName'], (string)$b['branchName'])));
    return $items;
}
function api_client_main_branch(ApiContext $ctx, string $accountId, ?array $branches=null): ?array {
    $branches ??= api_client_branches($ctx, $accountId);
    foreach ($branches as $branch) if ($branch['id'] === $accountId) return $branch;
    $raw = api_client_records_by_id($ctx, array_column($branches, 'id'), false);
    $explicit = [];
    $legacy = [];
    foreach ($branches as $branch) {
        $data = $raw[$branch['id']] ?? [];
        if (($data['isMainBranch'] ?? null) === true) $explicit[] = $branch;
        elseif (!array_key_exists('isMainBranch', $data) && api_client_string($data['uid'] ?? null) === $accountId) $legacy[] = $branch;
    }
    if (count($explicit) === 1) return $explicit[0];
    if (count($explicit) > 1) return null;
    return count($legacy) === 1 ? $legacy[0] : null;
}
function api_client_branch_aliases(ApiContext $ctx, array $branch): array {
    $id = (string)$branch['id'];
    $accountId = (string)$branch['accountId'];
    $aliases = [$id];
    if ($id !== $accountId) {
        $main = api_client_main_branch($ctx, $accountId);
        if ($main !== null && $main['id'] === $id) $aliases[] = $accountId;
    }
    return array_values(array_unique($aliases));
}
function api_client_limit(mixed $raw, int $default): int {
    return is_numeric($raw) ? min(max((int)$raw, 1), 1000) : $default;
}
function api_client_time(mixed $date): int {
    if ($date instanceof DateTimeInterface) return $date->getTimestamp();
    return is_string($date) ? (strtotime($date) ?: 0) : 0;
}
function api_client_missing_index(Throwable $error): bool {
    return $error->getCode() === 9 || str_contains(strtolower($error->getMessage()), 'requires an index') || str_contains($error->getMessage(), 'FAILED_PRECONDITION');
}
function api_client_delete_query(ApiContext $ctx, string $collection, array $filters): void {
    do {
        $items = $ctx->db->list($collection, $filters, null, 'ASCENDING', 200);
        if (!$items) return;
        $ctx->db->batch(array_map(static fn(array $item): array => ['type'=>'delete','path'=>$collection.'/'.$item['id']], $items));
    } while (count($items) === 200);
}
function api_client_delete_paths(ApiContext $ctx, array $paths): void {
    foreach (array_chunk(array_values(array_unique($paths)), 400) as $chunk) $ctx->db->batch(array_map(static fn(string $path): array => ['type'=>'delete','path'=>$path], $chunk));
}
function api_client_index_id(string $accountId, string $digits): string { return $accountId.'__'.$digits; }

function api_client_branch_write(ApiContext $ctx, ?string $id): never {
    $ctx->requireRole(['client']);
    $uid = $ctx->user['uid'];
    $body = $ctx->body;
    $patch = $id !== null;
    $existing = $patch ? api_client_record($ctx, $id) : null;
    $storagePath = $patch ? api_client_storage_path($ctx, $id) : null;
    if ($patch && ($existing === null || api_client_normalize($id, $existing)['accountId'] !== $uid)) throw new ApiError('Not found', 404);
    $fields = [
        'branchName'=>api_client_pick($body['branchName'] ?? null, $body['nomeFilial'] ?? null),
        'razaoSocial'=>api_client_pick($body['razaoSocial'] ?? null, $body['company'] ?? null),
        'responsavel'=>api_client_pick($body['responsavel'] ?? null, $body['name'] ?? null),
        'telefone'=>api_client_pick($body['telefone'] ?? null, $body['phone'] ?? null),
        'city'=>api_client_string($body['city'] ?? null), 'state'=>api_client_pick($body['state'] ?? null, $body['uf'] ?? null),
        'endereco'=>$patch ? api_client_string($body['endereco'] ?? null) : api_client_pick($body['endereco'] ?? null, $body['city'] ?? null),
        'cnpj'=>api_client_string($body['cnpj'] ?? null), 'status'=>api_client_string($body['status'] ?? null),
    ];
    $hasNotes = is_string($body['notes'] ?? null);
    if ($patch) {
        if (!array_filter($fields, static fn(string $value): bool => $value !== '') && !$hasNotes) throw new ApiError('No fields to update', 400);
    } elseif ($fields['branchName'] === '' || $fields['cnpj'] === '' || $fields['city'] === '' || $fields['state'] === '') {
        throw new ApiError('branchName, cnpj, city and state are required', 400);
    }
    $branches = (!$patch || $fields['cnpj'] !== '') ? api_client_branches($ctx, $uid) : [];
    $digits = api_client_cnpj($fields['cnpj']);
    if ($digits !== '') foreach ($branches as $branch) {
        if ((!$patch || $branch['id'] !== $id) && api_client_cnpj($branch['cnpj'] ?? null) === $digits) throw new ApiError('Branch with this CNPJ already exists', 409);
    }
    $now = $ctx->now();
    if ($patch) {
        $payload = ['updatedAt'=>$now];
        foreach ($fields as $field=>$value) if ($value !== '') $payload[$field] = $value;
        foreach (['razaoSocial'=>'company','responsavel'=>'name','telefone'=>'phone','state'=>'uf'] as $from=>$to) if (isset($payload[$from])) $payload[$to] = $payload[$from];
        if ($hasNotes) $payload['notes'] = $body['notes'];
    } else {
        $id = $ctx->id();
        $template = $branches[0] ?? [];
        $payload = [
            'accountId'=>$uid, 'branchName'=>$fields['branchName'], 'isMainBranch'=>false,
            'responsavel'=>$fields['responsavel'] ?: api_client_string($template['responsavel'] ?? null),
            'razaoSocial'=>$fields['razaoSocial'] ?: api_client_string($template['razaoSocial'] ?? null),
            'cnpj'=>$fields['cnpj'], 'endereco'=>$fields['endereco'] ?: $fields['city'],
            'telefone'=>$fields['telefone'] ?: api_client_string($template['telefone'] ?? null),
            'email'=>api_client_string($template['email'] ?? null) ?: ($ctx->user['email'] ?? ''),
            'sellerId'=>api_client_seller($template['sellerId'] ?? null),
            'notes'=>api_client_string($body['notes'] ?? null) ?: api_client_string($template['notes'] ?? null),
            'status'=>$fields['status'] ?: (api_client_string($template['status'] ?? null) ?: 'Ativo'),
            'name'=>$fields['responsavel'] ?: api_client_string($template['name'] ?? null),
            'company'=>$fields['razaoSocial'] ?: api_client_string($template['company'] ?? null),
            'phone'=>$fields['telefone'] ?: api_client_string($template['phone'] ?? null),
            'city'=>$fields['city'], 'state'=>$fields['state'], 'uf'=>$fields['state'], 'createdAt'=>$now, 'updatedAt'=>$now,
        ];
    }
    if (!$patch || $fields['cnpj'] !== '') {
        $ctx->db->transaction(function ($db) use ($ctx, $id, $uid, $digits, $patch, $payload, $now, $storagePath): void {
            $oldDigits = '';
            if ($patch) {
                $current = api_client_record($ctx, $id, $db);
                if ($current === null || api_client_normalize($id, $current)['accountId'] !== $uid) throw new ApiError('Not found', 404);
                $oldDigits = api_client_cnpj($current['cnpj'] ?? null);
            }
            $indexPath = 'client_branch_cnpj_index/'.api_client_index_id($uid, $digits);
            $index = $digits !== '' ? $db->get($indexPath) : null;
            $takenId = api_client_string($index['branchId'] ?? null);
            if ($takenId !== '' && $takenId !== $id) {
                $taken = api_client_record($ctx, $takenId, $db);
                if ($taken !== null && api_client_pick($taken['accountId'] ?? null, $taken['uid'] ?? null, $takenId) === $uid) throw new ApiError('Branch with this CNPJ already exists', 409);
            }
            if ($digits !== '') $db->set($indexPath, ['accountId'=>$uid,'branchId'=>$id,'cnpjDigits'=>$digits,'createdAt'=>api_client_string($index['createdAt'] ?? null) ?: $now,'updatedAt'=>$now], true);
            if ($patch && $oldDigits !== '' && $oldDigits !== $digits) $db->delete('client_branch_cnpj_index/'.api_client_index_id($uid, $oldDigits));
            $db->set($storagePath ?? 'clients/'.$id, $payload, true);
        });
    } else $ctx->db->set($storagePath ?? 'clients/'.$id, $payload, true);
    $ctx->json($patch ? ['id'=>$id] : api_client_normalize($id, $payload), $patch ? 200 : 201);
}

function api_client_manual(ApiContext $ctx): never {
    $ctx->requireRole(['admin','seller']);
    $body = $ctx->body;
    $responsavel = api_client_pick($body['responsavel'] ?? null, $body['name'] ?? null);
    $company = api_client_pick($body['razaoSocial'] ?? null, $body['company'] ?? null);
    $phone = api_client_pick($body['telefone'] ?? null, $body['phone'] ?? null);
    $address = api_client_pick($body['endereco'] ?? null, $body['city'] ?? null);
    $cnpj = api_client_string($body['cnpj'] ?? null);
    $email = api_client_string($body['email'] ?? null);
    if ($responsavel === '' || $company === '' || $phone === '' || $address === '' || $cnpj === '' || $email === '') throw new ApiError('responsavel, email, razaoSocial, cnpj, endereco and telefone are required', 400);
    $user = null;
    try { $user = $ctx->auth->getUserByEmail($email); }
    catch (Throwable $error) {
        if ($error->getCode() !== 404 && !str_contains($error->getMessage(), 'USER_NOT_FOUND') && !str_contains($error->getMessage(), 'user-not-found') && !str_contains($error->getMessage(), 'EMAIL_NOT_FOUND')) throw $error;
    }
    if (!$user) $user = $ctx->auth->createUser(['email'=>$email,'displayName'=>$responsavel,'password'=>bin2hex(random_bytes(16))]);
    $uid = (string)($user['uid'] ?? $user['localId'] ?? '');
    if ($uid === '') throw new ApiError('Failed to create client account', 502);
    $claims = is_array($user['customClaims'] ?? null) ? $user['customClaims'] : [];
    // An internal account must never be demoted or have its reset link exposed by client creation.
    if (in_array($claims['role'] ?? null, ['admin','seller'], true) || $ctx->db->get('admins/'.$uid) !== null || $ctx->db->get('sellers/'.$uid) !== null) throw new ApiError('E-mail já pertence a um usuário interno.', 409);
    $existing = api_client_record($ctx, $uid) ?? (api_client_branches($ctx, $uid)[0] ?? null);
    $recordId = (string)($existing['id'] ?? $uid);
    $existingSeller = api_client_seller($existing['sellerId'] ?? null);
    if ($ctx->user['role'] === 'seller' && $existingSeller !== null && $existingSeller !== $ctx->user['uid']) throw new ApiError('Forbidden', 403);
    $seller = $ctx->user['role'] === 'seller' ? $ctx->user['uid'] : (api_client_seller($body['sellerId'] ?? null) ?? $existingSeller);
    $account = api_client_pick($existing['accountId'] ?? null, $existing['uid'] ?? null) ?: $uid;
    $payload = [
        'responsavel'=>$responsavel,'razaoSocial'=>$company,'cnpj'=>$cnpj,'endereco'=>$address,'telefone'=>$phone,'email'=>$email,
        'sellerId'=>$seller,'accountId'=>$account,'branchName'=>api_client_pick($body['branchName'] ?? null, $existing['branchName'] ?? null) ?: 'Matriz',
        'isMainBranch'=>true,'notes'=>$body['notes'] ?? '','status'=>$body['status'] ?? 'Ativo',
        'name'=>$responsavel,'company'=>$company,'phone'=>$phone,'city'=>api_client_string($body['city'] ?? null) ?: $address,
        $existing !== null ? 'updatedAt' : 'createdAt'=>$ctx->now(),
    ];
    $ctx->db->set(api_client_storage_path($ctx, $recordId), $payload, true);
    $ctx->auth->setClaims($uid, array_merge($claims, ['role'=>'client']));
    $origin = rtrim((string)($ctx->config['public_base_url'] ?? ''), '/');
    if ($origin === '') {
        $host = (string)($_SERVER['HTTP_HOST'] ?? '');
        if (preg_match('/^[a-z0-9.\-]+(?::\d+)?$/i', $host)) $origin = (function_exists('is_https') && is_https() ? 'https://' : 'http://').$host;
    }
    try { $link = $ctx->auth->generatePasswordResetLink($email, $origin !== '' ? $origin.'/login/cliente' : null); }
    catch (Throwable) { $link = $ctx->auth->generatePasswordResetLink($email, null); }
    $ctx->json(['id'=>$recordId,'passwordLink'=>$link], 201);
}

function api_clients(ApiContext $ctx): bool {
    if ($ctx->path === '/api/clients/manual' && $ctx->method === 'POST') api_client_manual($ctx);
    if ($ctx->path === '/api/clients/me/branches') {
        if ($ctx->method === 'POST') api_client_branch_write($ctx, null);
        if ($ctx->method === 'GET') {
            $ctx->requireRole(['client']);
            $uid = $ctx->user['uid'];
            $items = api_client_branches($ctx, $uid);
            $ctx->json(['accountId'=>$uid,'items'=>$items]);
        }
        return false;
    }
    if (preg_match('~^/api/clients/me/branches/([^/]+)$~', $ctx->path, $branch) && $ctx->method === 'PATCH') api_client_branch_write($ctx, $branch[1]);
    if ($ctx->path === '/api/clients/me' && $ctx->method === 'GET') {
        $ctx->requireRole(['client']);
        $uid = $ctx->user['uid'];
        $branches = api_client_branches($ctx, $uid);
        if ($branches) {
            $requested = api_client_string($ctx->query['branchId'] ?? null);
            $selected = $requested === '' ? (api_client_main_branch($ctx, $uid, $branches) ?? $branches[0]) : null;
            if ($requested !== '') foreach ($branches as $branch) if ($branch['id'] === $requested) { $selected = $branch; break; }
            if ($selected === null) throw new ApiError('Not found', 404);
            $ctx->json($selected);
        }
        throw new ApiError('Not found', 404);
    }
    if ($ctx->path === '/api/clients') {
        if ($ctx->method === 'GET') {
            $ctx->requireRole(['admin','seller']);
            $seller = $ctx->user['role'] === 'seller' ? $ctx->user['uid'] : api_client_string($ctx->query['sellerId'] ?? null);
            $limit = api_client_limit($ctx->query['limit'] ?? null, $ctx->user['role'] === 'admin' ? 500 : 100);
            $items = api_client_staff_records($ctx, $seller !== '' ? $seller : null);
            usort($items, static fn(array $a, array $b): int => api_client_time($b['createdAt'] ?? null) <=> api_client_time($a['createdAt'] ?? null));
            $ctx->json(['items'=>array_slice($items, 0, $limit)]);
        }
        if ($ctx->method === 'POST') {
            $ctx->requireRole(['admin','seller']);
            $body = $ctx->body;
            $id = api_client_string($body['uid'] ?? null);
            $name = api_client_pick($body['responsavel'] ?? null, $body['name'] ?? null);
            $company = api_client_pick($body['razaoSocial'] ?? null, $body['company'] ?? null);
            $phone = api_client_pick($body['telefone'] ?? null, $body['phone'] ?? null);
            $address = api_client_pick($body['endereco'] ?? null, $body['city'] ?? null);
            $cnpj = api_client_string($body['cnpj'] ?? null);
            $email = api_client_string($body['email'] ?? null);
            if ($id === '' || in_array($id, ['.','..'], true) || str_contains($id, '/') || $email === '' || $name === '' || $company === '' || $phone === '' || $address === '' || $cnpj === '') throw new ApiError('uid, email, responsavel, razaoSocial, cnpj, endereco and telefone are required', 400);
            $existing = api_client_record($ctx, $id);
            $oldSeller = api_client_seller($existing['sellerId'] ?? null);
            if ($ctx->user['role'] === 'seller' && $oldSeller !== null && $oldSeller !== $ctx->user['uid']) throw new ApiError('Forbidden', 403);
            $oldAccount = api_client_pick($existing['accountId'] ?? null, $existing['uid'] ?? null);
            $account = $ctx->user['role'] === 'admin' ? (api_client_pick($body['accountId'] ?? null, $oldAccount) ?: $id) : ($oldAccount ?: $id);
            $payload = [
                'responsavel'=>$name,'razaoSocial'=>$company,'cnpj'=>$cnpj,'endereco'=>$address,'telefone'=>$phone,'email'=>$email,
                'sellerId'=>$ctx->user['role'] === 'seller' ? $ctx->user['uid'] : (api_client_seller($body['sellerId'] ?? null) ?? $oldSeller),
                'accountId'=>$account,'branchName'=>api_client_pick($body['branchName'] ?? null, $existing['branchName'] ?? null) ?: ($account === $id ? 'Matriz' : $company),
                'isMainBranch'=>$account === $id,'notes'=>$body['notes'] ?? '','status'=>$body['status'] ?? 'Ativo',
                'name'=>$name,'company'=>$company,'phone'=>$phone,'city'=>api_client_string($body['city'] ?? null) ?: $address,
                $existing !== null ? 'updatedAt' : 'createdAt'=>$ctx->now(),
            ];
            $ctx->db->set(api_client_storage_path($ctx, $id), $payload, true);
            $ctx->json(['id'=>$id], 201);
        }
        return false;
    }
    if (!preg_match('~^/api/clients/([^/]+)$~', $ctx->path, $match)) return false;
    $id = $match[1];
    if (!in_array($ctx->method, ['GET','PATCH','DELETE'], true)) return false;
    $ctx->requireRole($ctx->method === 'GET' ? ['admin','seller','client'] : ['admin','seller']);
    $existing = api_client_record($ctx, $id);
    $role = $ctx->user['role'];
    $uid = $ctx->user['uid'];
    if ($ctx->method === 'GET') {
        if ($existing !== null) {
            $data = api_client_normalize($id, $existing);
            if ($role === 'seller' && api_client_seller($data['sellerId'] ?? null) !== $uid) throw new ApiError('Not found', 404);
            if ($role === 'client' && $data['accountId'] !== $uid) throw new ApiError('Forbidden', 403);
            $ctx->json($data);
        }
        if ($role === 'seller') throw new ApiError('Not found', 404);
        if ($role === 'client' && $uid !== $id) throw new ApiError('Forbidden', 403);
        $legacy = $ctx->db->get('partners/'.$id);
        if ($legacy === null) throw new ApiError('Not found', 404);
        $ctx->json(api_client_legacy($id, $legacy));
    }
    if ($existing === null) throw new ApiError('Not found', 404);
    $data = api_client_normalize($id, $existing);
    $oldSeller = api_client_seller($data['sellerId'] ?? null);
    if ($role === 'seller' && $oldSeller !== $uid) throw new ApiError('Not found', 404);
    if ($ctx->method === 'PATCH') {
        $body = $ctx->body;
        $name = api_client_pick($body['responsavel'] ?? null, $body['name'] ?? null);
        $company = api_client_pick($body['razaoSocial'] ?? null, $body['company'] ?? null);
        $phone = api_client_pick($body['telefone'] ?? null, $body['phone'] ?? null);
        $address = api_client_pick($body['endereco'] ?? null, $body['city'] ?? null);
        $fields = ['responsavel'=>$name,'name'=>$name,'razaoSocial'=>$company,'company'=>$company,'telefone'=>$phone,'phone'=>$phone,'endereco'=>$address,'city'=>$address,'cnpj'=>api_client_string($body['cnpj'] ?? null),'email'=>api_client_string($body['email'] ?? null),'status'=>api_client_string($body['status'] ?? null),'branchName'=>api_client_string($body['branchName'] ?? null)];
        $payload = array_filter($fields, static fn(string $value): bool => $value !== '');
        if (is_string($body['notes'] ?? null)) $payload['notes'] = $body['notes'];
        $payload['accountId'] = $role === 'admin' ? (api_client_pick($body['accountId'] ?? null, $data['accountId']) ?: $id) : $data['accountId'];
        if ($role === 'admin') $payload['sellerId'] = api_client_seller($body['sellerId'] ?? null) ?? $oldSeller;
        $payload['updatedAt'] = $ctx->now();
        $ctx->db->set(api_client_storage_path($ctx, $id), $payload, true);
        $ctx->json(['id'=>$id]);
    }
    $account = api_client_pick($data['accountId'] ?? null, $id) ?: $id;
    $branches = [];
    foreach (api_client_branches($ctx, $account) as $branch) $branches[(string)$branch['id']] = $branch;
    $branches[$id] ??= $existing;
    if ($role === 'seller') foreach ($branches as $branch) if (api_client_seller($branch['sellerId'] ?? null) !== $uid) throw new ApiError('Not found', 404);
    $branchIds = array_map('strval', array_keys($branches));
    api_client_delete_query($ctx, 'shipments', [['clientAccountId','==',$account]]);
    $relationIds = array_values(array_unique(array_merge([$account], $branchIds)));
    foreach (array_chunk($relationIds, 30) as $chunk) {
        api_client_delete_query($ctx, 'shipments', [['clientId','in',$chunk]]);
        api_client_delete_query($ctx, 'shipments', [['clientBranchId','in',$chunk]]);
        api_client_delete_query($ctx, 'documents', [['clientId','in',$chunk]]);
    }
    $indexPaths = [];
    foreach ($branches as $branchId=>$branch) if (($digits = api_client_cnpj($branch['cnpj'] ?? null)) !== '') $indexPaths[] = 'client_branch_cnpj_index/'.api_client_index_id($account, $digits);
    api_client_delete_paths($ctx, $indexPaths);
    $branchPaths = [];
    foreach ($branchIds as $branchId) $branchPaths = array_merge($branchPaths, api_client_storage_paths($ctx, $branchId));
    api_client_delete_paths($ctx, $branchPaths);
    try { $ctx->auth->deleteUser($account); }
    catch (Throwable $error) { if ($error->getCode() !== 404 && !str_contains($error->getMessage(), 'USER_NOT_FOUND') && !str_contains($error->getMessage(), 'user-not-found')) error_log('Client auth cleanup failed: '.$error->getMessage()); }
    $ctx->json([], 204);
}
