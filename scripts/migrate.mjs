import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The supplied export is evidence and input data. Its documents are not executed.
const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.join(workspace, 'original');
const outputRoot = path.join(workspace, 'public_html');
const pagesRoot = path.join(outputRoot, '_app', 'pages');
const docsRoot = path.join(workspace, 'docs');
const upstream = 'https://megabox-production.up.railway.app';
const siteOrigin = 'https://www.grupomegabox.com.br';
const copiedExtensions = new Set([
  '.avif', '.css', '.gif', '.glb', '.ico', '.jpeg', '.jpg', '.js', '.json',
  '.map', '.mp4', '.png', '.svg', '.txt', '.webp', '.woff2', '.xml',
]);
const textExtensions = new Set(['.css', '.js', '.json', '.map', '.svg', '.txt', '.xml']);
const excludedExtensions = new Set(['.md', '.docx', '.ini', '.bak', '.php']);
const sourceFiles = [];
const records = [];
const routes = {};
const routeDetails = [];

const slash = value => value.split(path.sep).join('/');
const sha256 = value => createHash('sha256').update(value).digest('hex');
const xmlEscape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

async function collect(directory) {
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, item.name);
    if (item.isSymbolicLink()) throw new Error(`Link simbólico não permitido na origem: ${absolute}`);
    if (item.isDirectory()) await collect(absolute);
    else if (item.isFile()) sourceFiles.push(absolute);
  }
}

function replaceCount(text, expression, replacement, id, changes) {
  let count = 0;
  const result = text.replace(expression, (...args) => {
    count += 1;
    return typeof replacement === 'function' ? replacement(...args) : replacement;
  });
  if (count) changes.push({ id, ocorrencias: count });
  return result;
}

function fixLinks(text, changes) {
  let result = replaceCount(text, /(?:é|%C3%A9)text=/gi, '?text=', 'whatsapp_interrogacao', changes);
  result = replaceCount(result, /\/imagens_megabox\/palete-usado\.jpg/g,
    '/imagens_megabox/palete-usado.png', 'imagem_palete_usado_existente', changes);
  return result;
}

function htmlAttribute(tag, name) {
  return tag.match(new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, 'i'))?.[2] ?? null;
}

function canonicalOf(html) {
  for (const item of html.matchAll(/<link\b[^>]*>/gi)) {
    if (htmlAttribute(item[0], 'rel')?.toLowerCase() === 'canonical') {
      return htmlAttribute(item[0], 'href');
    }
  }
  return null;
}

function descriptionOf(html) {
  for (const item of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (htmlAttribute(item[0], 'name')?.toLowerCase() === 'description') {
      return htmlAttribute(item[0], 'content');
    }
  }
  return null;
}

function routeOf(relative) {
  if (relative === 'index.html') return '/';
  if (relative.endsWith('/index.html')) return `/${relative.slice(0, -'/index.html'.length)}`;
  return `/${relative}`;
}

async function outputFile(relative, bytes) {
  const destination = path.join(outputRoot, relative);
  const resolvedRoot = path.resolve(outputRoot) + path.sep;
  if (!path.resolve(destination).startsWith(resolvedRoot)) throw new Error('Destino fora de public_html.');
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
}

await stat(sourceRoot);
await collect(sourceRoot);
sourceFiles.sort((a, b) => slash(path.relative(sourceRoot, a)).localeCompare(slash(path.relative(sourceRoot, b)), 'en'));

for (const absolute of sourceFiles) {
  const relative = slash(path.relative(sourceRoot, absolute));
  const extension = path.extname(relative).toLowerCase();
  const original = await readFile(absolute);
  const record = { origem: relative, bytesOrigem: original.length, sha256Origem: sha256(original) };
  const excluded = relative === '.htaccess' || excludedExtensions.has(extension) || /(^|\/)\.env(?:\.|$)/i.test(relative);
  if (excluded) {
    records.push({ ...record, acao: 'excluido', motivo: relative === '.htaccess' ? 'configuracao_substituida_pelo_php' : 'documento_backup_ou_configuracao_da_exportacao' });
    continue;
  }
  const changes = [];
  let final = original;
  let destination = relative;
  let action = 'copiado';
  if (extension === '.html') {
    const html = original.toString('utf8');
    const fixed = fixLinks(html, changes);
    final = Buffer.from(fixed, 'utf8');
    const snapshot = relative.slice(0, -'.html'.length) + '.php';
    destination = `_app/pages/${snapshot}`;
    action = 'snapshot_php';
    const route = routeOf(relative);
    if (Object.hasOwn(routes, route)) throw new Error(`Rota duplicada: ${route}`);
    routes[route] = snapshot;
    const canonical = canonicalOf(html);
    routeDetails.push({
      rota: route,
      snapshot,
      origem: relative,
      canonical,
      publica: canonical !== null,
      titulo: html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? null,
      descricao: descriptionOf(html),
      dadosEstruturados: /<script\b[^>]*type=["']application\/ld\+json["']/i.test(html),
      scriptsNext: [...html.matchAll(/<script\b[^>]*src=["']\/_next\//gi)].length,
    });
  } else {
    if (!copiedExtensions.has(extension)) throw new Error(`Tipo de arquivo não classificado: ${relative}`);
    if (textExtensions.has(extension)) {
      let text = fixLinks(original.toString('utf8'), changes);
      if (extension === '.js') {
        text = replaceCount(text, /https:\/\/megabox-production\.up\.railway\.app/g, '', 'api_mesma_origem_php', changes);
      }
      final = Buffer.from(text, 'utf8');
    }
  }
  if (relative !== 'sitemap.xml') await outputFile(destination, final);
  records.push({ ...record, destino: destination, acao: action, bytesDestino: final.length, sha256Destino: sha256(final), alteracoes: changes });
}

const sortedRoutes = Object.fromEntries(Object.entries(routes).sort(([a], [b]) => a.localeCompare(b, 'en')));
await mkdir(pagesRoot, { recursive: true });
await outputFile('_app/routes.json', JSON.stringify(sortedRoutes, null, 2) + '\n');

const originalSitemap = await readFile(path.join(sourceRoot, 'sitemap.xml'), 'utf8');
const oldSitemapEntries = new Map();
for (const match of originalSitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
  const loc = match[1].match(/<loc>(.*?)<\/loc>/)?.[1];
  if (loc) oldSitemapEntries.set(loc, match[1]);
}
const publicRoutes = routeDetails.filter(item => item.publica).sort((a, b) => a.rota.localeCompare(b.rota, 'en'));
const publicCanonicals = new Set();
const sitemapBlocks = publicRoutes.map(item => {
  const canonical = new URL(item.canonical);
  if (canonical.origin !== siteOrigin) throw new Error(`Canonical externo inesperado: ${item.canonical}`);
  const normalizedPath = canonical.pathname.replace(/\/+$/, '') || '/';
  if (normalizedPath !== item.rota) throw new Error(`Canonical e rota divergem: ${item.rota}`);
  if (publicCanonicals.has(item.canonical)) throw new Error(`Canonical duplicado: ${item.canonical}`);
  publicCanonicals.add(item.canonical);
  const previous = oldSitemapEntries.get(item.canonical);
  const lastmod = previous?.match(/<lastmod>(.*?)<\/lastmod>/)?.[1];
  const changefreq = previous?.match(/<changefreq>(.*?)<\/changefreq>/)?.[1] ?? (item.rota === '/' ? 'weekly' : 'monthly');
  const priority = previous?.match(/<priority>(.*?)<\/priority>/)?.[1] ?? (item.rota === '/' ? '1.00' : '0.80');
  return `  <url>\n    <loc>${xmlEscape(item.canonical)}</loc>\n${lastmod ? `    <lastmod>${xmlEscape(lastmod)}</lastmod>\n` : ''}    <changefreq>${xmlEscape(changefreq)}</changefreq>\n    <priority>${xmlEscape(priority)}</priority>\n  </url>`;
});
const sitemap = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapBlocks.join('\n')}\n</urlset>\n`, 'utf8');
await outputFile('sitemap.xml', sitemap);
const sitemapRecord = records.find(item => item.origem === 'sitemap.xml');
Object.assign(sitemapRecord, { acao: 'sitemap_reconciliado', bytesDestino: sitemap.length, sha256Destino: sha256(sitemap), alteracoes: [{ id: 'somente_paginas_publicas_existentes', urls: publicRoutes.length }] });

// Reapply reviewed client fixes after rewriting API origins. Hash the final
// bytes, so a new migration cannot silently restore the exported bugs.
await import('./refine-client-ui.mjs');
const clientUiPatches = JSON.parse(await readFile(path.join(docsRoot, 'CLIENT_UI_PATCHES.json'), 'utf8'));
for (const patch of clientUiPatches.patches) {
  const destination = `_next/static/chunks/${patch.file}`;
  const record = records.find(item => item.destino === destination);
  if (!record) throw new Error(`Chunk refinado fora do inventário: ${patch.file}`);
  const final = await readFile(path.join(outputRoot, destination));
  if (sha256(final) !== patch.sha256) throw new Error(`Hash de refinamento divergente: ${patch.file}`);
  record.bytesDestino = final.length;
  record.sha256Destino = patch.sha256;
  record.alteracoes.push({ id: 'portal_cliente_refinado', ocorrencias: patch.changes.length, documento: 'docs/CLIENT_UI_PATCHES.json' });
}

const duplicateGroups = new Map();
for (const record of records.filter(item => item.acao === 'snapshot_php')) {
  const paths = duplicateGroups.get(record.sha256Origem) ?? [];
  paths.push(record.origem);
  duplicateGroups.set(record.sha256Origem, paths);
}
const changeTotals = {};
for (const record of records) for (const change of record.alteracoes ?? []) {
  changeTotals[change.id] = (changeTotals[change.id] ?? 0) + (change.ocorrencias ?? 1);
}
const inventory = {
  formato: 1,
  gerador: 'scripts/migrate.mjs',
  algoritmoHashes: 'SHA-256',
  origem: 'original/',
  destino: 'public_html/',
  backendOriginal: upstream,
  backendMigrado: '/api/* na mesma origem, encaminhado pela camada PHP',
  posProcessamentoCliente: { gerador: 'scripts/refine-client-ui.mjs', registro: 'docs/CLIENT_UI_PATCHES.json', hashesDestinoIncluemRefinamentos: true },
  totais: {
    arquivosOrigem: records.length,
    snapshotsPhp: routeDetails.length,
    paginasPublicasCanonical: publicRoutes.length,
    paginasPrivadas: routeDetails.filter(item => /^\/(?:login|cadastro|painel)(?:\/|$)/.test(item.rota)).length,
    documentosErro: routeDetails.filter(item => /^\/(?:404(?:\.html)?|_not-found)$/.test(item.rota)).length,
    cidades: routeDetails.filter(item => item.rota.startsWith('/paletes-em-')).length,
    paginasSemRuntimeNext: routeDetails.filter(item => item.scriptsNext === 0).length,
    assetsCopiados: records.filter(item => item.acao === 'copiado').length,
    arquivosExcluidos: records.filter(item => item.acao === 'excluido').length,
    bytesOrigem: records.reduce((total, item) => total + item.bytesOrigem, 0),
  },
  rastreamentosPreservados: [
    { tipo: 'Google Tag Manager', id: 'GTM-K6QFSTZ8', presencaOriginal: '251 HTML; códigos e noscript preservados' },
    { tipo: 'Google Analytics 4 / Firebase', id: 'G-5M8QLR381L', presencaOriginal: 'chunks compartilhados das 63 páginas com runtime Next' },
    { tipo: 'Google Ads', id: 'AW-470113994', presencaOriginal: '/login/cliente e cinco páginas de painel' },
    { tipo: 'Meta Pixel', id: '1424301446062420', presencaOriginal: '/login/cliente e cinco páginas de painel' },
  ],
  alteracoesTotais: changeTotals,
  sitemap: {
    urlsOriginais: oldSitemapEntries.size,
    urlsGeradas: publicRoutes.length,
    adicionadas: [...publicCanonicals].filter(url => !oldSitemapEntries.has(url)),
    removidasPorNaoTerPaginaPublica: [...oldSitemapEntries.keys()].filter(url => !publicCanonicals.has(url)),
    observacao: 'Nenhuma página, texto jurídico ou produto ausente foi inventado para completar URLs antigas.',
  },
  duplicatasHtmlExatas: [...duplicateGroups.values()].filter(items => items.length > 1),
  correcoesOuCompatibilidadesDaCamadaPhp: [
    '/index.html deve continuar resolvendo a página inicial; um auxiliar original busca essa URL.',
    '/sobre e /contato eram links quebrados e devem ter aliases compatíveis no roteador.',
    'Páginas privadas originais permanecem como referência; o roteador pode substituí-las pelo painel PHP.',
  ],
  limitesDeVerificacao: [
    'Este gerador verifica caminhos, hashes, rotas, canonicals e transformação dos arquivos.',
    'Preservação de código não comprova acesso ao backend, autenticação, entrega de e-mails ou conversões nos serviços externos.',
    'A validação funcional e visual da aplicação PHP deve ser registrada separadamente.',
  ],
  rotas: routeDetails.sort((a, b) => a.rota.localeCompare(b.rota, 'en')),
  arquivos: records,
};
await mkdir(docsRoot, { recursive: true });
await writeFile(path.join(docsRoot, 'INVENTARIO.json'), JSON.stringify(inventory, null, 2) + '\n');
console.log(JSON.stringify({
  origem: sourceRoot,
  destino: outputRoot,
  ...inventory.totais,
  alteracoesTotais: changeTotals,
  sitemapUrls: publicRoutes.length,
  inventario: path.join(docsRoot, 'INVENTARIO.json'),
}, null, 2));
