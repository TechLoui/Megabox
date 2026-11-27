import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {cp,mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import net from 'node:net';
import http from 'node:http';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createMockServer} from './mock-upstream.mjs';

const root=path.resolve(import.meta.dirname,'..'),runtimeRoot=path.join(root,'.runtime');
await mkdir(runtimeRoot,{recursive:true});
const fixture=await mkdtemp(path.join(runtimeRoot,'legacy-aliases-')),publicRoot=path.join(fixture,'public_html'),storage=path.join(fixture,'storage');
const php=process.env.PHP_BINARY||(existsSync(path.join(root,'.runtime/php83/php.exe'))?path.join(root,'.runtime/php83/php.exe'):'php');
let child,mock,logs='',checks=0,requests=0;
const check=(value,message)=>{assert.ok(value,message);checks++;};
async function availablePort(){const socket=net.createServer();await new Promise(resolve=>socket.listen(0,'127.0.0.1',resolve));const port=socket.address().port;await new Promise(resolve=>socket.close(resolve));return port;}
try{
 await mkdir(publicRoot,{recursive:true});
 await cp(path.join(root,'public_html/index.php'),path.join(publicRoot,'index.php'));
 // Copy source code/snapshots only: no local configuration, sessions or secrets.
 const appSource=path.join(root,'public_html/_app');
 await cp(appSource,path.join(publicRoot,'_app'),{recursive:true,filter:source=>{const relative=path.relative(appSource,source);return relative!=='config.local.php'&&relative!=='storage'&&!relative.startsWith('storage'+path.sep);}});
 for(const relative of ['assets/access.js','assets/access.css','assets/admin.js','assets/admin.css','assets/php-compat.js','assets/client-portal-support.js','_next/static/chunks/7233ab4cb7798741.railwayfix1.js','_next/static/chunks/94d2a6712199a13d.js','_next/static/chunks/87549cb0fae3c0db.js']){await mkdir(path.dirname(path.join(publicRoot,relative)),{recursive:true});await cp(path.join(root,'public_html',relative),path.join(publicRoot,relative));}
 const stale='OLD EXPORT MUST NOT BE SERVED';
 for(const route of ['','login/administrador','login/vendedor','login/recuperar','painel/administrador','painel/vendedor','painel/administrador/heatmap','painel/vendedor/heatmap','paletes-em-goiania','paletes-sudeste','sobre','contato']){const target=path.join(publicRoot,route,'index.html');await mkdir(path.dirname(target),{recursive:true});await writeFile(target,stale);}
 mock=createMockServer();await new Promise(resolve=>mock.listen(0,'127.0.0.1',resolve));const upstream=`http://127.0.0.1:${mock.address().port}`;
 const port=await availablePort(),origin=`http://127.0.0.1:${port}`;
 const args=process.platform==='win32'?['-n','-d',`extension_dir=${path.dirname(php)}/ext`,'-d','extension=curl','-d','extension=openssl']:[];
 child=spawn(php,[...args,'-S',`127.0.0.1:${port}`,'-t',publicRoot,path.join(publicRoot,'index.php')],{cwd:root,env:{...process.env,MEGABOX_STORAGE_PATH:storage,MEGABOX_API_MODE:'proxy',MEGABOX_READ_ONLY:'0',MEGABOX_API_BASE_URL:upstream,FIREBASE_AUTH_BASE_URL:upstream+'/v1',FIREBASE_TOKEN_BASE_URL:upstream+'/v1'},stdio:['ignore','pipe','pipe']});
 child.stderr.on('data',value=>logs+=value);child.stdout.on('data',value=>logs+=value);
 function transport(url,options={}){return new Promise((resolve,reject)=>{const req=http.request(new URL(url,origin),{method:options.method||'GET',headers:options.headers||{},agent:false},res=>{const chunks=[];res.on('data',value=>chunks.push(value));res.on('end',()=>{const body=Buffer.concat(chunks).toString('utf8'),headers=new Headers();for(const [name,value] of Object.entries(res.headers)){if(value!==undefined)for(const entry of Array.isArray(value)?value:[value])headers.append(name,entry);}resolve({status:res.statusCode,headers,text:async()=>body,json:async()=>JSON.parse(body)});});});req.on('error',reject);req.end(options.body);});}
 let ready=false;for(let attempt=0;attempt<60;attempt++){try{if((await transport('/')).status===200){ready=true;break;}}catch{}await delay(100);}check(ready,'isolated PHP server starts: '+logs);
 let cookie='';
 async function request(url,options={}){requests++;const response=await transport(url,{...options,headers:{...(cookie?{Cookie:cookie}:{}),...options.headers}});const set=response.headers.getSetCookie?.().find(value=>value.startsWith('megabox_admin='));if(set)cookie=set.split(';')[0];return response;}
 for(const [canonical,alias] of [['/','/index.html'],['/paletes-em-goiania/','/paletes-em-goiania/index.html'],['/paletes-sudeste/','/paletes-sudeste/index.html']]){const expected=await request(canonical),actual=await request(alias+'?source=legacy');check(expected.status===200&&actual.status===200,'public canonical and explicit index alias '+alias);const expectedHtml=await expected.text(),actualHtml=await actual.text();check(actualHtml===expectedHtml&&!actualHtml.includes(stale),'public alias uses the same preserved snapshot '+alias);check(actualHtml.includes('GTM-K6QFSTZ8'),'tracker remains '+alias);}
 for(const role of ['administrador','vendedor']){const response=await request(`/login/${role}/index.html?next=preserved`),html=await response.text();check(response.status===200&&html.includes('id="access-form"')&&html.includes('/_system/login')&&!html.includes(stale),'explicit login alias uses new PHP form '+role);check(html.includes('name="role" value="'+(role==='administrador'?'admin':'seller')+'"')&&html.includes('/assets/intro.js?v=1'),'role and original intro retained '+role);check(response.headers.get('cache-control')==='no-store','private login remains uncached '+role);}
 for(const role of ['administrador','vendedor'])for(const tail of ['','/heatmap']){const response=await request(`/painel/${role}${tail}/index.html?keep=query`);check(response.status===302&&response.headers.get('location')===`/login/${role}/`,'unauthenticated index alias cannot bypass session '+role+tail);check(!(await response.text()).includes(stale),'stale panel HTML is not returned '+role+tail);}
 const recovery=await request('/login/recuperar/index.html?perfil=vendedor'),recoveryHtml=await recovery.text();check(recovery.status===200&&recoveryHtml.includes('action="/_system/recover"')&&recoveryHtml.includes('href="/login/vendedor/">← Voltar para entrar'),'query string survives alias normalization');
 for(const [alias,target] of [['/sobre/index.html','/quem-somos'],['/contato/index.html','/#contato']]){const response=await request(alias);check(response.status===301&&response.headers.get('location')===target,'public compatibility redirect '+alias);}
 const internal=await request('/_app/pages/index.html');check(internal.status===404,'alias normalization preserves internal-directory guard');
 // API IDs and system endpoint names are literal, never page aliases.
 const mockLogin=await transport(upstream+'/v1/accounts:signInWithPassword',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'seller@example.test',password:'senha-de-teste'})});
 const mockToken=(await mockLogin.json()).idToken,apiHeaders={Authorization:`Bearer ${mockToken}`};
 const clients=await request('/api/clients',{headers:apiHeaders}),literalId=await request('/api/clients/index.html?trace=kept%20query',{headers:apiHeaders});check(clients.status===200&&literalId.status===404,'literal index.html client ID is not rewritten to the collection');
 const health=await request('/api/health',{headers:apiHeaders}),literalHealth=await request('/api/health/index.html',{headers:apiHeaders});
 check(literalHealth.status===404&&(await literalHealth.text()).includes('/api/health/index.html')&&(await literalHealth.text())!==(await health.text()),'index.html does not alias the health endpoint');
 const literalSession=await request('/_system/session/index.html'),literalSessionData=await literalSession.json();check(literalSession.status===405&&!Object.hasOwn(literalSessionData,'csrf')&&!Object.hasOwn(literalSessionData,'authenticated'),'index.html does not alias the session endpoint');
 const observed=(await (await transport(upstream+'/__mock/state')).json()).requests;
 check(observed.some(entry=>entry.path==='/api/clients/index.html'&&entry.query.trace==='kept query')&&observed.some(entry=>entry.path==='/api/health/index.html'),'API paths and query reach isolated upstream unchanged');
 // Prove the authenticated alias reaches the PHP dashboard using only mocks.
 const session=await request('/_system/session'),csrf=(await session.json()).csrf;
 const login=await request('/_system/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'seller@example.test',password:'senha-de-teste',role:'seller',csrf})});check(login.status===200,'mock seller login succeeds');
 const allowed=await request('/painel/vendedor/index.html?from=legacy'),allowedHtml=await allowed.text();check(allowed.status===200&&allowedHtml.includes('/assets/admin.js')&&!allowedHtml.includes(stale),'authenticated index alias renders new PHP dashboard');
 const wrongRole=await request('/painel/administrador/index.html');check(wrongRole.status===302&&wrongRole.headers.get('location')==='/login/administrador/','seller session cannot open administrator index alias');
 // PHP -S does not execute Apache rules. Check the exact rule and its ordering
 // separately, including matches even when stale files physically exist.
 const htaccess=await readFile(path.join(root,'public_html/.htaccess'),'utf8'),rule='RewriteRule ^(?:.*/)?index\\.html$ index.php [L,QSA]';
 check(htaccess.indexOf(rule)>0&&htaccess.indexOf(rule)<htaccess.indexOf('RewriteCond %{REQUEST_FILENAME} !-f'),'Apache index rewrite is unconditional and precedes existing-file fallback');
 const expression=new RegExp('^(?:.*/)?index\\.html$');for(const value of ['index.html','login/administrador/index.html','painel/vendedor/index.html','paletes-em-goiania/index.html'])check(expression.test(value),'index rewrite pattern covers '+value);
 check(!expression.test('assets/index.html.js'),'index rewrite leaves asset filenames unchanged');
 check(!/Fatal error|Uncaught|Warning:/.test(logs),'no PHP warnings: '+logs);
 console.log(JSON.stringify({ok:true,checks,httpRequests:requests,verified:['physical stale HTML fixtures ignored by PHP router','canonical city/region/root aliases and trackers','new PHP login/recovery and preserved query','literal API IDs and system endpoint paths unchanged','unauthenticated staff/heatmap denied','authenticated role-scoped dashboard via isolated mock','Apache rewrite pattern/order checked statically'],apacheExecuted:false,productionRequests:0},null,2));
}finally{
 if(child&&child.exitCode===null){child.kill();await new Promise(resolve=>child.once('exit',resolve));}
 if(mock?.listening)await new Promise(resolve=>mock.close(resolve));
 const resolved=path.resolve(fixture);if(!resolved.startsWith(path.resolve(runtimeRoot)+path.sep))throw Error('Unsafe fixture cleanup');
 await rm(resolved,{recursive:true,force:true});
}
