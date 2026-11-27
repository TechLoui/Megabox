import assert from 'node:assert/strict';
import { signInClient } from '../tools/auth-browser/src/client-login.js';

// Exercise the real client helper with injected SDK/network/storage fixtures.
// No real Firebase provider, credential, browser storage or network is used.
let checks = 0;
const check = (condition, label) => { assert.ok(condition, label); checks++; };
const equal = (actual, expected, label) => { assert.deepEqual(actual, expected, label); checks++; };
const config = { apiKey: 'fixture-public-key', projectId: 'fixture-project', appId: 'fixture-app-id' };
const options = { email: 'client@example.test', password: 'fixture-password-private', expectedUid: 'fixture-client', config };
const response = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const turn = () => new Promise(resolve => setImmediate(resolve));

function runtime(overrides = {}) {
  const events = [], requests = [], storageWrites = [];
  const app = { name: '[DEFAULT]' }, storageValues = new Map();
  const user = {
    uid: overrides.uid ?? options.expectedUid,
    getIdToken: async (...args) => {
      events.push(['idToken', ...args]);
      if (overrides.tokenError) throw overrides.tokenError;
      return overrides.token === undefined ? 'fixture-id-token-private' : overrides.token;
    },
  };
  const auth = {
    authStateReady: async () => {
      events.push(['ready:start']);
      if (overrides.ready) await overrides.ready;
      events.push(['ready:end']);
    },
  };
  const firebase = {
    getApps: () => { events.push(['getApps']); return overrides.hasApp ? [app] : []; },
    getApp: (...args) => { events.push(['getApp', ...args]); return app; },
    initializeApp: (...args) => { events.push(['initializeApp', ...args]); return app; },
    getAuth: value => { events.push(['getAuth', value.name]); assert.equal(value, app); return auth; },
    signInWithEmailAndPassword: async (...args) => {
      events.push(['signIn', args[1], args[2]]);
      assert.equal(args[0], auth);
      if (overrides.signInError) throw overrides.signInError;
      return { user };
    },
    getIdTokenResult: async (value, force) => {
      events.push(['claims', force]);
      assert.equal(value, user);
      if (overrides.claimsError) throw overrides.claimsError;
      return { claims: overrides.claims ?? { role: overrides.role ?? 'client' } };
    },
    signOut: async value => { events.push(['signOut']); assert.equal(value, auth); },
    setPersistence: () => { throw Error('The helper must use SDK native persistence.'); },
  };
  const request = async (...args) => {
    events.push(['request']); requests.push(args);
    if (overrides.request) return overrides.request(...args);
    return response({ items: overrides.branches ?? [] }, overrides.status ?? 200);
  };
  const storage = {
    setItem(key, value) {
      storageWrites.push([key, value]);
      if (overrides.storageBlocked) throw Error('Storage disabled');
      storageValues.set(key, value);
    },
    getItem(key) { return storageValues.get(key) ?? null; },
  };
  return { events, requests, storageWrites, storageValues, firebase, auth, user, dependencies: { firebase, request, storage } };
}

async function rejects(rt, pattern, input = options) {
  await assert.rejects(() => signInClient(input, rt.dependencies), pattern); checks++;
}

let rt = runtime();
let result = await signInClient(options, rt.dependencies);
equal(result, { redirect: '/painel/cliente/' }, 'zero branches reaches the portal without selector');
equal(rt.storageWrites, [], 'zero branches persists nothing');
equal(rt.events.slice(0, 5), [['getApps'], ['initializeApp', config], ['getAuth', '[DEFAULT]'], ['ready:start'], ['ready:end']], 'creates only the default Firebase app and waits for its auth state');
equal(rt.events.find(event => event[0] === 'signIn'), ['signIn', options.email, options.password], 'the typed credentials are passed only to the SDK sign-in method');
equal(rt.events.find(event => event[0] === 'claims'), ['claims', true], 'the profile is checked using fresh token claims');
equal(rt.requests[0], ['/api/clients/me/branches', { headers: { Authorization: 'Bearer fixture-id-token-private' }, cache: 'no-store' }], 'branch lookup uses the authenticated same-origin API and is not cached');
check(!Object.hasOwn(result, 'idToken') && !Object.hasOwn(result, 'password'), 'return value does not expose authentication material');

rt = runtime({ branches: [{ id: 'only-branch' }] });
result = await signInClient(options, rt.dependencies);
equal(result.redirect, '/painel/cliente?selectBranch=1', 'one branch preserves the published selector flow');
equal(rt.storageWrites, [['megabox:selected-branch:fixture-client', 'only-branch']], 'only the branch ID is stored under the authenticated UID');
check(!JSON.stringify([...rt.storageValues]).includes(options.password) && !JSON.stringify([...rt.storageValues]).includes('fixture-id-token-private'), 'neither password nor ID token is persisted');

rt = runtime({ branches: [{ id: 'branch-a' }, { id: 'branch-b' }] });
result = await signInClient(options, rt.dependencies);
equal(result.redirect, '/painel/cliente?selectBranch=1', 'multiple branches open the selector');
equal(rt.storageWrites, [], 'multiple branches do not overwrite the saved branch selection');

for (const branch of [{}, { id: 123 }, { accountId: 'not-the-branch-id' }]) {
  rt = runtime({ branches: [branch] });
  result = await signInClient(options, rt.dependencies);
  equal(result.redirect, '/painel/cliente?selectBranch=1', 'one returned row still follows the published selector flow');
  equal(rt.storageWrites, [], 'storage uses only a string id, never a number or accountId fallback');
}

for (const payload of [{}, { items: null }, { items: {} }, null]) {
  rt = runtime({ request: async () => response(payload) });
  result = await signInClient(options, rt.dependencies);
  equal(result.redirect, '/painel/cliente/', 'missing or non-array items falls back to zero branches');
  equal(rt.storageWrites, [], 'malformed branch arrays are not persisted');
}

rt = runtime({ status: 403, branches: [{ id: 'must-not-be-stored' }] });
result = await signInClient(options, rt.dependencies);
equal(result.redirect, '/painel/cliente/', 'HTTP 403 keeps the legacy direct-portal fallback');
equal(rt.storageWrites, [], 'HTTP errors do not read/store a branch result');

rt = runtime({ request: async () => ({ ok: true, status: 200, json: async () => { throw SyntaxError('private parser detail'); } }) });
await rejects(rt, /Não foi possível carregar as filiais/);
equal(rt.storageWrites, [], 'invalid JSON cannot persist branch data or redirect');
rt = runtime({ request: async () => { throw TypeError('offline provider detail'); } });
await rejects(rt, /Não foi possível carregar as filiais/);
equal(rt.storageWrites, [], 'offline branch lookup cannot persist data');

for (const role of ['client', 'partner']) {
  rt = runtime({ role });
  result = await signInClient(options, rt.dependencies);
  equal(result.redirect, '/painel/cliente/', 'current and legacy client claims can continue');
  check(!rt.events.some(event => event[0] === 'signOut'), 'accepted client claims are not signed out or rewritten');
}
for (const role of ['admin', 'seller', 'unknown', 'director']) {
  rt = runtime({ role });
  await rejects(rt, /Não foi possível confirmar seu perfil/);
  equal(rt.events.filter(event => event[0] === 'signOut').length, 1, 'non-client claims are signed out');
  equal(rt.requests.length, 0, 'non-client claims cannot query branches');
}
rt = runtime({ claims: {} });
await rejects(rt, /Não foi possível confirmar seu perfil/);
equal(rt.events.filter(event => event[0] === 'signOut').length, 1, 'missing role is signed out');
rt = runtime({ uid: 'another-authenticated-account' });
await rejects(rt, /Não foi possível confirmar seu perfil/);
equal(rt.events.filter(event => event[0] === 'signOut').length, 1, 'a UID different from the server-confirmed identity is signed out');
equal(rt.requests.length, 0, 'a mismatched UID never queries branches');
equal(rt.storageWrites, [], 'a mismatched UID never persists selection');

rt = runtime({ hasApp: true });
await signInClient(options, rt.dependencies);
equal(rt.events.find(event => event[0] === 'getApp'), ['getApp'], 'an existing default app is selected without a named-app override');
check(!rt.events.some(event => event[0] === 'initializeApp'), 'an existing app is not reinitialized');
let ready;
rt = runtime({ ready: new Promise(resolve => { ready = resolve; }) });
const pending = signInClient(options, rt.dependencies);
await turn();
check(rt.events.some(event => event[0] === 'ready:start') && !rt.events.some(event => event[0] === 'signIn'), 'sign-in cannot begin until native persistence/auth initialization completes');
ready(); await pending;
check(rt.events.findIndex(event => event[0] === 'ready:end') < rt.events.findIndex(event => event[0] === 'signIn'), 'authentication occurs after authStateReady resolves');

rt = runtime({ storageBlocked: true, branches: [{ id: 'only-branch' }] });
result = await signInClient(options, rt.dependencies);
equal(result.redirect, '/painel/cliente?selectBranch=1', 'blocked browser storage does not block an otherwise valid login');
equal(rt.storageValues.size, 0, 'blocked storage is not replaced by manual credential persistence');

rt = runtime({ signInError: Object.assign(Error('SDK network detail'), { code: 'auth/network-request-failed' }) });
await rejects(rt, /Falha de conexão ao preparar seu portal/);
equal(rt.requests.length, 0, 'failed SDK authentication never calls the API');
rt = runtime({ signInError: Object.assign(Error('private SDK detail'), { code: 'auth/invalid-credential' }) });
await rejects(rt, /Não foi possível concluir seu acesso/);
rt = runtime({ claimsError: Error('private claims detail') });
await rejects(rt, /Não foi possível concluir seu acesso/);
equal(rt.requests.length, 0, 'failed claims validation cannot query the API');
for (const tokenOverride of [{ token: '' }, { tokenError: Error('token unavailable') }]) {
  rt = runtime(tokenOverride);
  await rejects(rt, /Não foi possível carregar as filiais/);
  equal(rt.requests.length, 0, 'missing/unavailable ID token cannot issue an unauthenticated branch request');
}
for (const invalid of [{ ...options, expectedUid: '' }, { ...options, expectedUid: null }, { ...options, config: {} }, { ...options, config: { apiKey: config.apiKey } }]) {
  rt = runtime(); await rejects(rt, /Não foi possível preparar o acesso/, invalid);
  equal(rt.events.length, 0, 'invalid server identity/configuration fails before SDK use');
}

console.log(JSON.stringify({ ok: true, checks, verified: ['real client-login helper with injected SDK', 'default-app native Firebase persistence readiness', 'client/partner claims and server-confirmed UID', 'published zero/one/multiple branch routing', 'HTTP/JSON/offline/error handling', 'branch-ID-only storage and blocked-storage fallback'], productionRequests: 0, realCredentialsUsed: false }, null, 2));
