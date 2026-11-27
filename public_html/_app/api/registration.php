<?php
declare(strict_types=1);

function api_registration(ApiContext $ctx): bool
{
    if ($ctx->path !== '/api/auth/register' || $ctx->method !== 'POST') return false;
    $ctx->requireAuth();
    api_registration_accept($ctx, true);
}

/** Shared invite acceptance. A Firestore transaction preserves the single-use contract. */
function api_registration_accept(ApiContext $ctx, bool $registration): never
{
    // Opening a customer invitation must never demote an established internal
    // account or overwrite its data, even if a client bypasses the browser form.
    if (in_array($ctx->user['role'] ?? null, ['admin','seller'], true)) throw new ApiError('E-mail já pertence a um usuário interno.', 409);
    $body = $ctx->body;
    $token = is_string($body['token'] ?? null) ? $body['token'] : '';
    if ($token === '') throw new ApiError('token is required', 400);
    $result = $ctx->db->transaction(function ($db) use ($ctx, $body, $token, $registration): array {
        $invite = api_invites_lookup($ctx, $token, $db);
        if (!empty($invite['status']) && $invite['status'] !== 'active') throw new ApiError('Invite not active', 410);
        if (api_invites_expired($invite)) {
            $update = ['status' => 'expired', 'updatedAt' => $ctx->now()];
            if (!$registration) $update['expiredAt'] = $ctx->now();
            $db->set('invites/' . $invite['id'], $update, true);
            return ['expired' => true];
        }
        $responsavel = ($registration ? ($body['responsavel'] ?? null) : null) ?? $invite['responsavel'] ?? $invite['name'] ?? '';
        $razaoSocial = ($registration ? ($body['razaoSocial'] ?? null) : null) ?? $invite['razaoSocial'] ?? $invite['company'] ?? '';
        $cnpj = ($registration ? ($body['cnpj'] ?? null) : null) ?? $invite['cnpj'] ?? '';
        $endereco = ($registration ? ($body['endereco'] ?? null) : null) ?? $invite['endereco'] ?? $invite['city'] ?? '';
        $telefone = ($registration ? ($body['telefone'] ?? null) : null) ?? $invite['telefone'] ?? $invite['phone'] ?? '';
        if ($registration && (!$responsavel || !$razaoSocial || !$cnpj || !$endereco || !$telefone)) throw new ApiError('responsavel, razaoSocial, cnpj, endereco and telefone are required', 400);
        $inviteEmail = trim((string)($invite['email'] ?? ''));
        $userEmail = trim((string)($ctx->user['email'] ?? ''));
        if ($inviteEmail !== '' && $userEmail !== '' && strtolower($inviteEmail) !== strtolower($userEmail)) throw new ApiError('Invite does not match user', 403);
        $uid = $ctx->user['uid'];
        $now = $ctx->now();
        $client = [
            'responsavel' => $responsavel, 'razaoSocial' => $razaoSocial, 'cnpj' => $cnpj,
            'endereco' => $endereco, 'telefone' => $telefone,
            'email' => $inviteEmail ?: $userEmail,
            'sellerId' => $invite['sellerId'] ?? $invite['createdBy'] ?? null,
            'notes' => $invite['notes'] ?? '', 'status' => 'Ativo',
            'name' => $responsavel, 'company' => $razaoSocial, 'city' => $endereco,
            'phone' => $telefone, 'createdAt' => $now,
        ];
        if ($registration) {
            $client['accountId'] = $uid;
            $client['branchName'] = $invite['branchName'] ?? $invite['razaoSocial'] ?? $invite['company'] ?? 'Matriz';
            $client['isMainBranch'] = true;
        }
        // The role update is idempotent if Firestore retries the transaction.
        $ctx->auth->setClaims($uid, ['role' => 'client']);
        $db->set('clients/' . $uid, $client, true);
        $db->set('invites/' . $invite['id'], [
            'status' => 'used', 'usedAt' => $now,
            'purgeAt' => (new DateTimeImmutable('now', new DateTimeZone('UTC')))->modify('+24 hours'),
            'usedBy' => $uid, 'openedAt' => $invite['openedAt'] ?? $now,
        ], true);
        return ['ok' => true];
    });
    if (!empty($result['expired'])) throw new ApiError('Invite expired', 410);
    $ctx->json(['ok' => true]);
}
