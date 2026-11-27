// Checks live activation without creating users, clients, shipments or files.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const credentials = JSON.parse((await fs.readFile(path.join(root, '.runtime/credentials/bubble-v2-chaves.private.json'), 'utf8')).replace(/^\uFEFF/, ''));
const base = 'https://megabox-production.up.railway.app/api/integrations/bubble/v2';
const authorization = environment => credentials.credentials.find(value => value.environment === environment)?.authorization_header;
assert(authorization('test') && authorization('production'), 'As duas credenciais privadas precisam estar preparadas.');
const checks = [];
async function request(name, route, expected, options = {}, condition = () => true) {
  const response = await fetch(base + route, { ...options, signal: AbortSignal.timeout(30000), redirect: 'error' });
  let body; try { body = await response.json(); } catch {}
  const ok = response.status === expected && condition(body);
  checks.push({ name, status: response.status, ok });
  assert(ok, 'Falha na conferência: ' + name);
  return body;
}
await request('sem_chave_recusado', '/status', 401);
await request('chave_invalida_recusada', '/status', 401, { headers: { Authorization: 'Bearer mbx_bubble_production_' + 'x'.repeat(43) } });
const production = await request('producao_autenticada_configurada_com_escrita', '/status', 200,
  { headers: { Authorization: authorization('production') } },
  body => body?.environment === 'production' && body.configured === true && body.write_enabled === true);
const statuses = await request('leitura_real_firestore_status', '/statuses', 200,
  { headers: { Authorization: authorization('production') } }, body => Array.isArray(body?.items) && body.items.length > 0);
const test = await request('teste_autenticado_sem_provedor_sem_escrita', '/status', 200,
  { headers: { Authorization: authorization('test') } },
  body => body?.environment === 'test' && body.configured === false && body.write_enabled === false);
await request('teste_nao_usa_firestore_producao', '/statuses', 503,
  { headers: { Authorization: authorization('test') } }, body => body?.error === 'integration_not_configured');
// The router rejects this request at requireWrite before JSON parsing,
// provider construction, operation reservation or any external write.
await request('escrita_teste_bloqueada_antes_do_provedor', '/clients', 423,
  { method: 'POST', headers: { Authorization: authorization('test'), 'Content-Type': 'application/json' }, body: '{}' },
  body => body?.error === 'write_disabled');
await request('uso_no_navegador_recusado', '/status', 403,
  { headers: { Authorization: authorization('production'), Origin: 'https://www.grupomegabox.com.br' } },
  body => body?.error === 'server_side_required');
const report = {
  checked_at_utc: new Date().toISOString(), checks, passed: checks.length,
  production_key_authenticated: true, production_provider_configured: production.configured,
  production_write_enabled: production.write_enabled,
  actual_firestore_read_verified: true, shipment_statuses_returned: statuses.items.length,
  test_key_authenticated: true, test_provider_configured: test.configured, test_write_enabled: test.write_enabled,
  test_blocker: 'O usuário confirmou que não existe Firebase/Auth/Storage e portal de homologação separados.',
  production_write_requests_performed: 0, business_writes_performed: 0,
  production_write_end_to_end_tested: false, secrets_in_report: false,
};
await fs.mkdir(path.join(root, '.runtime/deploy'), { recursive: true });
await fs.writeFile(path.join(root, '.runtime/deploy/integration-activation.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
