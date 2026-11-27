import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

// This check has no authentication or mutation path. Both catalog calls use GET.
const workspace = path.resolve(import.meta.dirname, '..');
const sourceOrigin = 'https://megabox-production.up.railway.app';
const catalogPath = '/api/catalog?limit=200';
const originIndex = process.argv.indexOf('--origin');
const reportFile = path.join(workspace, 'docs', 'VALIDACAO-PUBLICA.json');
const canonical = value => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
const project = items => items.map(({ imageUrls, ...persisted }) => persisted).sort((a, b) => String(a.id).localeCompare(String(b.id)));
const hash = value => createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
let child;
let childExit;
let temporary;
let serverLogs = '';
let phpOrigin;
let output;

async function availablePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}
async function publicCatalog(origin) {
  const response = await fetch(origin + catalogPath, { method: 'GET', redirect: 'error', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 200, `Catálogo público retornou HTTP ${response.status}.`);
  const data = await response.json();
  assert.ok(Array.isArray(data.items), 'Resposta pública deve conter items.');
  assert.ok(data.items.every(item => item && typeof item.id === 'string'), 'Todos os itens públicos devem possuir ID.');
  return data.items;
}

try {
  if (originIndex >= 0) {
    const target = new URL(process.argv[originIndex + 1]);
    assert.ok(['http:', 'https:'].includes(target.protocol) && !target.username && !target.password, 'A origem PHP deve ser HTTP(S), sem credenciais.');
    phpOrigin = target.origin;
  } else {
    await mkdir(path.join(workspace, '.runtime'), { recursive: true });
    temporary = await mkdtemp(path.join(workspace, '.runtime', 'live-readonly-'));
    const portable = path.join(workspace, '.runtime', 'php83', 'php.exe');
    const php = process.env.PHP_BINARY || (existsSync(portable) ? portable : 'php');
    const args = php === portable ? ['-n', '-d', `extension_dir=${path.dirname(php)}/ext`, '-d', 'extension=curl', '-d', 'extension=openssl'] : [];
    const port = await availablePort();
    phpOrigin = `http://127.0.0.1:${port}`;
    args.push('-S', `127.0.0.1:${port}`, '-t', 'public_html', 'public_html/index.php');
    child = spawn(php, args, { cwd: workspace, env: { ...process.env, MEGABOX_API_MODE: 'proxy', MEGABOX_API_BASE_URL: sourceOrigin, MEGABOX_STORAGE_PATH: temporary }, stdio: ['ignore', 'pipe', 'pipe'] });
    childExit = new Promise(resolve => { child.once('close', resolve); child.once('error', error => { serverLogs += error.message; resolve(); }); });
    child.stdout.on('data', chunk => { serverLogs += chunk; });
    child.stderr.on('data', chunk => { serverLogs += chunk; });
    let ready = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      if (child.exitCode !== null) break;
      try { if ((await fetch(phpOrigin + '/robots.txt', { signal: AbortSignal.timeout(1000) })).ok) { ready = true; break; } } catch {}
      await delay(100);
    }
    assert.ok(ready, 'O servidor PHP local não iniciou. Verifique PHP_BINARY e extensões cURL/OpenSSL.');
  }
  const [source, forwarded] = await Promise.all([publicCatalog(sourceOrigin), publicCatalog(phpOrigin)]);
  const sourceIds = source.map(item => item.id).sort();
  const forwardedIds = forwarded.map(item => item.id).sort();
  const idsMatch = JSON.stringify(sourceIds) === JSON.stringify(forwardedIds);
  const sourceHash = hash(project(source));
  const metadataMatch = sourceHash === hash(project(forwarded));
  const signedImages = [...new Set(forwarded.flatMap(item => Array.isArray(item.imageUrls) ? item.imageUrls : []))];
  let readableSignedImages = 0;
  for (const url of signedImages) {
    const imageUrl = new URL(url);
    assert.equal(imageUrl.origin, 'https://storage.googleapis.com', 'O catálogo retornou uma origem inesperada para a imagem assinada.');
    // Signed read URLs use GET in the signature, so HEAD would not be an
    // equivalent check. Request one byte and retain no media on disk.
    const response = await fetch(imageUrl, { method: 'GET', headers: { Range: 'bytes=0-0' }, signal: AbortSignal.timeout(30000) });
    const readable = response.status === 200 || response.status === 206;
    await response.body?.cancel();
    assert.ok(readable, `Uma imagem pública assinada retornou HTTP ${response.status}.`);
    readableSignedImages += 1;
  }
  const types = {};
  for (const item of source) { const type = typeof item.type === 'string' ? item.type : 'unknown'; types[type] = (types[type] || 0) + 1; }
  output = {
    ok: idsMatch && metadataMatch,
    checkedAtUtc: new Date().toISOString(),
    source: sourceOrigin,
    scope: 'Somente catálogo público; sem login, dados pessoais de clientes/vendedores ou mutações.',
    maximumRecordsRequested: 200,
    recordsReturned: source.length,
    types,
    persistedFieldNames: [...new Set(source.flatMap(item => Object.keys(item).filter(key => key !== 'imageUrls')))].sort(),
    signedImageUrlsReturned: source.reduce((total, item) => total + (Array.isArray(item.imageUrls) ? item.imageUrls.length : 0), 0),
    signedImagesReadByGet: readableSignedImages,
    sameIdsThroughPhp: idsMatch,
    samePersistedMetadataThroughPhp: metadataMatch,
    persistedMetadataSha256: sourceHash,
    ignoredGeneratedFields: ['imageUrls'],
    catalogGetRequests: 2,
    storageGetRequests: signedImages.length,
    productionWriteRequests: 0,
    credentialsUsed: false,
    validationLimit: 'Não valida login, registros privados, uploads, e-mails ou pixels nas contas de produção.',
  };
  assert.ok(idsMatch, 'IDs do catálogo divergiram entre a API atual e o PHP.');
  assert.ok(metadataMatch, 'Metadados persistidos divergiram entre a API atual e o PHP; execute novamente se o catálogo foi alterado durante a comparação.');
  assert.ok(!/Fatal error|Uncaught|Warning:/.test(serverLogs), 'O servidor PHP registrou erro durante a leitura pública.');
  await mkdir(path.dirname(reportFile), { recursive: true });
  await writeFile(reportFile, JSON.stringify(output, null, 2) + '\n', 'utf8');
  process.stdout.write(JSON.stringify(output, null, 2) + '\n');
} finally {
  if (child) { if (child.exitCode === null) child.kill(); await childExit; }
  if (temporary) {
    assert.ok(path.resolve(temporary).startsWith(path.join(workspace, '.runtime') + path.sep), 'Caminho temporário fora do workspace.');
    await rm(temporary, { recursive: true, force: true });
  }
}
