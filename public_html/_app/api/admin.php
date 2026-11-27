<?php
declare(strict_types=1);

/** Identity and access routes, ported from the existing Firebase-backed API. */
function api_admin_normalize_role(mixed $role): string
{
    if ($role === 'partner') return 'client';
    return in_array($role, ['admin', 'seller', 'client'], true) ? $role : 'unknown';
}

function api_admin_map_user(array $user): array
{
    return [
        'uid' => (string)($user['uid'] ?? $user['localId'] ?? ''),
        'email' => (string)($user['email'] ?? ''),
        'displayName' => (string)($user['displayName'] ?? ''),
        'disabled' => (bool)($user['disabled'] ?? false),
        'role' => api_admin_normalize_role($user['customClaims']['role'] ?? null),
        'createdAt' => (string)($user['metadata']['creationTime'] ?? ''),
        'lastSignInAt' => (string)($user['metadata']['lastSignInTime'] ?? ''),
    ];
}

function api_admin_assign_role(ApiContext $ctx, string $uid, ?string $email, string $role, ?string $assignedBy = null): void
{
    $current = $ctx->auth->getUser($uid);
    $ctx->auth->setClaims($uid, array_replace($current['customClaims'] ?? [], ['role' => $role]));
    $now = $ctx->now();
    $profile = ['email' => $email ?? '', 'createdAt' => $now, 'updatedAt' => $now];
    if ($assignedBy !== null) $profile['createdBy'] = $assignedBy;
    if ($role === 'seller') {
        $ctx->db->set('sellers/' . $uid, $profile, true);
        $ctx->db->delete('admins/' . $uid);
    } elseif ($role === 'admin') {
        $ctx->db->set('admins/' . $uid, $profile, true);
        $ctx->db->delete('sellers/' . $uid);
    } else {
        $ctx->db->delete('sellers/' . $uid);
        $ctx->db->delete('admins/' . $uid);
    }
}

function api_admin_bootstrap_state(ApiContext $ctx, string $targetRole): string
{
    $user = $ctx->user;
    $role = api_admin_normalize_role($user['role'] ?? null);
    if ($role === $targetRole) return 'already-' . $targetRole;
    if ($role === 'client') return 'client-locked';
    if ($targetRole === 'seller' && $role === 'admin') return 'bootstrap-closed';
    $collection = $targetRole === 'admin' ? 'admins' : 'sellers';
    if ($ctx->db->get($collection . '/' . $user['uid']) !== null) return 'recoverable-' . $targetRole;
    return count($ctx->db->list($collection, [], null, 'ASCENDING', 1)) === 0 ? 'can-bootstrap' : 'bootstrap-closed';
}

function api_admin_ensure_role_change(ApiContext $ctx, array $target, string $nextRole): void
{
    if (($target['uid'] ?? '') === $ctx->user['uid'] && $nextRole !== 'admin') throw new ApiError('Cannot demote current admin', 400);
    if (api_admin_normalize_role($target['customClaims']['role'] ?? null) === 'admin' && $nextRole !== 'admin') {
        if (count($ctx->db->list('admins', [], null, 'ASCENDING', 1000)) <= 1) throw new ApiError('Cannot remove last admin', 400);
    }
}

function api_admin_identity(ApiContext $ctx, array $body): array
{
    $uid = is_string($body['uid'] ?? null) ? trim($body['uid']) : '';
    $email = is_string($body['email'] ?? null) ? trim($body['email']) : '';
    if ($uid !== '') return $ctx->auth->getUser($uid);
    if ($email !== '') return $ctx->auth->getUserByEmail($email);
    throw new ApiError('uid or email is required', 400);
}

function api_admin_parse_role(mixed $role): string
{
    if (!in_array($role, ['admin', 'seller', 'client'], true)) throw new ApiError('Invalid role', 400);
    return $role;
}

function api_admin(ApiContext $ctx): bool
{
    $path = $ctx->path;
    if (!preg_match('~^/api/(admin|seller)/(me|bootstrap|users(?:/[^/]+)?|role|clients)$~', $path, $match)) return false;
    $area = $match[1];
    $route = $match[2];
    $method = $ctx->method;

    // Keep /admin/clients available for the legacy identity-to-client assignment route.
    // Collection requests from the PHP panel are canonicalized before dispatch.
    if ($area === 'seller' && in_array($route, ['role', 'clients'], true)) return false;
    $ctx->requireAuth();
    $body = $ctx->body;

    if ($method === 'GET' && $route === 'me') {
        $state = api_admin_bootstrap_state($ctx, $area);
        $ctx->json(['uid' => $ctx->user['uid'], 'email' => $ctx->user['email'] ?? null, 'role' => $ctx->user['role'] ?? 'unknown', 'bootstrapState' => $state, 'canBootstrap' => !in_array($state, ['client-locked', 'bootstrap-closed'], true)]);
    }

    if ($method === 'POST' && $route === 'bootstrap') {
        $state = api_admin_bootstrap_state($ctx, $area);
        if (in_array($state, ['client-locked', 'bootstrap-closed'], true)) throw new ApiError('Forbidden', 403);
        $status = match ($state) {
            'already-' . $area => 'already-' . $area,
            'recoverable-' . $area => 'recovered-' . $area,
            default => 'first-' . $area,
        };
        if ($state === 'already-' . $area) {
            $ctx->db->set(($area === 'admin' ? 'admins/' : 'sellers/') . $ctx->user['uid'], ['email' => $ctx->user['email'] ?? '', 'createdAt' => $ctx->now(), 'updatedAt' => $ctx->now()], true);
        } else api_admin_assign_role($ctx, $ctx->user['uid'], $ctx->user['email'] ?? null, $area, $state === 'can-bootstrap' ? $ctx->user['uid'] : null);
        $ctx->json(['ok' => true, 'status' => $status]);
    }

    $ctx->requireRole(['admin']);

    if ($area === 'seller' && $route === 'users' && $method === 'GET') {
        $limit = max(1, min(500, (int)($ctx->query['limit'] ?? 200)));
        $profiles = $ctx->db->list('sellers', [], 'createdAt', 'DESCENDING', $limit);
        $sellers = array_map(static function (array $profile): array {
            $item = ['uid' => (string)($profile['id'] ?? ''), 'email' => (string)($profile['email'] ?? '')];
            foreach (['createdAt', 'updatedAt', 'createdBy'] as $key) if (is_string($profile[$key] ?? null)) $item[$key] = $profile[$key];
            return $item;
        }, $profiles);
        $ctx->json(['sellers' => $sellers]);
    }

    if ($area === 'admin' && $route === 'users' && $method === 'GET') {
        $limit = max(1, min(1000, (int)($ctx->query['limit'] ?? 200)));
        $pageToken = is_string($ctx->query['pageToken'] ?? null) ? $ctx->query['pageToken'] : null;
        $search = strtolower(trim((string)($ctx->query['search'] ?? '')));
        $listed = $ctx->auth->listUsers($limit, $pageToken);
        $users = array_map('api_admin_map_user', $listed['users'] ?? []);
        if ($search !== '') $users = array_values(array_filter($users, static fn(array $user): bool => str_contains(strtolower($user['email'] . ' ' . $user['displayName'] . ' ' . $user['uid'] . ' ' . $user['role']), $search)));
        $ctx->json(['users' => $users, 'nextPageToken' => $listed['pageToken'] ?? null]);
    }

    if ($area === 'admin' && $route === 'users' && $method === 'POST') {
        if (!is_string($body['email'] ?? null) || trim($body['email']) === '') throw new ApiError('email is required', 400);
        if (!is_string($body['password'] ?? null) || strlen($body['password']) < 6) throw new ApiError('password must have at least 6 chars', 400);
        $role = api_admin_parse_role($body['role'] ?? 'seller');
        $payload = ['email' => trim($body['email']), 'password' => $body['password'], 'disabled' => (bool)($body['disabled'] ?? false)];
        if (is_string($body['displayName'] ?? null)) $payload['displayName'] = $body['displayName'];
        $created = $ctx->auth->createUser($payload);
        api_admin_assign_role($ctx, $created['uid'], $created['email'] ?? $payload['email'], $role, $ctx->user['uid']);
        $ctx->json(api_admin_map_user($ctx->auth->getUser($created['uid'])), 201);
    }

    if ($area === 'admin' && str_starts_with($route, 'users/') && $method === 'PATCH') {
        $uid = rawurldecode(substr($route, 6));
        $current = $ctx->auth->getUser($uid);
        $role = array_key_exists('role', $body) ? api_admin_parse_role($body['role']) : null;
        if ($uid === $ctx->user['uid'] && ($body['disabled'] ?? null) === true) throw new ApiError('Cannot disable current admin', 400);
        if ($role !== null) api_admin_ensure_role_change($ctx, $current, $role);
        $update = [];
        if (is_string($body['email'] ?? null) && trim($body['email']) !== '') $update['email'] = trim($body['email']);
        if (is_string($body['password'] ?? null) && strlen($body['password']) >= 6) $update['password'] = $body['password'];
        if (is_string($body['displayName'] ?? null)) $update['displayName'] = $body['displayName'];
        if (is_bool($body['disabled'] ?? null)) $update['disabled'] = $body['disabled'];
        if ($update) $ctx->auth->updateUser($uid, $update);
        if ($role !== null) {
            $latest = $ctx->auth->getUser($uid);
            api_admin_assign_role($ctx, $uid, $latest['email'] ?? null, $role, $ctx->user['uid']);
        }
        $ctx->json(api_admin_map_user($ctx->auth->getUser($uid)));
    }

    if ($method === 'POST' && (($area === 'admin' && in_array($route, ['role', 'clients'], true)) || ($area === 'seller' && $route === 'users/role'))) {
        $role = $route === 'clients' ? 'client' : (array_key_exists('role', $body) ? api_admin_parse_role($body['role']) : null);
        if ($area === 'seller' && $role === null) throw new ApiError('Invalid role', 400);
        if ($role === null && !is_bool($body['disabled'] ?? null)) throw new ApiError('role or disabled is required', 400);
        $target = api_admin_identity($ctx, $body);
        $uid = $target['uid'];
        if ($uid === $ctx->user['uid'] && ($body['disabled'] ?? null) === true) throw new ApiError('Cannot disable current admin', 400);
        if ($role !== null) {
            api_admin_ensure_role_change($ctx, $target, $role);
            api_admin_assign_role($ctx, $uid, $target['email'] ?? null, $role, $ctx->user['uid']);
        }
        if (is_bool($body['disabled'] ?? null)) $ctx->auth->updateUser($uid, ['disabled' => $body['disabled']]);
        if ($area === 'seller') $ctx->json(['uid' => $uid, 'email' => $target['email'] ?? null, 'role' => $role]);
        $ctx->json(api_admin_map_user($ctx->auth->getUser($uid)));
    }
    return false;
}
