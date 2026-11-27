<?php
declare(strict_types=1);

function api_invites_links(string $token): array
{
    global $config;
    $configured = $config['invite_base_urls'] ?? (getenv('MEGABOX_INVITE_BASE_URLS') ?: getenv('INVITE_BASE_URLS') ?: getenv('INVITE_BASE_URL') ?: '');
    $bases = is_array($configured) ? $configured : explode(',', (string)$configured);
    $bases = array_values(array_unique(array_filter(array_map(static fn($base): string => rtrim(trim((string)$base), '/'), $bases))));
    $host = trim(explode(',', (string)($_SERVER['HTTP_X_FORWARDED_HOST'] ?? $_SERVER['HTTP_HOST'] ?? ''))[0]);
    $protocol = trim(explode(',', (string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' ? 'https' : 'http')))[0]);
    $origin = in_array($protocol, ['http', 'https'], true) && preg_match('/^[a-z0-9.\[\]:-]+$/i', $host) ? $protocol . '://' . $host : '';
    if (!$bases && $origin !== '') $bases = [$origin];
    if ($origin !== '' && $bases) {
        $matching = array_filter($bases, static fn(string $base): bool => strtolower((string)parse_url($base, PHP_URL_HOST)) . (parse_url($base, PHP_URL_PORT) ? ':' . parse_url($base, PHP_URL_PORT) : '') === strtolower($host));
        if ($matching) {
            $preferred = array_values($matching)[0];
            $bases = array_values(array_unique(array_merge([$preferred], $bases)));
        }
    }
    return array_values(array_map(static fn(string $base): string => $base . '/cadastro/cliente?token=' . rawurlencode($token), $bases));
}

function api_invites_lookup(ApiContext $ctx, string $token, mixed $db = null): array
{
    $found = ($db ?? $ctx->db)->list('invites', [['token', '==', $token]], null, 'ASCENDING', 1);
    if (!$found) throw new ApiError('Invite not found', 404);
    return $found[0];
}

function api_invites_date(mixed $value): ?DateTimeImmutable
{
    if ($value instanceof DateTimeInterface) return DateTimeImmutable::createFromInterface($value);
    if (!is_string($value) || $value === '') return null;
    try { return new DateTimeImmutable($value); } catch (Throwable) { return null; }
}

function api_invites_expired(array $invite): bool
{
    $expires = api_invites_date($invite['expiresAt'] ?? null);
    return $expires !== null && $expires->getTimestamp() < time();
}

function api_invites_public(mixed $value): mixed
{
    if ($value instanceof DateTimeInterface) return DateTimeImmutable::createFromInterface($value)->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s.v\Z');
    if (is_array($value)) return array_map('api_invites_public', $value);
    return $value;
}

function api_invites(ApiContext $ctx): bool
{
    if (!preg_match('~^/api/invites(?:/([^/]+))?$~', $ctx->path, $match)) return false;
    $action = $match[1] ?? '';
    $body = $ctx->body;

    if ($ctx->method === 'POST' && $action === 'open') {
        $token = is_string($body['token'] ?? null) ? $body['token'] : '';
        if ($token === '') throw new ApiError('token is required', 400);
        $invite = api_invites_lookup($ctx, $token);
        if (!empty($invite['status']) && $invite['status'] !== 'active') $ctx->json(['ok' => true, 'status' => $invite['status']]);
        $now = $ctx->now();
        if (api_invites_expired($invite)) {
            $ctx->db->set('invites/' . $invite['id'], ['status' => 'expired', 'expiredAt' => $now, 'updatedAt' => $now], true);
            throw new ApiError('Invite expired', 410);
        }
        if (empty($invite['openedAt'])) $ctx->db->set('invites/' . $invite['id'], ['openedAt' => $now, 'updatedAt' => $now], true);
        $ctx->json(['ok' => true, 'status' => 'active']);
    }

    if ($ctx->method === 'POST' && $action === 'accept') {
        $ctx->requireAuth();
        api_registration_accept($ctx, false);
    }

    $ctx->requireRole(['admin', 'seller']);
    $user = $ctx->user;
    if ($ctx->method === 'GET' && $action === '') {
        $sellerId = ($user['role'] ?? '') === 'seller' ? $user['uid'] : (trim((string)($ctx->query['sellerId'] ?? '')) ?: null);
        $items = [];
        if ($sellerId !== null) {
            $documents = array_merge($ctx->db->list('invites', [['sellerId', '==', $sellerId]], null, 'ASCENDING', 100), $ctx->db->list('invites', [['createdBy', '==', $sellerId]], null, 'ASCENDING', 100));
        } else $documents = $ctx->db->list('invites', [], null, 'ASCENDING', 200);
        foreach ($documents as $document) $items[$document['id']] = $document;
        $items = array_values($items);
        usort($items, static fn(array $a, array $b): int => (strtotime((string)($b['createdAt'] ?? '')) ?: 0) <=> (strtotime((string)($a['createdAt'] ?? '')) ?: 0));
        $items = array_map(static function (array $item): array {
            $links = !empty($item['token']) ? api_invites_links((string)$item['token']) : [];
            return api_invites_public(array_replace($item, ['link' => $links[0] ?? null, 'links' => $links]));
        }, array_slice($items, 0, 50));
        $ctx->json(['items' => $items]);
    }

    if ($ctx->method === 'POST' && $action === '') {
        $token = bin2hex(random_bytes(24));
        $hours = is_numeric($body['expiresInHours'] ?? 48) ? (float)($body['expiresInHours'] ?? 48) : 48.0;
        if (!is_finite($hours) || $hours <= 0 || $hours > 87600) throw new ApiError('Invalid invite expiration', 400);
        $now = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $expires = $now->modify('+' . (int)round($hours * 3600) . ' seconds');
        $responsavel = $body['responsavel'] ?? $body['name'] ?? '';
        $razaoSocial = $body['razaoSocial'] ?? $body['company'] ?? '';
        $telefone = $body['telefone'] ?? $body['phone'] ?? '';
        $endereco = $body['endereco'] ?? $body['city'] ?? '';
        $sellerId = ($user['role'] ?? '') === 'seller' ? $user['uid'] : (is_string($body['sellerId'] ?? null) && trim($body['sellerId']) !== '' ? trim($body['sellerId']) : null);
        $expiresAt = $expires->format('Y-m-d\TH:i:s.v\Z');
        $item = $ctx->db->create('invites', [
            'email' => $body['email'] ?? '', 'responsavel' => $responsavel, 'razaoSocial' => $razaoSocial,
            'cnpj' => $body['cnpj'] ?? '', 'endereco' => $endereco, 'telefone' => $telefone,
            'name' => $responsavel, 'company' => $razaoSocial, 'city' => $endereco, 'phone' => $telefone,
            'notes' => $body['notes'] ?? '', 'token' => $token, 'role' => 'client', 'status' => 'active',
            'sellerId' => $sellerId, 'createdBy' => $user['uid'], 'createdAt' => $ctx->now(),
            'expiresAt' => $expiresAt, 'openedAt' => null, 'purgeAt' => $expires->modify('+24 hours'),
        ]);
        $links = api_invites_links($token);
        $ctx->json(['id' => $item['id'], 'token' => $token, 'expiresAt' => $expiresAt, 'link' => $links[0] ?? null, 'links' => $links], 201);
    }

    if ($ctx->method === 'POST' && $action === 'link') {
        $token = is_string($body['token'] ?? null) ? $body['token'] : '';
        if ($token === '') throw new ApiError('token is required', 400);
        $invite = api_invites_lookup($ctx, $token);
        $owner = $invite['sellerId'] ?? $invite['createdBy'] ?? null;
        if (($user['role'] ?? '') !== 'admin' && (!$owner || $owner !== $user['uid'])) throw new ApiError('Invite not found', 404);
        $links = api_invites_links($token);
        $ctx->json(['link' => $links[0] ?? null, 'links' => $links]);
    }

    if ($ctx->method === 'DELETE' && $action !== '') {
        $id = rawurldecode($action);
        $invite = $ctx->db->get('invites/' . $id);
        if ($invite === null) throw new ApiError('Invite not found', 404);
        $owner = $invite['sellerId'] ?? $invite['createdBy'] ?? null;
        if (($user['role'] ?? '') !== 'admin' && (!$owner || $owner !== $user['uid'])) throw new ApiError('Invite not found', 404);
        $ctx->db->delete('invites/' . $id);
        $ctx->json([], 204);
    }
    return false;
}

/** Run from the hosting scheduler every 30 minutes; keeps the original 24-hour retention. */
function api_cleanup_invites(ApiContext $ctx): int
{
    $now = new DateTimeImmutable('now', new DateTimeZone('UTC'));
    $threshold = $now->modify('-24 hours')->format('Y-m-d\TH:i:s.v\Z');
    $removed = 0;
    foreach ([['purgeAt', '<=', $now], ['usedAt', '<=', $threshold], ['expiresAt', '<=', $threshold]] as $filter) {
        do {
            $documents = $ctx->db->list('invites', [$filter], null, 'ASCENDING', 200);
            if (!$documents) break;
            $operations = array_map(static fn(array $document): array => ['type' => 'delete', 'path' => 'invites/' . $document['id']], $documents);
            $ctx->db->batch($operations);
            $removed += count($documents);
        } while (count($documents) === 200);
    }
    return $removed;
}
