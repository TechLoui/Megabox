import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import http from 'node:http';
import {mkdir,rm} from 'node:fs/promises';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
const root=path.resolve(import.meta.dirname,'..');
const php=process.env.PHP_BINARY||path.join(root,'.runtime/php83/php.exe');
const storage=path.join(root,'.runtime',`cache-${process.pid}`);await mkdir(storage,{recursive:true});
const port=Number(process.env.TEST_CACHE_PORT||18086),origin=`http://127.0.0.1:${port}`;
const args=process.platform==='win32'?['-n','-d',`extension_dir=${path.dirname(php)}/ext`,'-d','extension=curl','-d','extension=openssl']:[];
const server=spawn(php,[...args,'-S',`127.0.0.1:${port}`,'-t','public_html','public_html/index.php'],{cwd:root,env:{...process.env,MEGABOX_STORAGE_PATH:storage,MEGABOX_API_BASE_URL:'http://127.0.0.1:9',MEGABOX_READ_ONLY:'0'},stdio:['ignore','pipe','pipe']});
let logs='';server.stderr.on('data',d=>logs+=d);let checks=0;
async function request(url,headers={},method='GET'){checks++;return new Promise((resolve,reject)=>{const req=http.request(origin+url,{method,headers,agent:false},res=>{const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('end',()=>resolve({status:res.statusCode,headers:new Headers(Object.entries(res.headers).filter(([,value])=>value!==undefined).map(([key,value])=>[key,Array.isArray(value)?value.join(', '):value])),text:async()=>Buffer.concat(chunks).toString('utf8')}));});req.on('error',reject);req.end();});}
try{
 let ready=false;for(let i=0;i<50;i++){try{if((await fetch(origin+'/robots.txt')).ok){ready=true;break;}}catch{}await delay(100);}assert.ok(ready,logs);
 const page=await request('/');assert.equal(page.status,200);const body=await page.text(),etag=page.headers.get('etag'),modified=page.headers.get('last-modified');assert.ok(etag&&modified);assert.match(body,/GTM-K6QFSTZ8/);assert.match(body,/php-compat\.js\?v=[a-f0-9]{12}/);assert.equal(page.headers.get('cache-control'),'public, max-age=0, must-revalidate');
 let cached=await request('/',{'If-None-Match':etag});assert.equal(cached.status,304);assert.equal(await cached.text(),'');
 assert.match(body,/href="\/intro\/intro-mobile\.gif" media="\(max-width: 1024px\)"/);assert.match(body,/href="\/intro\/intro-desktop\.gif" media="not all and \(max-width: 1024px\)"/);
 const heatmap=await request('/?heatmap=1');assert.equal(heatmap.status,200);assert.equal((await heatmap.text()).includes('rel="preload" as="image" type="image/gif"'),false,'Heatmap must not preload an intro it never displays');assert.notEqual(heatmap.headers.get('etag'),etag);
 cached=await request('/',{'If-None-Match':etag.replace(/^W\//,'')});assert.equal(cached.status,304);
 cached=await request('/',{'If-None-Match':etag.replace(/"$/,'-gzip"')});assert.equal(cached.status,304);
 cached=await request('/',{'If-None-Match':'"other", '+etag});assert.equal(cached.status,304);
 cached=await request('/',{'If-Modified-Since':modified});assert.equal(cached.status,304);
 cached=await request('/',{'If-None-Match':'"changed"','If-Modified-Since':'Wed, 01 Jan 2031 00:00:00 GMT'});assert.equal(cached.status,200,'ETag takes precedence over date');
 const head=await request('/',{},'HEAD');assert.equal(head.status,200);assert.equal(head.headers.get('etag'),etag);assert.equal(await head.text(),'');
 const city=await request('/paletes-em-goiania/',{'If-None-Match':etag});assert.equal(city.status,200);assert.notEqual(city.headers.get('etag'),etag);
 for(const url of ['/login/administrador/','/login/vendedor/','/login/recuperar/','/login/cliente/','/cadastro/cliente/','/painel/cliente/']){const result=await request(url,{'If-None-Match':'*'});assert.equal(result.status,200,url);assert.equal(result.headers.get('etag'),null,url);assert.equal(result.headers.get('cache-control'),'no-store',url);}
 const missing=await request('/not-a-real-page',{'If-None-Match':'*'});assert.equal(missing.status,404);
 const api=await request('/api/catalog',{'If-None-Match':'*'});assert.equal(api.headers.get('cache-control'),'no-store');assert.equal(api.headers.get('etag'),null);
 assert.equal(/Fatal error|Uncaught|Warning:/.test(logs),false,logs);
 console.log(JSON.stringify({ok:true,httpChecks:checks,verified:['public ETag and Last-Modified revalidation','304 responses without HTML retransmission','encoding-aware weak validators','private HTML and live API remain uncached','original body, trackers and compatibility script preserved']},null,2));
}finally{server.kill();await new Promise(resolve=>server.once('exit',resolve));if(!path.resolve(storage).startsWith(path.join(root,'.runtime')+path.sep))throw Error('Unsafe cleanup');await rm(storage,{recursive:true,force:true});}
