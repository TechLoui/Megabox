import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import http from 'node:http';
import {readFile,mkdir,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
const root=path.resolve(import.meta.dirname,'..'),publicRoot=path.join(root,'public_html');
const manifest=JSON.parse(await readFile(path.join(publicRoot,'_app/image-variants.json'),'utf8'));
const entries=Object.entries(manifest.images);assert.ok(entries.length);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
let verified=0;const targets=new Map();
for(const [url,entry] of entries){const source=await readFile(path.join(publicRoot,url.slice(1)));assert.equal(digest(source),entry.sourceSha256,url);assert.equal(source.length,entry.sourceBytes);let encoded=targets.get(entry.variant);if(!encoded){encoded=await readFile(path.join(publicRoot,entry.variant));targets.set(entry.variant,encoded);}assert.equal(digest(encoded),entry.variantSha256);assert.equal(encoded.length,entry.variantBytes);assert.ok(entry.variantBytes<=entry.sourceBytes*.9);verified++;}
const fragment=await readFile(path.join(publicRoot,'_app/image-rewrite-rules.conf'),'utf8');
const rules=[...fragment.matchAll(/^[ \t]*RewriteRule\s+"((?:[^"\\]|\\.)*)"\s+"([^"\s]+)"\s+\[[^\]]+\]/gm)].map(match=>({pattern:new RegExp(match[1]),target:match[2].replace(/^\//,'')}));
assert.equal(rules.length,targets.size);
for(const [url,entry] of entries){const matches=rules.filter(rule=>rule.pattern.test(url.slice(1)));assert.equal(matches.length,1,url);assert.equal(matches[0].target,entry.variant,url);}
for(const rule of rules){assert.equal(rule.pattern.test('intro/intro-mobile.gif'),false);assert.equal(rule.pattern.test('api/catalog'),false);}
const apache=await readFile(path.join(publicRoot,'.htaccess'),'utf8');assert.ok(fragment.trim().split(/\r?\n/).every(line=>apache.includes(line)));
const storage=path.join(root,'.runtime',`images-${process.pid}`);await mkdir(storage,{recursive:true});
const php=process.env.PHP_BINARY||path.join(root,'.runtime/php83/php.exe'),port=Number(process.env.TEST_IMAGE_PORT||18088),origin=`http://127.0.0.1:${port}`;
const args=process.platform==='win32'?['-n','-d',`extension_dir=${path.dirname(php)}/ext`,'-d','extension=curl','-d','extension=openssl']:[];
const server=spawn(php,[...args,'-S',`127.0.0.1:${port}`,'-t','public_html','public_html/index.php'],{cwd:root,env:{...process.env,MEGABOX_STORAGE_PATH:storage,MEGABOX_API_BASE_URL:'http://127.0.0.1:9'},stdio:['ignore','pipe','pipe']});
let logs='',checks=0;server.stderr.on('data',data=>logs+=data);
function request(url,headers={},method='GET'){checks++;return new Promise((resolve,reject)=>{const req=http.request(origin+url.split('/').map(encodeURIComponent).join('/'),{method,headers,agent:false},res=>{const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}));});req.on('error',reject);req.end();});}
try{
 let ready=false;for(let i=0;i<50;i++){try{if((await request('/robots.txt')).status===200){ready=true;break;}}catch{}await delay(100);}assert.ok(ready,logs);
 const selected=entries.find(([url])=>/[^a-zA-Z0-9/_\-.]/.test(url))||entries[0];const [url,entry]=selected;
 const original=await readFile(path.join(publicRoot,url.slice(1))),variant=targets.get(entry.variant);
 for(const accept of ['image/png','*/*','image/webp;q=0, image/png','image/webp;q=0.000;foo=bar, */*']){const response=await request(url,{Accept:accept});assert.equal(response.status,200);assert.equal(response.headers['content-type'],'image/png');assert.ok(String(response.headers.vary).toLowerCase().includes('accept'));assert.equal(digest(response.body),entry.sourceSha256);}
 const optimized=await request(url,{Accept:'image/avif,image/webp,image/apng,*/*;q=0.8'});assert.equal(optimized.status,200);assert.equal(optimized.headers['content-type'],'image/webp');assert.equal(digest(optimized.body),entry.variantSha256);assert.equal(Number(optimized.headers['content-length']),variant.length);
 const quality=await request(url,{Accept:'image/webp;q=0.5'});assert.equal(digest(quality.body),entry.variantSha256);
 const cached=await request(url,{Accept:'image/webp','If-None-Match':optimized.headers.etag});assert.equal(cached.status,304);assert.equal(cached.body.length,0);
 const head=await request(url,{Accept:'image/webp'},'HEAD');assert.equal(head.status,200);assert.equal(head.body.length,0);assert.equal(Number(head.headers['content-length']),variant.length);
 const range=await request(url,{Accept:'image/webp',Range:'bytes=0-15'});assert.equal(range.status,206);assert.deepEqual(range.body,variant.subarray(0,16));
 const suffix=await request(url,{Accept:'image/webp',Range:'bytes=-8'});assert.equal(suffix.status,206);assert.deepEqual(suffix.body,variant.subarray(-8));
 const fallback=await request(url,{Accept:'image/webp',Range:'bytes=0-15','If-Range':'"different"'});assert.equal(fallback.status,200);assert.equal(fallback.body.length,variant.length);
 const invalid=await request(url,{Accept:'image/webp',Range:`bytes=${variant.length}-`});assert.equal(invalid.status,416);assert.equal(invalid.body.length,0);
 const gif=await request('/intro/intro-mobile.gif',{Accept:'image/webp',Range:'bytes=0-15'});assert.ok([200,206].includes(gif.status));assert.notEqual(gif.headers['content-type'],'image/webp');assert.match(gif.body.subarray(0,6).toString(),/^GIF8[79]a$/);
 assert.equal(/Fatal error|Uncaught|Warning:/.test(logs),false,logs);
 console.log(JSON.stringify({ok:true,httpChecks:checks,sourceAliasesVerified:verified,uniqueVariants:targets.size,originalBytesPreserved:true,verified:['pixel-proof metadata linked to original hashes','WebP negotiation and original fallback','Unicode and space filenames','q=0 honored','cache validators, HEAD and byte ranges','static rewrite aliases and untouched intros']},null,2));
}finally{server.kill();await new Promise(resolve=>server.once('exit',resolve));if(!path.resolve(storage).startsWith(path.join(root,'.runtime')+path.sep))throw Error('Unsafe cleanup');await rm(storage,{recursive:true,force:true});}
