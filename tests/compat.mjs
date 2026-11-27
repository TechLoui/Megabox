import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const calls=[];const beacons=[];const xhrs=[];
class XHR {open(...args){xhrs.push(args);}}
const window={fetch:async(...args)=>{calls.push(args);return new Response('{}');},XMLHttpRequest:XHR};
const location={origin:'https://megabox.example.test',href:'https://megabox.example.test/catalogo/',assign:()=>{}};
const navigator={sendBeacon:(...args)=>{beacons.push(args);return true;}};
vm.runInNewContext(await readFile(new URL('../public_html/assets/php-compat.js',import.meta.url),'utf8'),{window,location,navigator,document:{addEventListener(){}},URL,Request,XMLHttpRequest:XHR});
await window.fetch('https://megabox-production.up.railway.app/api/catalog?limit=200');
assert.equal(calls[0][0],'https://megabox.example.test/api/catalog?limit=200');
const init={method:'POST',headers:{Authorization:'Bearer fixture'},body:'{"a":1}'};
await window.fetch('https://megabox-production.up.railway.app/api/shipments',init);
assert.equal(calls[1][1],init);
await window.fetch(new Request('https://megabox-production.up.railway.app/api/shipments',{method:'POST',headers:{Authorization:'Bearer fixture'},body:'body-test'}));
const rewritten=new Request(...calls[2]);assert.equal(rewritten.url,'https://megabox.example.test/api/shipments');assert.equal(rewritten.headers.get('Authorization'),'Bearer fixture');assert.equal(await rewritten.text(),'body-test');
await window.fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fixture');assert.equal(calls[3][0],'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fixture');
await window.fetch('/api/catalog');assert.equal(calls[4][0],'/api/catalog');
navigator.sendBeacon('https://megabox-production.up.railway.app/api/analytics/events','event');assert.deepEqual(beacons[0],['https://megabox.example.test/api/analytics/events','event']);
new XHR().open('GET','https://megabox-production.up.railway.app/api/catalog',true);assert.deepEqual(xhrs[0],['GET','https://megabox.example.test/api/catalog',true]);
const used=new Request('https://megabox-production.up.railway.app/api/catalog',{method:'POST',body:'old'});await used.text();await window.fetch(used,{method:'PATCH',headers:{Authorization:'Bearer override'},body:'replacement'});const overridden=new Request(...calls[5]);assert.equal(await overridden.text(),'replacement');assert.equal(overridden.method,'PATCH');assert.equal(overridden.headers.get('Authorization'),'Bearer override');
const usedAgain=new Request('https://megabox-production.up.railway.app/api/catalog',{method:'POST',body:'old'});await usedAgain.text();let promise;assert.doesNotThrow(()=>{promise=window.fetch(usedAgain);});await assert.rejects(promise);
const controller=new AbortController();await window.fetch(new Request('https://megabox-production.up.railway.app/api/analytics/events',{method:'POST',body:'event',keepalive:true,signal:controller.signal}));const keepalive=new Request(...calls[6]);assert.equal(keepalive.keepalive,true);assert.equal(await keepalive.text(),'event');controller.abort();assert.equal(keepalive.signal.aborted,true);
// Exercise navigation through the actual compatibility bridge. In-place branch
// query changes must survive; transitions between screens must reach PHP.
const navigation=[],listeners={};const navLocation={origin:'https://megabox.example.test',href:'https://megabox.example.test/painel/cliente/?branchId=one',assign:url=>navigation.push(['assign',url]),replace:url=>navigation.push(['replace',url])};
const historyCalls=[];const history={pushState(state,unused,url){historyCalls.push(['push',url]);if(url!=null)navLocation.href=new URL(url,navLocation.href).href;},replaceState(state,unused,url){historyCalls.push(['replace',url]);if(url!=null)navLocation.href=new URL(url,navLocation.href).href;}};
const navWindow={fetch:async()=>new Response('{}'),history,addEventListener:(name,fn)=>listeners[name]=fn};
vm.runInNewContext(await readFile(new URL('../public_html/assets/php-compat.js',import.meta.url),'utf8'),{window:navWindow,location:navLocation,navigator:{},document:{addEventListener:(name,fn)=>listeners['document:'+name]=fn},URL,Request});
history.replaceState({},'','/painel/cliente/?branchId=two#details');assert.equal(navigation.length,0);assert.equal(historyCalls.length,1);
history.pushState({},'','/painel/administrador/');assert.equal(navigation.at(-1)[1],'https://megabox.example.test/painel/administrador/');assert.equal(historyCalls.length,1);
history.replaceState({},'','/login/vendedor/');assert.equal(navigation.at(-1)[1],'https://megabox.example.test/login/vendedor/');
history.pushState({},'','/catalogo/');assert.equal(navigation.at(-1)[1],'https://megabox.example.test/catalogo/');
const link=href=>({href,target:'',hasAttribute:()=>false});let stopped=false;
listeners['document:click']({button:0,target:{closest:()=>link('/cadastro/cliente/?token=fixture')},preventDefault(){stopped=true;},stopImmediatePropagation(){}});assert.equal(stopped,true);assert.equal(navigation.at(-1)[1],'https://megabox.example.test/cadastro/cliente/?token=fixture');
const count=navigation.length;listeners['document:click']({button:0,ctrlKey:true,target:{closest:()=>link('/login/cliente/')},preventDefault(){throw Error('modifier must be preserved');}});assert.equal(navigation.length,count);
listeners['document:click']({button:0,target:{closest:()=>link('https://foreign.test/login/cliente/')},preventDefault(){throw Error('foreign link must be preserved');}});assert.equal(navigation.length,count);
navLocation.href='https://megabox.example.test/login/cliente/';listeners.popstate();assert.deepEqual(navigation.at(-1),['replace','https://megabox.example.test/login/cliente/']);
console.log(JSON.stringify({ok:true,checks:26,verified:['cached legacy API routing','Request body and auth preserved','init overrides and rejected promises','keepalive and abort signals','other integrations unchanged','beacon and XHR compatibility','private click/history/popstate full navigation','same-screen branch query/hash preserved','modified/foreign links unchanged']},null,2));
