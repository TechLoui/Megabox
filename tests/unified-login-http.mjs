import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, realpath, rm } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createMockServer, testAccounts } from './mock-upstream.mjs';

// Every identity, password, request and persisted session here is a local fixture.
// All provider URLs are overridden before PHP starts. No production credentials.
const root = path.resolve(import.meta.dirname, '..');
const portable = path.resolve(root, '../Megabox/.runtime/php83/php.exe');
const php = process.env.PHP_BINARY || (existsSync(portable) ? portable : 'php');
assert(!existsSync(path.join(root, 'public_html/_app/config.local.php')), 'Remove private hosting overrides before running isolated fixtures.');
await mkdir(path.join(root, '.runtime'), { recursive: true });
const storage = await mkdtemp(path.join(root, '.runtime', 'unified-login-http-'));
const unknown = { email: 'unassigned@example.test', password: 'senha-de-teste', uid: 'test-unassigned', role: 'unknown' };
testAccounts.push(unknown);
const mock = createMockServer();
await new Promise(resolve => mock.listen(0, '127.0.0.1', resolve));
const upstream = `http://127.0.0.1:${mock.address().port}`;
const reserve = net.createServer();
await new Promise(resolve => reserve.listen(0, '127.0.0.1', resolve));
const port = reserve.address().port;
await new Promise(resolve => reserve.close(resolve));
const origin = `http://127.0.0.1:${port}`;
const extensions = process.env.PHP_EXT_DIR || path.join(path.dirname(php), 'ext');
const args = existsSync(extensions) ? ['-n', '-d', `extension_dir=${extensions}`, '-d', 'extension=curl', '-d', 'extension=openssl'] : [];
args.push('-S', `127.0.0.1:${port}`, '-t', 'public_html', 'public_html/index.php');
const child = spawn(php, args, {
  cwd: root,
  env: { ...process.env, MEGABOX_API_MODE: 'proxy', MEGABOX_READ_ONLY: '0', MEGABOX_API_BASE_URL: upstream,
    FIREBASE_AUTH_BASE_URL: upstream + '/v1', FIREBASE_TOKEN_BASE_URL: upstream + '/v1',
    MEGABOX_FIREBASE_API_KEY: 'fixture-only', FIREBASE_PROJECT_ID: 'fixture-only', FIREBASE_CLIENT_EMAIL: '', FIREBASE_PRIVATE_KEY: '',
    FIREBASE_STORAGE_BUCKET: 'fixture-only.invalid', MEGABOX_STORAGE_PATH: storage },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const childClosed = new Promise(resolve => child.once('exit', resolve));
let logs = '', checks = 0, requests = 0;
child.stdout.on('data', chunk => { logs += chunk; });
child.stderr.on('data', chunk => { logs += chunk; });
const check = (condition, label) => { checks++; assert(condition, label); };
const equal = (actual, expected, label) => { checks++; assert.equal(actual, expected, label); };
const anonymous = () => ({ cookie: '' });
async function request(jar, route, options = {}) {
  const target = new URL(route, origin);
  assert.equal(target.origin, origin, 'Test requests stay on the local PHP origin.');
  const response = await fetch(target, { ...options, redirect: 'manual', signal: AbortSignal.timeout(10000),
    headers: { ...(jar.cookie ? { Cookie: jar.cookie } : {}), ...options.headers } });
  requests++;
  const session = response.headers.getSetCookie().find(value => value.startsWith('megabox_admin='));
  if (session) jar.cookie = session.split(';', 1)[0];
  return response;
}
async function session(jar) {
  const response = await request(jar, '/_system/session');
  equal(response.status, 200, 'Session endpoint responds locally.');
  return response.json();
}
async function post(jar, route, body) {
  const response = await request(jar, route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const text = await response.text();
  return { response, text, data: JSON.parse(text) };
}
async function login(jar, account, role = 'auto') {
  const current = await session(jar);
  return post(jar, '/_system/login', { email: account.email, password: account.password, role, csrf: current.csrf });
}
async function mockRequests() {
  const snapshot = await (await fetch(upstream + '/__mock/state')).json();
  return snapshot.requests.filter(value => !value.path.startsWith('/__mock/'));
}
async function followStaffRoute(jar, route, expected) {
  let response;
  for (let attempt = 0; attempt < 4; attempt++) {
    response = await request(jar, route);
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    route = response.headers.get('location');
  }
  equal(response.status, 200, 'Authenticated staff route resolves to a page.');
  equal(new URL(route, origin).pathname, expected, 'Role aliases lead to the authenticated staff panel.');
  check((await response.text()).includes('MEGABOX_ADMIN'), 'Resolved staff panel is the PHP dashboard.');
}
function noSecrets(result) {
  check(!/id_?token|refresh_?token|mock-refresh-|senha-de-teste|eyJ[A-Za-z0-9_-]+\./i.test(result.text), 'Login response contains no password or Firebase tokens.');
  check(!('password' in result.data) && !('email' in result.data), 'Login metadata exposes only the required handoff fields.');
}

try {
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    try { if ((await fetch(origin + '/robots.txt')).ok) { ready = true; break; } } catch {}
    await delay(100);
  }
  check(ready, 'PHP fixture server starts: ' + logs);

  const loginRoutes = ['/login/', '/login/administrador/', '/login/vendedor/', '/login/cliente/', '/login/cliente/index.html'];
  for (const route of loginRoutes) {
    const response = await request(anonymous(), route);
    const html = await response.text();
    equal(response.status, 200, route + ' renders the unified view.');
    check(html.includes('<body data-profile="neutral">'), route + ' never guesses an account role before authentication.');
    check(html.includes('name="role" value="auto"') && html.includes('id="access-form"'), route + ' uses automatic routing.');
    check(html.includes('Acesse sua conta') && html.includes('logo_megabox.png'), route + ' uses the real Megabox identity.');
    check(!html.includes('ACESSO DO CLIENTE') && !html.includes('Sou vendedor'), route + ' no longer serves the old client login.');
    check(html.includes('GTM-K6QFSTZ8') && html.includes('/assets/intro.js'), route + ' preserves tracking markup and intro.');
    equal(response.headers.get('cache-control'), 'no-store', route + ' is not cached.');
  }

  const initialJar = anonymous();
  const initial = await session(initialJar);
  equal(initial.authenticated, false, 'New session is anonymous.');
  check(typeof initial.csrf === 'string' && initial.csrf.length >= 32, 'New session includes a CSRF token.');
  let before = await mockRequests();
  let result = await post(initialJar, '/_system/login', { email: 'client@example.test', role: 'admin', csrf: initial.csrf });
  equal(result.response.status, 422, 'Email alone cannot identify the account profile.');
  equal((await mockRequests()).length, before.length, 'Email-only form does not call Firebase or profile endpoints.');

  result = await post(initialJar, '/_system/login', { email: testAccounts[0].email, password: testAccounts[0].password, role: 'auto', csrf: 'invalid-csrf' });
  equal(result.response.status, 419, 'Invalid CSRF is rejected before authentication.');
  equal((await mockRequests()).length, before.length, 'CSRF failure does not send credentials to the provider.');
  equal((await session(initialJar)).authenticated, false, 'CSRF failure leaves the session anonymous.');

  result = await post(initialJar, '/_system/login', { email: testAccounts[0].email, password: 'senha-incorreta', role: 'auto', csrf: initial.csrf });
  equal(result.response.status, 401, 'Incorrect password is rejected.');
  check(!('role' in result.data), 'Invalid-password response does not identify the role.');
  equal((await session(initialJar)).authenticated, false, 'Incorrect password does not establish a session.');
  const afterWrong = await mockRequests();
  equal(afterWrong.filter(value => value.path === '/api/admin/me').length, 0, 'Wrong password never queries the account profile.');

  const areas = { admin: 'administrador', seller: 'vendedor', client: 'cliente' };
  for (const account of testAccounts.filter(value => areas[value.role])) {
    const jar = anonymous();
    const hint = account.role === 'admin' ? 'client' : 'admin';
    result = await login(jar, account, hint);
    equal(result.response.status, 200, account.role + ' authenticates through one endpoint.');
    equal(result.data.role, account.role, 'Role hint never overrides the verified ' + account.role + ' role.');
    equal(result.data.uid, account.uid, 'UID belongs to the authenticated identity.');
    equal(result.data.redirect, '/painel/' + areas[account.role] + '/', 'Redirect matches the verified profile.');
    noSecrets(result);
    const current = await session(jar);
    if (account.role === 'client') {
      equal(current.authenticated, false, 'Client login does not leave a PHP staff session.');
      equal(current.user, null, 'Client profile is not persisted as PHP staff identity.');
      equal(current.role, null, 'Client has no residual PHP staff role.');
      const page = await request(jar, '/login/cliente/');
      equal(page.status, 200, 'Client browser can return to login without a PHP redirect loop.');
      equal((await request(jar, '/api/admin/users')).status, 401, 'Client cannot reuse PHP auth for staff APIs.');
    } else {
      equal(current.authenticated, true, 'Staff PHP session is authenticated.');
      equal(current.role, account.role, 'Staff session uses the verified role.');
      check(!/id_?token|refresh_?token/.test(JSON.stringify(current)), 'Staff session endpoint never serializes Firebase tokens.');
      for (const route of ['/login/', '/login/administrador/', '/login/vendedor/', '/login/cliente/']) {
        const page = await request(jar, route);
        equal(page.status, 302, 'Existing staff identity bypasses every login alias.');
        equal(page.headers.get('location'), '/painel/' + areas[account.role] + '/', 'Login alias directs to the real staff panel.');
      }
      const otherPanel = account.role === 'admin' ? '/painel/vendedor/' : '/painel/administrador/';
      await followStaffRoute(jar, otherPanel, '/painel/' + areas[account.role] + '/');
      if (account.role === 'seller') equal((await request(jar, '/api/admin/users')).status, 403, 'Seller PHP session cannot access administrator data.');
      result = await post(jar, '/_system/logout', { csrf: current.csrf });
      equal(result.response.status, 200, 'Staff can log out with CSRF.');
      equal((await session(jar)).authenticated, false, 'Logout removes the staff session.');
    }
  }

  const switching = anonymous();
  await login(switching, testAccounts[0]);
  equal((await session(switching)).role, 'admin', 'Switch test starts as administrator.');
  result = await login(switching, testAccounts[2], 'admin');
  equal(result.response.status, 200, 'A client can sign in after an administrator in the same browser.');
  equal(result.data.role, 'client', 'Admin role does not leak into the client handoff.');
  noSecrets(result);
  equal((await session(switching)).authenticated, false, 'Switching admin to client deletes PHP staff authentication.');
  equal((await request(switching, '/api/admin/users')).status, 401, 'Previous administrator API authorization is gone.');
  equal((await request(switching, '/painel/administrador/')).status, 302, 'Previous administrator page is protected again.');

  const unassignedJar = anonymous();
  result = await login(unassignedJar, unknown, 'admin');
  equal(result.response.status, 403, 'An unassigned identity does not become the first administrator.');
  equal((await session(unassignedJar)).authenticated, false, 'An unassigned account remains unauthenticated.');
  noSecrets(result);
  const allUpstream = await mockRequests();
  equal(allUpstream.filter(value => /\/bootstrap$/.test(value.path)).length, 0, 'No account in this flow is bootstrapped or reclassified.');
  check(allUpstream.filter(value => value.path === '/api/admin/me').every(value => value.method === 'GET' && value.authenticated), 'Role resolution uses only authenticated profile reads.');

  for (const route of ['/_app/config.php', '/_app/views/login.php', '/_app/storage/sessions/test', '/.git/config']) {
    equal((await request(anonymous(), route)).status, 404, 'Private path remains blocked: ' + route);
  }
  for (const route of ['/painel/administrador/', '/painel/vendedor/']) equal((await request(anonymous(), route)).status, 302, 'Anonymous staff page requires authentication.');
  const recovery = await request(anonymous(), '/login/recuperar/');
  const recoveryHtml = await recovery.text();
  equal(recovery.status, 200, 'Unified password recovery remains reachable.');
  check(recoveryHtml.includes('href="/login/"') && !recoveryHtml.includes('id="password"'), 'Recovery returns to the unified login and does not ask for the old password.');
  check(!/Fatal error|Uncaught|Warning:/.test(logs), 'PHP completed without runtime warnings.');
  console.log(JSON.stringify({ ok: true, checks, httpRequests: requests, isolatedProviders: true, productionRequests: 0,
    verified: ['five unified login routes', 'no email-only profile enumeration', 'CSRF and wrong password', 'three verified roles and ignored hints',
      'safe staff sessions', 'client PHP session clearing and account switch', 'aliases resolve the real panel', 'no bootstrap or identity changes',
      'private path and permission protection', 'password recovery preserved'],
    limits: ['HTTP fixtures do not exercise the browser Firebase SDK bridge or visual layout.', 'No real Firebase, users, passwords or external email delivery were used.'],
  }, null, 2));
} finally {
  child.kill();
  await childClosed;
  await new Promise(resolve => mock.close(resolve));
  const unknownIndex = testAccounts.indexOf(unknown);
  if (unknownIndex >= 0) testAccounts.splice(unknownIndex, 1);
  const allowed = await realpath(path.join(root, '.runtime'));
  const resolved = await realpath(storage);
  if (!resolved.startsWith(allowed + path.sep)) throw Error('Unsafe fixture cleanup path.');
  await rm(resolved, { recursive: true, force: true });
}
