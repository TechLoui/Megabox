import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir, readFile, rm} from 'node:fs/promises';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createMockServer} from './mock-upstream.mjs';

const root=path.resolve(import.meta.dirname,'..');
const portable=path.join(root,'.runtime/php83/php.exe');
const php=process.env.PHP_BINARY||(existsSync(portable)?portable:'php');
const storage=path.join(root,'.runtime',`integration-${process.pid}`);
await mkdir(storage,{recursive:true});
const mock=createMockServer();
await new Promise(resolve=>mock.listen(0,'127.0.0.1',resolve));
const upstream=`http://127.0.0.1:${mock.address().port}`;
const port=Number(process.env.TEST_PHP_PORT||18082);
const origin=`http://127.0.0.1:${port}`;
const args=php===portable?['-n','-d',`extension_dir=${path.dirname(php)}/ext`,'-d','extension=curl','-d','extension=openssl']:[];
args.push('-S',`127.0.0.1:${port}`,'-t','public_html','public_html/index.php');
const child=spawn(php,args,{cwd:root,env:{...process.env,MEGABOX_API_BASE_URL:upstream,FIREBASE_AUTH_BASE_URL:`${upstream}/v1`,FIREBASE_TOKEN_BASE_URL:`${upstream}/v1`,MEGABOX_STORAGE_PATH:storage},stdio:['ignore','pipe','pipe']});
let logs='';child.stdout.on('data',d=>logs+=d);child.stderr.on('data',d=>logs+=d);
let cookie='';let checks=0;let lastRequest='startup';
process.on('uncaughtExceptionMonitor',()=>{process.stderr.write('\nÚltima requisição HTTP local: '+lastRequest+'\n');child.kill();mock.close();});
async function request(url,options={}){
 lastRequest=(options.method||'GET')+' '+url.split('?')[0];
 const upstreamResponse=await fetch(origin+url,{...options,redirect:'manual',headers:{...(cookie?{Cookie:cookie}:{}),...options.headers}});
 // Drain even status-only assertions. Large public HTML otherwise leaves the
 // Node HTTP parser paused while the PHP development server closes its socket.
 const bytes=await upstreamResponse.arrayBuffer();
 const response=new Response([204,205,304].includes(upstreamResponse.status)||options.method==='HEAD'?null:bytes,{status:upstreamResponse.status,headers:upstreamResponse.headers});
 const sessionCookie=response.headers.getSetCookie?.().find(x=>x.startsWith('megabox_admin='));
 if(sessionCookie)cookie=sessionCookie.split(';')[0];
 checks++;return response;
}
async function json(url,body,csrf,method='POST'){
 const response=await request(url,{method,headers:{'Content-Type':'application/json',...(csrf?{'X-CSRF-Token':csrf}:{})},body:JSON.stringify(body)});
 const data=await response.json();return {response,data};
}
try{
 let ready=false;for(let i=0;i<60;i++){try{const r=await fetch(origin+'/robots.txt');if(r.ok){ready=true;break;}}catch{}await delay(100);}
 assert.ok(ready,'PHP server did not start: '+logs);
 const routes=JSON.parse(await readFile(path.join(root,'public_html/_app/routes.json'),'utf8'));
 for(const route of Object.keys(routes)){
  const response=await request(route);
  const panel=/^\/painel\/(administrador|vendedor)/.test(route);
  assert.equal(response.status,panel?302:200,`route ${route}`);
  if(!panel){const text=await response.text();assert.match(text,/<!doctype html/i,route);assert.ok(text.includes('GTM-K6QFSTZ8'),`GTM ${route}`);}
 }
 for(const route of ['/_app/config.php','/_app/pages/index.php','/.git/config','/_app/storage/test','/nao-existe'])assert.equal((await request(route)).status,404,route);
 assert.equal((await request('/index.html')).status,200);
 assert.equal((await request('/sobre')).headers.get('location'),'/quem-somos');
 assert.equal((await request('/contato')).headers.get('location'),'/#contato');
 const catalog=await (await request('/api/catalog?limit=2')).json();assert.equal(catalog.items.length,2);
 assert.equal((await request('/api/admin/clients')).status,401);
 let state=await (await request('/_system/session')).json();assert.equal(state.authenticated,false);assert.ok(state.csrf);
 let result=await json('/_system/login',{email:'admin@example.test',password:'senha-de-teste',role:'admin'});assert.equal(result.response.status,419);
 result=await json('/_system/login',{email:'admin@example.test',password:'errada',role:'admin',csrf:state.csrf});assert.equal(result.response.status,401);
 result=await json('/_system/login',{email:'client@example.test',password:'senha-de-teste',role:'admin',csrf:state.csrf});assert.equal(result.response.status,200);assert.equal(result.data.role,'client');assert.equal(result.data.redirect,'/painel/cliente/');
 state=await (await request('/_system/session')).json();assert.equal(state.authenticated,false);
 result=await json('/_system/login',{email:'admin@example.test',password:'senha-de-teste',role:'admin',csrf:state.csrf});assert.equal(result.response.status,200);assert.equal(result.data.redirect,'/painel/administrador/');
 state=await (await request('/_system/session')).json();assert.equal(state.authenticated,true);assert.equal(state.role,'admin');assert.equal(JSON.stringify(state).includes('id_token'),false);
 const dashboard=await request('/painel/administrador/');assert.equal(dashboard.status,200);assert.match(await dashboard.text(),/MEGABOX_ADMIN/);
 assert.equal((await request('/api/admin/clients?limit=500')).status,200);
 assert.equal((await request('/api/analytics/insights?days=7&geoBasis=page&state=GO')).status,200);
 assert.equal((await request('/api/analytics/revision')).status,200);
 assert.equal((await request('/api/seller/users?limit=500')).status,200);
 result=await json('/api/admin/catalog',{name:'Produto da integração',type:'produto'});assert.equal(result.response.status,419);
 result=await json('/api/admin/catalog',{name:'Produto da integração',type:'produto'},state.csrf);assert.equal(result.response.status,201);
 const product=result.data.item||result.data;assert.ok(product.id);
 result=await json(`/api/admin/catalog/${product.id}`,{name:'Produto atualizado'},state.csrf,'PATCH');assert.equal(result.response.status,200);
 assert.equal((await request('/api/seller/clients')).status,403);
 assert.equal((await request('/api/analytics/report?days=7')).status,200);
 assert.equal((await request('/api/analytics/heatmap?page=%2F&days=7')).status,200);
 // Staff browsing public pages must still be able to send the original event payloads.
 result=await json('/api/analytics/events',{type:'page_view',page:'/'});assert.ok([200,202].includes(result.response.status));
 const upstreamState=await (await fetch(upstream+'/__mock/state')).json();
 const event=upstreamState.requests.findLast(x=>x.path==='/api/analytics/events');assert.equal(event.authenticated,false);
 assert.ok(upstreamState.requests.some(x=>x.path==='/api/clients'&&x.query.limit==='500'&&x.authenticated));
 assert.equal(upstreamState.requests.some(x=>x.authenticated&&/^\/api\/(admin|seller)\/(clients|catalog)/.test(x.path)),false);
 result=await json('/api/admin/catalog/'+product.id,{},state.csrf,'DELETE');assert.equal(result.response.status,200);
 result=await json('/_system/logout',{},state.csrf);assert.equal(result.response.status,200);
 assert.equal((await request('/painel/administrador/')).status,302);
 state=await (await request('/_system/session')).json();
 result=await json('/_system/recover',{email:'client@example.test',csrf:state.csrf});assert.equal(result.response.status,200);assert.match(result.data.message,/instruções/);
 result=await json('/_system/login',{email:'seller@example.test',password:'senha-de-teste',role:'seller',csrf:state.csrf});assert.equal(result.response.status,200);
 assert.equal((await request('/painel/vendedor/')).status,200);assert.equal((await request('/api/admin/users')).status,403);
 assert.equal((await request('/api/analytics/insights')).status,403);
 assert.equal((await request('/api/analytics/revision')).status,403);
 state=await (await request('/_system/session')).json();await json('/_system/logout',{},state.csrf);
 assert.equal(/Fatal error|Uncaught|Warning:/.test(logs),false,logs);
 console.log(JSON.stringify({ok:true,httpChecks:checks,pages:Object.keys(routes).length,verified:['rotas e pixels','autenticação com sessão','perfis admin e vendedor','CSRF','proxy e parâmetros','CRUD catálogo','analytics sem sessão','relatórios e heatmap','recuperação de senha','proteção de arquivos privados']},null,2));
}finally{
 child.kill();await new Promise(resolve=>child.once('exit',resolve));
 await new Promise(resolve=>mock.close(resolve));
 const allowed=path.join(root,'.runtime')+path.sep;if(!path.resolve(storage).startsWith(allowed))throw Error('Unsafe cleanup path');
 await rm(storage,{recursive:true,force:true});
}
