<?php
declare(strict_types=1);
require_once __DIR__ . '/native-support.php';

$checks = 0;
function admin_check(bool $condition, string $message): void { global $checks; $checks++; test_check($condition, $message); }
function admin_request(ApiContext $ctx, string $method, string $path, array $body = [], array $query = []): array {
    $ctx->method = $method; $ctx->path = $path; $ctx->body = $body; $ctx->query = $query;
    return native_test_dispatch($ctx);
}

$ctx = test_context('GET', '/api/admin/me');
$ctx->db->set('admins/test-admin', ['email' => 'admin@example.test']);
$ctx->db->set('sellers/test-seller', ['email' => 'seller@example.test', 'createdAt' => $ctx->now()]);
$result = native_test_dispatch($ctx);
admin_check($result['status'] === 200 && $result['data']['role'] === 'admin', 'Admin profile contract');
admin_check($result['data']['bootstrapState'] === 'already-admin', 'Existing admin bootstrap state');
admin_check(admin_request($ctx, 'POST', '/api/admin/bootstrap')['data']['status'] === 'already-admin', 'Existing admin bootstrap');
$ctx->user = ['uid' => 'test-client', 'email' => 'client@example.test', 'role' => 'client'];
admin_check(admin_request($ctx, 'POST', '/api/admin/bootstrap')['status'] === 403, 'Client cannot bootstrap admin');
admin_check(admin_request($ctx, 'POST', '/api/seller/bootstrap')['status'] === 403, 'Client cannot bootstrap seller');
admin_check(admin_request($ctx, 'GET', '/api/admin/users')['status'] === 403, 'Client cannot list users');
$ctx->auth->users['unknown-user'] = ['uid' => 'unknown-user', 'email' => 'unknown@example.test', 'customClaims' => [], 'metadata' => []];
$ctx->user = ['uid' => 'unknown-user', 'email' => 'unknown@example.test', 'role' => 'unknown'];
admin_check(admin_request($ctx, 'POST', '/api/admin/bootstrap')['status'] === 403, 'Admin bootstrap closes after first profile');
admin_check(admin_request($ctx, 'POST', '/api/seller/bootstrap')['status'] === 403, 'Seller bootstrap closes after first profile');
$ctx->db->set('admins/unknown-user', ['email' => 'unknown@example.test']);
admin_check(admin_request($ctx, 'POST', '/api/admin/bootstrap')['data']['status'] === 'recovered-admin', 'Missing admin role recovered from existing profile');
admin_check($ctx->auth->users['unknown-user']['customClaims']['role'] === 'admin', 'Recovered role persisted');
$first = test_context('POST', '/api/admin/bootstrap', [], [], 'unknown');
$first->auth->users['test-unknown'] = ['uid' => 'test-unknown', 'email' => 'unknown@example.test', 'customClaims' => [], 'metadata' => []];
admin_check(native_test_dispatch($first)['data']['status'] === 'first-admin', 'Initial admin bootstrap matches original eligibility');
admin_check($first->db->get('admins/test-unknown')['createdBy'] === 'test-unknown', 'First admin profile ownership');

$ctx->user = ['uid' => 'test-admin', 'email' => 'admin@example.test', 'role' => 'admin'];
admin_check(admin_request($ctx, 'POST', '/api/seller/bootstrap')['status'] === 403, 'Admin cannot bootstrap seller');
admin_check(admin_request($ctx, 'PATCH', '/api/admin/users/test-admin', ['role' => 'seller'])['status'] === 400, 'Current admin cannot demote self');
admin_check(admin_request($ctx, 'PATCH', '/api/admin/users/test-admin', ['disabled' => true])['status'] === 400, 'Current admin cannot disable self');
$ctx->db->delete('admins/test-admin');
admin_check(admin_request($ctx, 'PATCH', '/api/admin/users/unknown-user', ['role' => 'client'])['status'] === 400, 'Last stored admin cannot be demoted');
$ctx->db->set('admins/test-admin', ['email' => 'admin@example.test']);
admin_check(admin_request($ctx, 'POST', '/api/admin/users', ['email' => 'new@example.test', 'password' => '123', 'role' => 'seller'])['status'] === 400, 'Weak new password rejected');
admin_check(admin_request($ctx, 'POST', '/api/admin/users', ['email' => 'new@example.test', 'password' => '123456', 'role' => 'owner'])['status'] === 400, 'Unknown role rejected');
$created = admin_request($ctx, 'POST', '/api/admin/users', ['email' => 'new@example.test', 'password' => '123456', 'displayName' => 'Novo vendedor', 'role' => 'seller']);
admin_check($created['status'] === 201 && $created['data']['role'] === 'seller', 'Admin creates seller');
$newUid = $created['data']['uid'];
admin_check($ctx->db->get('sellers/' . $newUid)['createdBy'] === 'test-admin', 'Seller profile records assigning administrator');
$listed = admin_request($ctx, 'GET', '/api/admin/users', [], ['limit' => 1]);
admin_check(count($listed['data']['users']) === 1 && $listed['data']['nextPageToken'] !== null, 'User pagination contract');
$searched = admin_request($ctx, 'GET', '/api/admin/users', [], ['search' => 'new@example.test', 'limit' => 100]);
admin_check(count($searched['data']['users']) === 1, 'User search contract');
$updated = admin_request($ctx, 'PATCH', '/api/admin/users/' . $newUid, ['displayName' => 'Nome atualizado', 'disabled' => true]);
admin_check($updated['data']['disabled'] === true && $updated['data']['displayName'] === 'Nome atualizado', 'Admin updates and disables another user');
$roleChange = admin_request($ctx, 'POST', '/api/admin/role', ['email' => 'new@example.test', 'role' => 'client']);
admin_check($roleChange['data']['role'] === 'client' && $ctx->db->get('sellers/' . $newUid) === null, 'Role assignment keeps Firebase claims and profiles aligned');
$ctx->user = ['uid' => 'test-seller', 'email' => 'seller@example.test', 'role' => 'seller'];
admin_check(admin_request($ctx, 'GET', '/api/admin/users')['status'] === 403, 'Seller cannot manage users');

$config['invite_base_urls'] = ['https://megabox.example'];
$createdInvite = admin_request($ctx, 'POST', '/api/invites', ['expiresInHours' => 48]);
admin_check($createdInvite['status'] === 201 && strlen($createdInvite['data']['token']) === 48, 'Invitation token uses 24 random bytes');
$inviteId = $createdInvite['data']['id']; $token = $createdInvite['data']['token'];
admin_check(str_starts_with($createdInvite['data']['link'], 'https://megabox.example/cadastro/cliente?token='), 'Configured invitation URL');
$listedInvites = admin_request($ctx, 'GET', '/api/invites');
admin_check(count($listedInvites['data']['items']) === 1 && is_string($listedInvites['data']['items'][0]['purgeAt']), 'Invite listing normalizes timestamps to JSON strings');
$ctx->user = ['uid' => 'other-seller', 'email' => 'other@example.test', 'role' => 'seller'];
admin_check(admin_request($ctx, 'GET', '/api/invites')['data']['items'] === [], 'Seller cannot list another seller invitations');
admin_check(admin_request($ctx, 'DELETE', '/api/invites/' . $inviteId)['status'] === 404, 'Seller cannot revoke another seller invitation');
admin_check(admin_request($ctx, 'POST', '/api/invites/link', ['token' => $token])['status'] === 404, 'Seller cannot resolve another seller invitation link');
$ctx->user = null;
admin_check(admin_request($ctx, 'POST', '/api/invites/open', ['token' => $token])['status'] === 200, 'Invitation opening remains public');
admin_check(is_string($ctx->db->get('invites/' . $inviteId)['openedAt']), 'Invitation first opening is recorded');
$ctx->user = ['uid' => 'test-client', 'email' => 'client@example.test', 'role' => 'client'];
$registration = ['token' => $token, 'responsavel' => 'Cliente', 'razaoSocial' => 'Empresa', 'cnpj' => '123', 'endereco' => 'Rua 1', 'telefone' => '11999999999'];
$ctx->db->set('invites/' . $inviteId, ['email' => 'different@example.test'], true);
admin_check(admin_request($ctx, 'POST', '/api/auth/register', $registration)['status'] === 403, 'Invitation email mismatch rejected');
admin_check($ctx->db->get('invites/' . $inviteId)['status'] === 'active', 'Rejected registration leaves invitation usable');
$ctx->db->set('invites/' . $inviteId, ['email' => 'client@example.test'], true);
admin_check(admin_request($ctx, 'POST', '/api/auth/register', ['token' => $token])['status'] === 400, 'Required registration fields checked');
admin_check(admin_request($ctx, 'POST', '/api/auth/register', $registration)['status'] === 200, 'Invitation registration succeeds');
$client = $ctx->db->get('clients/test-client');
admin_check($client['accountId'] === 'test-client' && $client['isMainBranch'] === true && $client['sellerId'] === 'test-seller', 'Registration creates account matrix with seller relationship');
admin_check($ctx->db->get('invites/' . $inviteId)['usedBy'] === 'test-client', 'Invitation consumption records user');
admin_check(admin_request($ctx, 'POST', '/api/auth/register', $registration)['status'] === 410, 'Invitation consumed exactly once');
admin_check($ctx->auth->users['test-client']['customClaims']['role'] === 'client', 'Registration sets Firebase client claim');

$ctx->db->set('invites/expired', ['token' => 'expired', 'status' => 'active', 'expiresAt' => '2020-01-01T00:00:00.000Z', 'purgeAt' => new DateTimeImmutable('2020-01-02T00:00:00Z')]);
admin_check(admin_request($ctx, 'POST', '/api/auth/register', $registration + ['token' => 'expired'])['status'] === 410, 'Used invitation cannot register again');
$expiredRegistration = array_replace($registration, ['token' => 'expired']);
admin_check(admin_request($ctx, 'POST', '/api/auth/register', $expiredRegistration)['status'] === 410, 'Expired registration invitation rejected');
admin_check($ctx->db->get('invites/expired')['status'] === 'expired', 'Registration persists expired invitation status');
$ctx->user = ['uid' => 'test-admin', 'email' => 'admin@example.test', 'role' => 'admin'];
$revoke = admin_request($ctx, 'POST', '/api/invites', ['expiresInHours' => 24]);
admin_check(admin_request($ctx, 'DELETE', '/api/invites/' . $revoke['data']['id'])['status'] === 204, 'Admin revokes invitation');
admin_check(admin_request($ctx, 'POST', '/api/invites/open', ['token' => $revoke['data']['token']])['status'] === 404, 'Revoked invitation is inaccessible');
admin_check(api_invites_public(new DateTimeImmutable('2026-03-01T10:00:00-03:00')) === '2026-03-01T13:00:00.000Z', 'Invitation date JSON uses UTC');
$internalRegistration = test_context('POST','/api/auth/register',[],[],'admin');
$internalRegistration->db->set('invites/internal-qa',['token'=>'internal-qa','status'=>'active','email'=>'admin@example.test','expiresAt'=>gmdate('c',time()+3600)],false);
$beforeInternal=serialize([$internalRegistration->db->records,$internalRegistration->auth->users]);
admin_check(admin_request($internalRegistration,'POST','/api/auth/register',array_replace($registration,['token'=>'internal-qa']))['status']===409,'Customer registration cannot demote an existing administrator');
admin_check(serialize([$internalRegistration->db->records,$internalRegistration->auth->users])===$beforeInternal,'Rejected internal registration preserves claims, profiles and the invitation');
$internalRegistration->user=['uid'=>'test-seller','email'=>'seller@example.test','role'=>'seller'];
admin_check(admin_request($internalRegistration,'POST','/api/invites/accept',['token'=>'internal-qa'])['status']===409,'Legacy invitation acceptance cannot demote an existing seller');

$ctx->db->set('invites/retained', ['token' => 'retained', 'status' => 'active', 'expiresAt' => gmdate('Y-m-d\TH:i:s.000\Z', time() + 86400), 'purgeAt' => new DateTimeImmutable('+2 days')]);
$removed = api_cleanup_invites($ctx);
admin_check($removed >= 1 && $ctx->db->get('invites/expired') === null, 'Cleanup purges old expired invitations');
admin_check($ctx->db->get('invites/retained') !== null && $ctx->db->get('invites/' . $inviteId) !== null, 'Cleanup retains active and recently consumed invitations');

echo json_encode(['ok' => true, 'checks' => $checks, 'verified' => ['bootstrap eligibility', 'role permissions and last administrator', 'user CRUD and pagination', 'invitation ownership and revocation', 'email match and single use', 'account matrix registration', 'expiry and 24-hour cleanup', 'JSON date normalization']], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), PHP_EOL;
