import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),php=process.env.PHP_BINARY||fileURLToPath(new URL('.runtime/php83/php.exe',root)),router=fileURLToPath(new URL('public_html/index.php',root)).replaceAll('\\','/');
const sha=data=>createHash('sha256').update(data).digest('hex').slice(0,12);
const scripts=['7233ab4cb7798741.railwayfix1.js','94d2a6712199a13d.js','87549cb0fae3c0db.js'];
const expected=Object.fromEntries(await Promise.all(scripts.map(async name=>[name,sha(await readFile(new URL('public_html/_next/static/chunks/'+name,root)))])));
const helperHash=sha(await readFile(new URL('public_html/assets/client-portal-support.js',root))),compatHash=sha(await readFile(new URL('public_html/assets/php-compat.js',root)));let checks=0;
const clientStyleHash=sha(await readFile(new URL('public_html/assets/client-polish.css',root)));
const mobileStyleHash=sha(await readFile(new URL('public_html/assets/client-mobile.css',root))),mobileScriptHash=sha(await readFile(new URL('public_html/assets/client-mobile-nav.js',root)));
for(const route of ['/login/cliente','/painel/cliente','/cadastro/cliente']){
 // Render only local exported views. No browser, Firebase or upstream is used.
 const html=execFileSync(php,['-r',`$_SERVER['REQUEST_URI']='${route}';$_SERVER['REQUEST_METHOD']='GET';include '${router}';`],{encoding:'utf8',env:{...process.env,MEGABOX_READ_ONLY:'0',MEGABOX_STORAGE_PATH:fileURLToPath(new URL('.runtime/client-delivery-'+process.pid,root))}});
 if(route==='/painel/cliente'){
  assert.ok(html.includes('data-megabox-panel="client"')&&html.includes(`/assets/client-polish.css?v=${clientStyleHash}`),'client panel receives the scoped current stylesheet');checks++;
  const head=html.slice(0,html.indexOf('</head>'));
  assert.ok(head.lastIndexOf('/assets/client-polish.css?v=')>head.lastIndexOf('/_next/static/css/'),'new skin follows the original CSS without replacing it');checks++;
  assert.ok(head.includes(`/assets/client-mobile.css?v=${mobileStyleHash}`)&&head.includes(`/assets/client-mobile-nav.js?v=${mobileScriptHash}" defer`),'client dock assets are current and initialized without blocking the published bundle');checks++;
 }else{assert.ok(!html.includes('/assets/client-polish.css')&&!html.includes('data-megabox-panel="client"')&&!html.includes('/assets/client-mobile'),'panel styling and dock never leak to login or registration');checks++;}
 if(route==='/login/cliente'){
  assert.ok(html.includes('name="role" value="auto"')&&html.includes('data-client-auth-src="/assets/client-auth.js?v='),'client route uses unified PHP login and native SDK bridge');checks++;
  assert.ok(!html.includes('turbopack')&&html.includes('/assets/intro.js?v=1')&&html.includes('GTM-K6QFSTZ8'),'client login preserves intro/tracking without old React form');checks++;
  for(const pixel of ['AW-470113994','1424301446062420']){assert.ok(html.includes(pixel),'client login keeps its existing advertising pixel: '+pixel);checks++;}
  continue;
 }
 assert.ok(html.includes(`/assets/client-portal-support.js?v=${helperHash}`),route+' helper version');checks++;
 assert.ok(html.includes(`/assets/php-compat.js?v=${compatHash}`),route+' compatibility version');checks++;
 const helperPosition=html.indexOf('/assets/client-portal-support.js?v=');
 for(const tag of html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="([^"]+)"[^>]*>/gi)){
  for(const name of scripts){if(!tag[1].includes('/'+name))continue;assert.equal(tag[1],`/_next/static/chunks/${name}?v=${expected[name]}`,route+' script/preload cache version');assert.ok(helperPosition<tag.index,route+' helper precedes consumer');checks+=2;}
 }
 assert.ok(html.includes('GTM-K6QFSTZ8'),route+' tracker remains');checks++;
}
// Exercise actual PHP injection independently of SDK/browser execution. All
// origin settings below are fictional and no upstream endpoint is requested.
const analyticsHash=sha(await readFile(new URL('public_html/assets/site-analytics.js',root)));
const analyticsCatalogue=JSON.parse(await readFile(new URL('public_html/assets/analytics-pages.json',root),'utf8'));
const publicPaths=analyticsCatalogue.pages.map(page=>page.path);
const publishedRoutes=JSON.parse(await readFile(new URL('public_html/_app/routes.json',root),'utf8'));
for(const scenario of [
 {route:'/',enabled:true,intro:true},
 {route:'/catalogo/',enabled:true,intro:true},
 {route:'/paletes-em-goiania/',enabled:true,intro:false},
 {route:'/painel/cliente/',enabled:false},
 {route:'/cadastro/cliente/',enabled:false},
 {route:'/?heatmap=1',enabled:false,intro:false},
 {route:'/',readOnly:true,enabled:false,intro:true},
 {route:'/pagina-inexistente-analytics-fixture',enabled:false},
]){
 const encoded=Buffer.from(scenario.route).toString('base64');
 const snippet=`$_SERVER['REQUEST_URI']=base64_decode('${encoded}');$_SERVER['REQUEST_METHOD']='GET';$_SERVER['HTTP_HOST']='fixture.example.test';parse_str(parse_url($_SERVER['REQUEST_URI'],PHP_URL_QUERY)??'',$_GET);include '${router}';`;
 const output=execFileSync(php,['-r',snippet],{encoding:'utf8',maxBuffer:16*1024*1024,env:{...process.env,MEGABOX_READ_ONLY:scenario.readOnly?'1':'0',MEGABOX_API_BASE_URL:'https://api.fixture.invalid',MEGABOX_STORAGE_PATH:fileURLToPath(new URL('.runtime/analytics-delivery-'+process.pid,root))}});
 const setting=output.match(/window\.MEGABOX_ANALYTICS=(\{[\s\S]*?\});<\/script>/);
 assert.ok(setting,scenario.route+' receives the public collector or a disabled legacy gate');checks++;
 const config=JSON.parse(setting[1]);assert.equal(config.enabled,scenario.enabled,scenario.route+' enabled state');checks++;
 assert.deepEqual(config.publicPaths,publicPaths,scenario.route+' complete public route catalogue');checks++;
 assert.ok(config.publicPaths.every(path=>!/^\/(?:login|painel|cadastro|api|_system)(?:\/|$)/.test(path)),'private routes never enter collector scope');checks++;
 assert.equal(config.locationEndpoint,scenario.enabled?'https://api.fixture.invalid/api/analytics/location':undefined,'disabled/private previews never request location');checks++;
 const tracker=output.indexOf(`/assets/site-analytics.js?v=${analyticsHash}`),compat=output.indexOf('/assets/php-compat.js?v='),compiled=output.indexOf('/_next/static/chunks/');
 assert.ok(tracker>=0&&tracker<compat&&tracker<compiled,'tracker and disabled gate load before compatibility and cached AppProviders');checks++;
 assert.equal((output.match(/src="\/assets\/site-analytics\.js\?v=/g)||[]).length,1,'collector is injected once');checks++;
 assert.ok(output.includes('GTM-K6QFSTZ8'),'existing Google Tag Manager remains present');checks++;
 if(scenario.enabled){
  const normalized=new URL(scenario.route,'https://fixture.example.test').pathname.replace(/\/$/,'')||'/';
  const snapshot=await readFile(new URL('public_html/_app/pages/'+publishedRoutes[normalized],root),'utf8');
  const marketing=[...snapshot.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/gi)].map(match=>match[0]).filter(script=>/googletagmanager|fbevents|\bfbq\(|\bgtag\(/.test(script));
  assert.ok(marketing.length>0,'original public snapshot has marketing tracking');checks++;
  for(const script of marketing){assert.ok(output.includes(script),'original public marketing script is unchanged');checks++;}
 }
 if(scenario.intro!==undefined){assert.equal(output.includes('rel="preload" as="image" type="image/gif" href="/intro/intro-mobile.gif"'),scenario.intro,'intro preload is preserved on intended pages and absent in heatmap preview');checks++;}
}
console.log(JSON.stringify({ok:true,checks,verified:['actual PHP router snapshot output','support loaded before client chunks','current SHA versions on repaired script and preload URLs','public analytics before compatibility and cached AppProviders','complete public catalogue and disabled private/read-only/heatmap gates','marketing pixels and intro preload retained'],productionRequests:0},null,2));
