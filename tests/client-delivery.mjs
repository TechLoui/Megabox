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
console.log(JSON.stringify({ok:true,checks,verified:['actual PHP router snapshot output','support loaded before client chunks','current SHA versions on repaired script and preload URLs','tracking retained'],productionRequests:0},null,2));
