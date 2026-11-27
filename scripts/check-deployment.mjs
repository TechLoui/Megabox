// Read-only checks against public endpoints; no credentials and no business writes.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = 'https://megabox-production.up.railway.app';
const runtime = path.join(root, '.runtime', 'deploy');
await fs.mkdir(runtime, { recursive: true });
const canonical = value => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
const sha = value => createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
async function get(route) {
  const response = await fetch(base + route, { signal: AbortSignal.timeout(30000), redirect: 'error' });
  const body = await response.text();
  let json; try { json = JSON.parse(body); } catch {}
  return { status: response.status, json };
}
const [health, catalog, protectedRoute, integration] = await Promise.all([
  get('/api/health'), get('/api/catalog'), get('/api/clients'), get('/api/integrations/bubble/v2/status')
]);
if (health.status !== 200 || catalog.status !== 200 || !Array.isArray(catalog.json?.items)) throw Error('Health ou catálogo público indisponível.');
if (protectedRoute.status !== 401) throw Error('A rota privada não recusou o acesso sem autenticação.');
const items = catalog.json.items;
const persisted = items.map(({ imageUrls, ...rest }) => rest).sort((a, b) => String(a.id).localeCompare(String(b.id), 'en'));
const report = {
  checked_at_utc: new Date().toISOString(), base_url: base,
  health_status: health.status, catalog_status: catalog.status,
  catalog_items: items.length, catalog_persisted_fields_sha256: sha(persisted),
  private_route_without_credentials_status: protectedRoute.status,
  integration_status: integration.status,
  integration_error: integration.json?.error ?? null,
  writes_performed: false,
};
{
  // Signed URLs vary on each request. This snapshot is not a before/after
  // proof of all persisted business records or a database backup.
  const expectDisabled = process.env.EXPECT_INTEGRATION_DISABLED === '1';
  if (expectDisabled ? integration.status !== 503 || integration.json?.error !== 'integration_disabled' : integration.status !== 401 || integration.json?.error !== 'invalid_api_key') throw Error('A v2 não respondeu conforme o estado de ativação esperado.');
  const samples = items.flatMap(item => Array.isArray(item.imageUrls) ? item.imageUrls : []).slice(0, 3);
  report.signed_image_samples = [];
  for (const url of samples) {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'storage.googleapis.com') throw Error('Host de imagem assinada inesperado.');
    const response = await fetch(url, { headers: { Range: 'bytes=0-15' }, signal: AbortSignal.timeout(30000), redirect: 'error' });
    const bytes = await response.arrayBuffer();
    if (response.status !== 206 || bytes.byteLength !== 16) throw Error('Amostra assinada de imagem não passou.');
    report.signed_image_samples.push({ status: response.status, bytes: bytes.byteLength });
  }
  await fs.writeFile(path.join(runtime, 'public-latest.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log(JSON.stringify(report, null, 2));
