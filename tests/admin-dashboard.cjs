const assert = require('node:assert/strict');
const {test} = require('node:test');
const dashboard = require('../public_html/assets/admin-dashboard.js');

const now = new Date('2026-11-27T15:00:00Z');
const statuses = [{name:'Saída confirmada', isInitial:true}, {name:'Recebido pelo cliente', isFinal:true}];
const shipment = (id, fields = {}) => ({id, code:id.toUpperCase(), status:'Saída confirmada', eta:'28/11/2026', createdAt:'2026-11-26T15:00:00Z', ...fields});
const state = fields => ({loaded:{shipments:true, clients:true, statuses:true}, shipments:[], clients:[], statuses, errors:{}, ...fields});

test('unavailable collections never become successful zero indicators', () => {
  const summary = dashboard.summarize({shipments:[shipment('not-loaded')], clients:[{id:'not-loaded'}], statuses}, {now});
  for (const key of ['totalShipments','inProgress','completed','activeAccounts','pendingIssues','overdue','unassignedAccounts','periodShipments']) assert.equal(summary[key], null, key);
  const html = dashboard.render({}, {now});
  assert.ok(html.includes('Dados indisponíveis no momento'));
  assert.ok(html.includes('Não foi possível consultar os envios'));
});

test('a known empty operation is zero while missing final status remains unknown', () => {
  const empty = dashboard.summarize(state({}), {now});
  assert.equal(empty.totalShipments, 0);
  assert.equal(empty.inProgress, 0);
  assert.equal(empty.activeAccounts, 0);
  assert.equal(empty.pendingIssues, 0);
  assert.equal(empty.periodShipments, 0);
  for (const missing of [[], [{name:'Sem configuração final', isFinal:false}]]) {
    const summary = dashboard.summarize(state({statuses:missing, shipments:[shipment('one')]}), {now});
    assert.equal(summary.inProgress, null);
    assert.equal(summary.overdue, null);
    assert.equal(summary.totalShipments, 1);
  }
});

test('configured exact final names determine progress and overdue, without guessing statuses', () => {
  const summary = dashboard.summarize(state({shipments:[
    shipment('open', {eta:'26/11/2026'}),
    shipment('closed', {status:'Recebido pelo cliente', eta:'20/11/2026'}),
    shipment('different-case', {status:'recebido pelo cliente', eta:'26/11/2026'}),
    shipment('today', {eta:'27/11/2026'}),
  ]}), {now});
  assert.equal(summary.inProgress, 3);
  assert.equal(summary.completed, 1);
  assert.deepEqual(summary.overdueIds, ['open', 'different-case']);
  assert.equal(summary.overdue, 2);
  assert.equal(dashboard.isOverdue(shipment('x'), []), null);
});

test('ETA parsing validates calendars and compares business dates rather than midnight instants', () => {
  assert.equal(dashboard.isOverdue(shipment('brazilian', {eta:'26/11/2026'}), statuses, {now}), true);
  assert.equal(dashboard.isOverdue(shipment('iso', {eta:'2026-11-26'}), statuses, {now}), true);
  assert.equal(dashboard.isOverdue(shipment('current', {eta:'2026-11-27'}), statuses, {now}), false);
  assert.equal(dashboard.isOverdue(shipment('invalid', {eta:'31/11/2026'}), statuses, {now}), false);
  assert.equal(dashboard.isOverdue(shipment('invalid-iso', {eta:'2026-02-30'}), statuses, {now}), false);
  assert.equal(dashboard.isOverdue(shipment('previous-local-day', {eta:'26/11/2026'}), statuses, {now:new Date('2026-11-27T01:00:00Z')}), false);
  assert.equal(dashboard.isOverdue(shipment('leap', {eta:'29/02/2024'}), statuses, {now}), true);
});

test('creation charts accept Firebase timestamp forms and preserve ISO calendar dates', () => {
  const instant = Date.parse('2026-11-26T15:00:00Z');
  const summary = dashboard.summarize(state({shipments:[
    shipment('iso'), shipment('date', {createdAt:new Date(instant)}), shipment('number', {createdAt:instant}),
    shipment('seconds', {createdAt:{seconds:instant/1000, nanoseconds:0}}),
    shipment('underscores', {createdAt:{_seconds:instant/1000, _nanoseconds:500000000}}),
    shipment('calendar', {createdAt:'2026-11-27'}),
    shipment('local-midnight', {createdAt:'2026-11-27T01:00:00Z'}),
    shipment('invalid', {createdAt:'2026-02-31T12:00:00Z'}),
  ]}), {now});
  assert.equal(summary.totalShipments, 8);
  assert.equal(summary.periodShipments, 7);
  assert.equal(summary.invalidCreatedDates, 1);
  assert.equal(summary.series.at(-2).count, 6);
  assert.equal(summary.series.at(-1).count, 1);
  const html = dashboard.render(state({shipments:[shipment('calendar', {createdAt:'2026-11-27'})]}), {now});
  assert.ok(html.includes('27/11/2026'));
});

test('period filters affect chart series only and exclude future or out-of-range records', () => {
  const shipments = [shipment('recent'), shipment('old', {createdAt:'2026-11-01'}), shipment('future', {createdAt:'2026-12-01'})];
  const short = dashboard.summarize(state({shipments, dashboardDays:7}), {now});
  const long = dashboard.summarize(state({shipments, dashboardDays:30}), {now});
  assert.equal(short.series.length, 7);
  assert.equal(long.series.length, 30);
  assert.equal(short.totalShipments, 3);
  assert.equal(long.totalShipments, 3);
  assert.equal(short.periodShipments, 1);
  assert.equal(long.periodShipments, 2);
  assert.equal(dashboard.summarize(state({dashboardDays:'90'}), {now}).series.length, 90);
  assert.equal(dashboard.summarize(state({dashboardDays:999}), {now}).series.length, 30);
});

test('account indicators deduplicate branches and respect the main record for activity and ownership', () => {
  const summary = dashboard.summarize(state({clients:[
    {id:'main-a', uid:'main-a', isMainBranch:true, status:'Ativo', sellerId:'seller-a'},
    {id:'branch-a', accountId:'main-a', status:'Ativo'},
    {id:'main-b', accountId:'main-b', isMainBranch:true, status:'Inativo'},
    {id:'branch-b', accountId:'main-b', status:'Ativo', sellerId:'old-seller'},
    {id:'main-c', status:'Ativo', sellerId:null},
  ]}), {now});
  assert.equal(summary.clientUnits, 5);
  assert.equal(summary.totalAccounts, 3);
  assert.equal(summary.activeAccounts, 2);
  assert.equal(summary.unassignedAccounts, 2);
  assert.deepEqual(summary.unassignedClientIds, ['main-b', 'branch-b', 'main-c']);
});

test('occurrences follow modern report precedence and count valid legacy fallback exactly once', () => {
  const modern = shipment('modern', {issueDescription:'Old duplicate', issueReports:[
    {id:'one', description:'Open', resolved:false}, {id:'two', description:'Closed', resolved:true},
    {id:'photo', photos:['photo.jpg'], resolved:false}, {description:'', photos:[], resolved:false},
  ]});
  const legacy = shipment('legacy', {issueDescription:'Legacy occurrence', issuePhotos:['photo.jpg']});
  const resolved = shipment('resolved', {issueDescription:'Old duplicate', issueReports:[{description:'Handled', resolved:true}]});
  const summary = dashboard.summarize(state({shipments:[modern, legacy, resolved]}), {now});
  assert.equal(summary.pendingIssues, 3);
  assert.deepEqual(summary.issueShipmentIds, ['modern', 'legacy']);
  assert.equal(dashboard.pendingIssues(resolved).length, 0);
});

test('stale data stays identifiable without replacing the last successful values with zero', () => {
  const data = state({shipments:[shipment('one')], errors:{shipments:'Timeout', clients:'Failed'}});
  const summary = dashboard.summarize(data, {now});
  assert.equal(summary.totalShipments, 1);
  assert.deepEqual(summary.staleResources, ['shipments', 'clients']);
  const html = dashboard.render(data, {now});
  assert.ok(html.includes('Última consulta disponível; atualização pendente.'));
  assert.ok(html.includes('Parte dos indicadores mantém a última consulta'));
});

test('status distribution uses actual counts, keeps unknown status visible and rejects unsafe colors', () => {
  const unsafe = '"><script>alert(1)</script>';
  const summary = dashboard.summarize(state({
    statuses:[{name:'Saída confirmada', color:unsafe}, {name:'Recebido pelo cliente', isFinal:true, color:'#258149'}],
    shipments:[shipment('one'), shipment('two'), shipment('three', {status:'Recebido pelo cliente'}), shipment('four', {status:''})],
  }), {now});
  assert.deepEqual(summary.distribution.map(item => [item.name,item.count]), [['Saída confirmada',2], ['Recebido pelo cliente',1], ['Sem status',1]]);
  assert.ok(summary.distribution.every(item => /^#[a-f0-9]{6}$/i.test(item.color)));
  assert.equal(summary.distribution.find(item => item.name === 'Recebido pelo cliente').color, '#258149');
});

test('rendering escapes stored records and names while preserving detail and navigation actions', () => {
  const xss = '<script>alert(1)</script>';
  const data = state({shipments:[shipment('one" data-injected="true', {code:xss, status:xss, clientName:xss})]});
  const html = dashboard.render(data, {now, isAdmin:true, user:{displayName:xss}});
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('data-action="shipment-detail"'));
  assert.ok(html.includes('data-id="one&quot; data-injected=&quot;true"'));
  assert.ok(!html.includes('data-id="one" data-injected="true"'));
  assert.ok(html.includes('data-dashboard-period'));
  assert.ok(html.includes('data-dashboard-filter="issues"'));
  assert.ok(html.includes('data-dashboard-filter="overdue"'));
});

test('seller shortcuts remain scoped and read-only mode never enables creation', () => {
  const seller = dashboard.render(state({}), {now, isAdmin:false, readOnly:true});
  assert.ok(!seller.includes('data-dashboard-link="reports"'));
  assert.ok(!seller.includes('data-dashboard-filter="unassigned"'));
  assert.ok(!seller.includes('data-dashboard-link="users"'));
  assert.ok(!seller.includes('data-dashboard-link="catalog"'));
  assert.match(seller, /data-action="client-new" disabled aria-disabled="true"/);
  const admin = dashboard.render(state({}), {now, isAdmin:true});
  assert.ok(admin.includes('data-dashboard-link="reports"'));
  assert.ok(admin.includes('data-dashboard-filter="unassigned"'));
});

test('recent shipments are sorted on a copy, limited to five, and summary never mutates source state', () => {
  const data = state({shipments:Array.from({length:8}, (_,index) => shipment('shipment-'+index, {createdAt:`2026-11-${String(11+index).padStart(2,'0')}T12:00:00Z`}))});
  const before = JSON.stringify(data);
  const summary = dashboard.summarize(data, {now});
  assert.deepEqual(summary.recentShipments.map(item => item.id), ['shipment-7','shipment-6','shipment-5','shipment-4','shipment-3']);
  dashboard.render(data, {now});
  assert.equal(JSON.stringify(data), before);
});
