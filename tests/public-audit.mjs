import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicRoot = path.resolve(process.argv[2] ?? path.join(workspace, 'public_html'));
const originalRoot = path.resolve(process.argv[3] ?? path.join(workspace, 'original'));
const failures = [];
const warnings = [];
const check = (condition, message) => { if (!condition) failures.push(message); };
const walk = directory => fs.readdirSync(directory, { withFileTypes: true }).flatMap(item => {
  const target = path.join(directory, item.name);
  return item.isDirectory() ? walk(target) : [target];
});
const slash = value => value.replaceAll('\\', '/');
const routeFor = filename => {
  let value = '/' + slash(path.relative(originalRoot, filename));
  value = value.replace(/\/index\.html$/, '');
  return value || '/';
};
const normalizedRoute = route => ('/' + route.replace(/^\/+|\/+$/g, '')).replace(/\/index\.(?:html|php)$/, '') || '/';
const fixes = source => source
  .replace(/5562993837165(?:étext=|%C3%A9text=)/g, '5562993837165?text=')
  .replaceAll('/imagens_megabox/palete-usado.jpg', '/imagens_megabox/palete-usado.png')
  .replaceAll('https://megabox-production.up.railway.app', '');
const trackingIds = source => [...new Set(source.match(/GTM-[A-Z0-9]+|AW-\d+|1424301446062420/g) ?? [])].sort();

if (!fs.existsSync(publicRoot) || !fs.existsSync(originalRoot)) {
  process.stderr.write('Uso: node tests/public-audit.mjs [public_html] [original]\nAs duas pastas precisam existir.\n');
  process.exit(1);
}
const manifestPath = path.join(publicRoot, '_app', 'routes.json');
if (!fs.existsSync(manifestPath)) {
  process.stderr.write(`Manifesto ausente: ${manifestPath}\n`);
  process.exit(1);
}
const routes = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
check(routes && typeof routes === 'object' && !Array.isArray(routes), 'routes.json deve mapear rota para snapshot PHP.');
const originalPages = walk(originalRoot).filter(file => file.endsWith('.html'));
const routeMap = new Map(Object.entries(routes).map(([route, file]) => [normalizedRoute(route), file]));
check(originalPages.length === 251, `A referência esperada tem 251 páginas; encontradas ${originalPages.length}.`);
check(Object.keys(routes).length === originalPages.length, `Quantidade de rotas divergente: original=${originalPages.length}, PHP=${Object.keys(routes).length}.`);
let snapshots = 0;
let assetReferences = 0;
const knownMissing = new Map();
for (const originalFile of originalPages) {
  const route = normalizedRoute(routeFor(originalFile));
  const snapshotName = routeMap.get(route);
  check(typeof snapshotName === 'string', `Rota não preservada: ${route}`);
  if (typeof snapshotName !== 'string') continue;
  const snapshotsRoot = path.resolve(publicRoot, '_app', 'pages');
  const snapshotFile = path.resolve(snapshotsRoot, snapshotName);
  check(snapshotFile.startsWith(snapshotsRoot + path.sep), `Snapshot fora da pasta permitida: ${route}`);
  if (!snapshotFile.startsWith(snapshotsRoot + path.sep)) continue;
  check(fs.existsSync(snapshotFile), `Snapshot ausente: ${route} -> ${snapshotName}`);
  if (!fs.existsSync(snapshotFile)) continue;
  snapshots += 1;
  const original = fs.readFileSync(originalFile, 'utf8');
  const snapshot = fs.readFileSync(snapshotFile, 'utf8');
  check(fixes(snapshot) === fixes(original), `Markup alterado além das correções previstas: ${route}`);
  check(JSON.stringify(trackingIds(snapshot)) === JSON.stringify(trackingIds(original)), `Rastreadores divergentes: ${route}`);
  for (const [, reference] of snapshot.matchAll(/(?:src|href)="(\/(?!\/)[^"?#]*)/g)) {
    let decoded;
    try { decoded = decodeURIComponent(reference.replaceAll('&amp;', '&')); } catch { continue; }
    if (!/\.(?:js|css|woff2?|ttf|otf|eot|svg|png|jpe?g|avif|webp|gif|ico|mp4|webm|glb)$/i.test(decoded)) continue;
    assetReferences += 1;
    const target = path.resolve(publicRoot, '.' + decoded);
    check(target.startsWith(publicRoot + path.sep), `Asset fora da raiz: ${decoded}`);
    if (fs.existsSync(target)) continue;
    const existedOriginally = fs.existsSync(path.resolve(originalRoot, '.' + decoded));
    if (!existedOriginally) knownMissing.set(decoded, (knownMissing.get(decoded) ?? 0) + 1);
    else failures.push(`Asset perdido na migração (${route}): ${decoded}`);
  }
}
const publicFiles = walk(publicRoot);
let cssAssetReferences = 0;
for (const filename of publicFiles.filter(file => file.endsWith('.css'))) {
  const source = fs.readFileSync(filename, 'utf8');
  const originalStylesheet = path.join(originalRoot, path.relative(publicRoot, filename));
  const originalSource = fs.existsSync(originalStylesheet) ? fs.readFileSync(originalStylesheet, 'utf8') : '';
  for (const [, reference] of source.matchAll(/url\(\s*['"]?([^'"\)]+)['"]?\s*\)/g)) {
    const raw = reference.trim();
    if (/^(data:|https?:|\/\/|#)/i.test(raw)) continue;
    let decoded;
    try { decoded = decodeURIComponent(raw.split(/[?#]/)[0]); } catch { continue; }
    if (!decoded) continue;
    cssAssetReferences += 1;
    const target = decoded.startsWith('/') ? path.resolve(publicRoot, '.' + decoded) : path.resolve(path.dirname(filename), decoded);
    check(target.startsWith(publicRoot + path.sep), `Asset CSS fora da raiz: ${raw}`);
    if (fs.existsSync(target)) continue;
    const originalTarget = path.resolve(originalRoot, path.relative(publicRoot, target));
    if (originalSource.includes(raw) && !fs.existsSync(originalTarget)) knownMissing.set(raw, (knownMissing.get(raw) ?? 0) + 1);
    else failures.push(`Asset CSS ausente em ${slash(path.relative(publicRoot, filename))}: ${raw}`);
  }
}
for (const filename of publicFiles.filter(file => file.endsWith('.js'))) {
  const source = fs.readFileSync(filename, 'utf8');
  const relative = slash(path.relative(publicRoot, filename));
  // The bridge recognizes this one legacy origin to reroute stale cached
  // bundles. tests/compat.mjs verifies it never uses that origin as a target.
  const legacyMatcher = relative === 'assets/php-compat.js' && source.split('https://megabox-production.up.railway.app').length === 2;
  check(legacyMatcher || !source.includes('https://megabox-production.up.railway.app'), `Destino Railway fixo permanece em ${relative}`);
}
for (const [asset, count] of knownMissing) warnings.push(`Asset já ausente na referência: ${asset} (${count} referências).`);
const report = { ok: failures.length === 0, originalPages: originalPages.length, routes: Object.keys(routes).length, snapshotsChecked: snapshots, assetReferencesChecked: assetReferences, cssAssetReferencesChecked: cssAssetReferences, warnings, failures };
process.stdout.write(JSON.stringify(report, null, 2) + '\n');
process.exitCode = failures.length ? 1 : 0;
