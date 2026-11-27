import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,rm} from 'node:fs/promises';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createMockServer} from './mock-upstream.mjs';
const root=path.resolve(import.meta.dirname,'..');
const php=process.env.PHP_BINARY||path.join(root,'.runtime/php83/php.exe');
const storage=path.join(root,'.runtime',`read-only-${process.pid}`);await mkdir(storage,{recursive:true});
const mock=createMockServer();await new Promise(resolve=>mock.listen(0,'127.0.0.1',resolve));
const upstream=`http://127.0.0.1:${mock.address().port}`;
const port=Number(process.env.TEST_READ_ONLY_PORT||18084),origin=`http://127.0.0.1:${port}`;
const env={...process.env,MEGABOX_API_BASE_URL:upstream,FIREBASE_AUTH_BASE_URL:upstream+'/v1',FIREBASE_TOKEN_BASE_URL:upstream+'/v1',MEGABOX_STORAGE_PATH:storage,MEGABOX_READ_ONLY:'1',MEGABOX_VALIDATION_REPORT:path.join(storage,'parity-fixtures.json')};
const phpArgs=process.platform==='win32'?['-n','-d',`extension_dir=${path.dirname(php)}/ext`,'-d','extension=curl','-d','extension=openssl']:[];
const server=spawn(php,[...phpArgs,'-S',`127.0.0.1:${port}`,'-t','public_html','public_html/index.php'],{cwd:root,env,stdio:['ignore','pipe','pipe']});
let logs='';server.stderr.on('data',d=>logs+=d);server.stdout.on('data',d=>logs+=d);let cookie='';let checks=0;
async function request(url,options={}){const r=await fetch(origin+url,{...options,redirect:'manual',headers:{...(cookie?{Cookie:cookie}:{}),...options.headers}});const set=r.headers.getSetCookie().find(s=>s.startsWith('megabox_admin='));if(set)cookie=set.split(';')[0];checks++;return r;}
async function post(url,body,csrf){return request(url,{method:'POST',headers:{'Content-Type':'application/json',...(csrf?{'X-CSRF-Token':csrf}:{})},body:JSON.stringify(body)});}
try{
 let ready=false;for(let i=0;i<50;i++){try{if((await fetch(origin+'/robots.txt')).ok){ready=true;break;}}catch{}await delay(100);}assert.ok(ready,logs);
 let session=await (await request('/_system/session')).json();assert.equal(session.readOnly,true);
 assert.equal((await post('/_system/login',{email:'admin@example.test',password:'senha-de-teste',role:'admin',csrf:session.csrf})).status,200);
 session=await (await request('/_system/session')).json();assert.equal(session.authenticated,true);
 assert.match(await (await request('/painel/administrador/')).text(),/Consulta dos dados atuais/);
 assert.equal((await request('/api/admin/clients?limit=500')).status,200);
 for(const endpoint of ['/api/admin/clients/manual','/api/admin/catalog','/api/admin/invites','/api/analytics/events','/api/auth/register'])assert.equal((await post(endpoint,{email:'dont-send@example.test'},session.csrf)).status,423,endpoint);
 assert.equal((await request('/api/admin/shipments/test-shipment',{method:'DELETE',headers:{'X-CSRF-Token':session.csrf}})).status,423);
 assert.equal((await post('/api/uploads/signed-url',{path:'test/file',action:'write'},session.csrf)).status,423);
 assert.equal((await post('/api/uploads/signed-url',{path:'test/file',action:'read'},session.csrf)).status,200);
 assert.equal((await post('/_system/recover',{email:'admin@example.test',csrf:session.csrf})).status,423);
 assert.equal((await request('/cadastro/cliente/?token=anything')).status,423);
 const verify=spawn(php,[...phpArgs,'tests/live-authenticated.php',origin],{cwd:root,env,stdio:['ignore','pipe','pipe']});let output='',errors='';verify.stdout.on('data',d=>output+=d);verify.stderr.on('data',d=>errors+=d);const exit=await new Promise(resolve=>verify.once('exit',resolve));assert.equal(exit,0,errors+output);const report=JSON.parse(output);assert.equal(report.ok,true);assert.equal(report.comparacoes.length,11);assert.equal(report.permissoesNegadas[0].acessoIndevidoRecusado,true);checks++;
 const roles=[];
 for(const role of ['admin','seller','client']){
  const signedIn=await (await fetch(upstream+'/v1/accounts:signInWithPassword',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:role+'@example.test',password:'senha-de-teste'})})).json();
  const checkRole=spawn(php,[...phpArgs,'tests/live-authenticated.php',origin,'--token-stdin','--role='+role],{cwd:root,env:{...env,MEGABOX_VALIDATION_REPORT:path.join(storage,'parity-'+role+'.json')},stdio:['pipe','pipe','pipe']});let text='',error='';checkRole.stdout.on('data',data=>text+=data);checkRole.stderr.on('data',data=>error+=data);checkRole.stdin.end(JSON.stringify({idToken:signedIn.idToken}));const roleExit=await new Promise(resolve=>checkRole.once('exit',resolve));assert.equal(roleExit,0,error+text);const result=JSON.parse(text);assert.equal(result.ok,true);assert.equal(result.perfil,role);assert.equal(result.transporteLocal,'bearer_stdin');assert.ok(result.permissoesNegadas.every(item=>item.acessoIndevidoRecusado));assert.equal(text.includes(signedIn.idToken),false);assert.equal(text.includes('@example.test'),false);assert.equal(text.includes('test-client'),false);roles.push({role,resources:result.comparacoes.length});checks++;
 }
 const inspected=await (await fetch(upstream+'/__mock/state')).json();const mutations=inspected.requests.filter(r=>r.path.startsWith('/api/')&&!['GET','HEAD'].includes(r.method));assert.ok(mutations.every(r=>r.path==='/api/uploads/signed-url'&&r.body.action==='read'));assert.equal(inspected.requests.some(r=>r.path.endsWith('/bootstrap')),false);assert.equal(inspected.requests.some(r=>r.path.endsWith('/accounts:sendOobCode')),false);
 assert.equal((await post('/_system/logout',{},session.csrf)).status,200);
 assert.equal(/Fatal error|Uncaught|Warning:/.test(logs),false,logs);
 console.log(JSON.stringify({ok:true,httpChecks:checks,matchedResources:report.comparacoes.length,roles,productionWrites:0,verified:['existing account login without bootstrap','read-only preview blocks writes and mail','downloads remain readable','authenticated data comparator with isolated fixtures','admin seller client bearer modes without credential output']},null,2));
}finally{server.kill();await new Promise(resolve=>server.once('exit',resolve));await new Promise(resolve=>mock.close(resolve));if(!path.resolve(storage).startsWith(path.join(root,'.runtime')+path.sep))throw Error('Unsafe cleanup');await rm(storage,{recursive:true,force:true});}
