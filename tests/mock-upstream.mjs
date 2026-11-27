import http from 'node:http';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
const analyticsExample=JSON.parse(readFileSync(new URL('../docs/analytics/insights-example.json',import.meta.url),'utf8'));

// All records and accounts in this server are fixtures. Never deploy this file.
export const testAccounts = [
  { email: 'admin@example.test', password: 'senha-de-teste', uid: 'test-admin', role: 'admin' },
  { email: 'seller@example.test', password: 'senha-de-teste', uid: 'test-seller', role: 'seller' },
  { email: 'client@example.test', password: 'senha-de-teste', uid: 'test-client', role: 'client' },
];

const timestamp = '2026-01-01T12:00:00.000Z';
const makeFixtures = () => ({
  catalog: [
    { id: 'test-product', type: 'produto', name: 'Palete de teste', status: 'Ativo', description: 'Registro fictício para validação local.', materials: ['Madeira'], images: [], imageUrls: ['/imagens_megabox/palete-usado.png'], createdAt: timestamp },
    { id: 'test-service', type: 'servico', name: 'Reforma de teste', status: 'Ativo', description: 'Serviço fictício para validação local.', materials: [], images: [], imageUrls: ['/imagens_megabox/empilhadeira.png'], createdAt: timestamp },
  ],
  clients: [{ id: 'test-client', uid: 'test-client', userId: 'test-client', responsavel: 'Cliente de teste', razaoSocial: 'Empresa de teste', name: 'Empresa de teste', email: 'client@example.test', telefone: '62999990000', cnpj: '00000000000100', endereco: 'Endereço de teste', status: 'Ativo', sellerId: 'test-seller', createdAt: timestamp }],
  shipments: [{ id: 'test-shipment', clientId: 'test-client', clientBranchId: 'test-branch', branchId: 'test-branch', code: 'TEST-001', title: 'Remessa de teste', status: 'Em andamento', statusId: 'test-status', quantity: 10, product: 'Palete de teste', photos: [], createdAt: timestamp, updatedAt: timestamp }],
  documents: [{ id: 'test-document', clientId: 'test-client', shipmentId: 'test-shipment', name: 'Documento de teste', type: 'nota_fiscal', storagePath: 'test/document.pdf', createdAt: timestamp }],
  'shipment-statuses': [{ id: 'test-status', name: 'Em andamento', label: 'Em andamento', color: '#730790', order: 1 }],
  invites: [{ id: 'test-invite', token: 'test-invite-token', email: 'invite@example.test', status: 'pending', createdAt: timestamp }],
  partners: [],
  users: testAccounts.map(({ password, ...account }) => ({ ...account, id: account.uid, status: 'Ativo', active: true, displayName: `Usuário de teste (${account.role})`, createdAt: timestamp })),
  branches: [{ id: 'test-branch', clientId: 'test-client', name: 'Filial de teste', razaoSocial: 'Empresa de teste', cnpj: '00000000000100', endereco: 'Endereço de teste', telefone: '62999990000' }],
  events: [],
});

function tokenFor(account) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const payload = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: account.uid, user_id: account.uid, uid: account.uid, email: account.email, role: account.role, iat: now, exp: now + 3600, aud: 'megabox-test', iss: 'http://localhost/mock-firebase' })}`;
  return `${payload}.${createHmac('sha256', 'local-test-fixture-key').update(payload).digest('base64url')}`;
}

function accountFromRequest(req) {
  try {
    const authorization = String(req.headers.authorization ?? '');
    if (!/^Bearer /i.test(authorization)) return null;
    const [header, encodedPayload, signature] = authorization.replace(/^Bearer /i, '').split('.');
    const expected = Buffer.from(createHmac('sha256', 'local-test-fixture-key').update(`${header}.${encodedPayload}`).digest('base64url'));
    const provided = Buffer.from(signature || '');
    if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return null;
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString());
    if (payload.exp <= Date.now() / 1000 || payload.aud !== 'megabox-test') return null;
    return testAccounts.find(account => account.uid === payload.sub && account.role === payload.role) ?? null;
  } catch {
    return null;
  }
}

export function createMockServer() {
  let state = makeFixtures();
  const requests = [];
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const route = url.pathname.replace(/\/+$/, '') || '/';
    const chunks = [];
    let length = 0;
    for await (const chunk of req) {
      length += chunk.length;
      if (length > 10 * 1024 * 1024) {
        res.writeHead(413).end();
        return;
      }
      chunks.push(chunk);
    }
    const raw = Buffer.concat(chunks).toString('utf8');
    let body = {};
    try {
      body = String(req.headers['content-type']).includes('application/x-www-form-urlencoded') ? Object.fromEntries(new URLSearchParams(raw)) : raw ? JSON.parse(raw) : {};
    } catch {
      body = { raw };
    }
    requests.push({ method: req.method, path: url.pathname, query: Object.fromEntries(url.searchParams), body, authenticated: Boolean(req.headers.authorization) });
    const json = (data, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-CSRF-Token', 'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS' });
      res.end(JSON.stringify(data));
    };
    const fail = (message, status = 400) => json({ message, error: { code: status, message } }, status);
    const origin = `http://${req.headers.host}`;
    if (req.method === 'OPTIONS') return json({});
    if (route === '/__mock/health') return json({ ok: true, fixtureOnly: true });
    if (route === '/__mock/state') return json({ state, requests });
    if (route === '/__mock/reset' && req.method === 'POST') {
      state = makeFixtures();
      requests.length = 0;
      return json({ ok: true });
    }
    if (/\/accounts:signInWithPassword$/.test(route)) {
      const account = testAccounts.find(item => item.email === body.email && item.password === body.password);
      if (!account) return fail('INVALID_LOGIN_CREDENTIALS');
      return json({ kind: 'identitytoolkit#VerifyPasswordResponse', localId: account.uid, email: account.email, displayName: 'Usuário de teste', idToken: tokenFor(account), refreshToken: `mock-refresh-${account.uid}`, expiresIn: '3600', registered: true });
    }
    if (/\/token$/.test(route)) {
      const account = testAccounts.find(item => `mock-refresh-${item.uid}` === body.refresh_token);
      if (!account) return fail('INVALID_REFRESH_TOKEN');
      return json({ access_token: tokenFor(account), id_token: tokenFor(account), expires_in: '3600', token_type: 'Bearer', refresh_token: body.refresh_token, user_id: account.uid, project_id: 'megabox-test' });
    }
    if (/\/accounts:sendOobCode$/.test(route)) return json({ kind: 'identitytoolkit#GetOobConfirmationCodeResponse', email: body.email });
    if (/\/accounts:lookup$/.test(route)) {
      const account = accountFromRequest({ headers: { authorization: `Bearer ${body.idToken || ''}` } });
      if (!account) return fail('INVALID_ID_TOKEN');
      return json({ users: [{ localId: account.uid, email: account.email, emailVerified: true, customAttributes: JSON.stringify({ role: account.role }) }] });
    }
    if (/\/accounts:signUp$/.test(route)) return json({ localId: 'test-new-client', email: body.email, idToken: tokenFor(testAccounts[2]), refreshToken: 'mock-refresh-test-client', expiresIn: '3600' });
    if (/\/accounts:delete$/.test(route)) return json({});
    const publicApi = (route === '/api/catalog' && req.method === 'GET') || route === '/api/analytics/events' || route === '/api/invites/open';
    const account = accountFromRequest(req);
    if (route.startsWith('/api/') && !publicApi) {
      if (!account) return fail('Autenticação de teste necessária.', 401);
      if ((route === '/api/clients' || route === '/api/clients/manual') && account.role === 'client') return fail('Perfil de teste sem permissão.', 403);
      if (/^\/api\/clients\/me(?:\/|$)/.test(route) && account.role !== 'client') return fail('Perfil de teste sem permissão.', 403);
      const sellerAdministration = /^\/api\/seller\/users(?:\/role)?$/.test(route);
      if ((route.startsWith('/api/admin/') && route !== '/api/admin/me' && account.role !== 'admin') || (sellerAdministration && account.role !== 'admin') || (route.startsWith('/api/seller/') && route !== '/api/seller/me' && !sellerAdministration && account.role !== 'seller') || (/^\/api\/analytics\/(report|heatmap|insights|revision)$/.test(route) && account.role !== 'admin')) return fail('Perfil de teste sem permissão.', 403);
    }
    if (route === '/api/seller/users' && req.method === 'GET') return json({ sellers: state.users.filter(item => item.role === 'seller') });
    if (route === '/api/analytics/insights' && req.method === 'GET') return json(analyticsExample);
    if (route === '/api/analytics/revision' && req.method === 'GET') return json({leadRevision:state.events.filter(item=>item.type==='quote_form_submit').length,lastLeadAt:null});
    if (route === '/api/admin/users' && req.method === 'GET') return json({ users: state.users, nextPageToken: null });
    if (route === '/api/analytics/events' && req.method === 'POST') {
      state.events.push({ ...body, id: `test-event-${state.events.length + 1}`, createdAt: new Date().toISOString() });
      return json({ ok: true }, 202);
    }
    if (route === '/api/analytics/report') {
      const totalViews = state.events.filter(item => item.type === 'page_view').length;
      const uniqueVisitors = new Set(state.events.map(item => item.anonId).filter(Boolean)).size;
      return json({ totalEvents: state.events.length, totalViews, uniqueVisitors, totals: { pageViews: totalViews, uniqueVisitors, quoteSubmits: state.events.filter(item => item.type === 'quote_form_submit').length }, series: [], fromDay: url.searchParams.get('fromDay') || '2026-01-01', toDay: url.searchParams.get('toDay') || '2026-01-07', pages: [], leads: state.events.filter(item => item.lead), catalog: [], items: [], events: state.events });
    }
    if (route === '/api/analytics/heatmap') {
      const points = state.events.filter(item => item.type === 'heat_click' && (!url.searchParams.get('page') || item.page === url.searchParams.get('page')));
      const gridW = 24, gridH = 40, counts = {};
      for (const point of points) {
        const x = Math.max(0, Math.min(gridW - 1, Math.floor(Number(point.clientX || 0) / Math.max(1, Number(point.viewportW || 1)) * gridW)));
        const y = Math.max(0, Math.min(gridH - 1, Math.floor((Number(point.clientY || 0) + Number(point.scrollY || 0)) / Math.max(1, Number(point.docH || point.viewportH || 1)) * gridH)));
        counts[`${x}_${y}`] = (counts[`${x}_${y}`] || 0) + 1;
      }
      return json({ page: url.searchParams.get('page') || '/', device: url.searchParams.get('device') || 'desktop', gridW, gridH, counts, hits: points.length, max: Math.max(0, ...Object.values(counts)), points, items: points, total: points.length });
    }
    if (/^\/api\/(admin|seller)\/(me|bootstrap)$/.test(route)) {
      return json({ role: account.role, uid: account.uid, email: account.email, user: { id: account.uid, uid: account.uid, email: account.email, role: account.role } });
    }
    if (route === '/api/auth/register') return json({ ok: true, client: { ...body, id: 'test-new-client' } }, 201);
    if (route === '/api/invites/open') return json({ ok: true, invite: state.invites.find(item => item.token === body.token) ?? null });
    if (route === '/api/uploads/signed-url') return json({ url: `${origin}/__mock/file`, signedUrl: `${origin}/__mock/file`, downloadUrl: `${origin}/__mock/file` });
    if (route === '/api/uploads/direct') {
      const uploadId = `test-upload-${randomUUID()}`;
      return json({ uploadId, uploadUrl: `${origin}/__mock/upload/${uploadId}`, url: `${origin}/__mock/upload/${uploadId}`, storagePath: `test/${uploadId}`, path: `test/${uploadId}`, method: 'PUT', headers: { 'Content-Type': body.contentType || 'application/octet-stream' } });
    }
    if (route.startsWith('/__mock/upload/')) return json({ ok: true });
    if (route === '/api/uploads/complete') return json({ ok: true, storagePath: body.storagePath ?? body.path ?? 'test/upload', path: body.storagePath ?? body.path ?? 'test/upload', url: `${origin}/__mock/file`, downloadUrl: `${origin}/__mock/file`, file: { id: 'test-upload-file', ...body } });
    if (route === '/__mock/file') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Arquivo fictício para teste local.');
      return;
    }
    if (route === '/api/clients/me') return json({ ...state.clients[0], client: state.clients[0] });
    if (route === '/api/clients/manual' && req.method === 'POST') {
      const id = `test-client-${randomUUID()}`;
      state.clients.push({ ...body, id, accountId: id, sellerId: account.role === 'seller' ? account.uid : body.sellerId || 'test-seller', createdAt: new Date().toISOString() });
      return json({ id, passwordLink: `${origin}/__mock/reset-password?client=${encodeURIComponent(id)}` }, 201);
    }
    const branchMatch = route.match(/^\/api\/clients\/me\/branches(?:\/([^/]+))?$/);
    if (branchMatch) return collection('branches', branchMatch[1]);
    const collectionMatch = route.match(/^\/api\/(?:(?:admin|seller)\/)?(users|clients|shipments|documents|catalog|shipment-statuses|invites|partners)(?:\/([^/]+))?(?:\/(.+))?$/);
    if (collectionMatch) {
      let [, name, id, subresource] = collectionMatch;
      if (name === 'clients' && id === 'manual') id = undefined;
      if (subresource) {
        if (subresource === 'branches') return collection('branches', undefined);
        const item = state[name].find(item => String(item.id) === id);
        if (!item) return fail('Registro de teste não encontrado.', 404);
        if (req.method !== 'GET') Object.assign(item, body, { updatedAt: new Date().toISOString() });
        return json({ ...item, item, ok: true });
      }
      return collection(name, id);
    }
    return fail(`Rota de teste não implementada: ${req.method} ${route}`, 404);

    function collection(name, id) {
      const list = state[name];
      if (req.method === 'GET') {
        if (id) {
          const item = list.find(item => String(item.id) === id);
          return item ? json({ ...item, item }) : fail('Registro de teste não encontrado.', 404);
        }
        let items = list;
        for (const key of ['clientId', 'branchId', 'shipmentId', 'type', 'status']) if (url.searchParams.has(key)) items = items.filter(item => String(item[key]) === url.searchParams.get(key));
        const search = (url.searchParams.get('search') ?? url.searchParams.get('q') ?? '').toLocaleLowerCase('pt-BR');
        if (search) items = items.filter(item => JSON.stringify(item).toLocaleLowerCase('pt-BR').includes(search));
        const total = items.length;
        const limit = Math.max(1, Math.min(1000, Number(url.searchParams.get('limit')) || 200));
        const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
        return json({ items: items.slice(offset, offset + limit), total, nextCursor: null });
      }
      if (req.method === 'POST' && !id) {
        const item = { ...body, id: body.id ?? `test-${name}-${randomUUID()}`, createdAt: new Date().toISOString() };
        if (name === 'invites') Object.assign(item, { token: `test-token-${randomUUID()}`, status: 'pending', url: `${origin}/cadastro/cliente?token=test-invite-token` });
        list.push(item);
        return json({ ...item, item, ok: true }, 201);
      }
      const index = list.findIndex(item => String(item.id) === id);
      if (index < 0) return fail('Registro de teste não encontrado.', 404);
      if (req.method === 'DELETE') {
        list.splice(index, 1);
        return json({ ok: true });
      }
      if (['PATCH', 'PUT', 'POST'].includes(req.method)) {
        Object.assign(list[index], body, { id, updatedAt: new Date().toISOString() });
        return json({ ...list[index], item: list[index], ok: true });
      }
      return fail('Método de teste não permitido.', 405);
    }
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const portArgument = process.argv.indexOf('--port');
  const port = Number(portArgument >= 0 ? process.argv[portArgument + 1] : process.env.MOCK_UPSTREAM_PORT ?? 9091);
  const server = createMockServer();
  server.listen(port, '127.0.0.1', () => process.stdout.write(`Mock de testes em http://127.0.0.1:${port} (dados fictícios, somente local).\n`));
  process.on('SIGINT', () => server.close(() => process.exit(0)));
  process.on('SIGTERM', () => server.close(() => process.exit(0)));
}
