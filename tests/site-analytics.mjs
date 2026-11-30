import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

// Deterministic DOM/event/clock simulation. No browser or external request.
const source=await readFile(new URL('../public_html/assets/site-analytics.js',import.meta.url),'utf8');
const compatSource=await readFile(new URL('../public_html/assets/php-compat.js',import.meta.url),'utf8');
const ORIGIN='https://megabox.example.test', SESSION='megabox_analytics_session_v2';
const paths=['/','/catalogo','/paletes-em-goiania','/quem-somos'];
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
class Events {
  listeners=new Map();
  addEventListener(name,fn,options){const items=this.listeners.get(name)||[];items.push({fn,options});this.listeners.set(name,items);}
  removeEventListener(name,fn){this.listeners.set(name,(this.listeners.get(name)||[]).filter(x=>x.fn!==fn));}
  fire(name,props={}){for(const item of [...(this.listeners.get(name)||[])]){item.fn({type:name,...props});if(item.options?.once)this.removeEventListener(name,item.fn);}}
}
function setup(options={}){
  let time=options.now??Date.parse('2026-11-27T12:00:00Z'),seq=0,token=0;
  const timers=new Map(),fetches=[],beacons=[],local=options.local||new Map(),store=options.store||new Map();
  const storage=map=>({getItem:key=>map.get(key)||null,setItem:(key,value)=>map.set(key,value)});
  const document=new Events();Object.assign(document,{readyState:options.loading?'loading':'complete',visibilityState:'visible',hasFocus:()=>true,referrer:options.referrer||'',documentElement:{scrollHeight:options.docH||2000,scrollTop:0},body:{scrollHeight:0}});
  const window=new Events();
  const location=new URL(options.url||ORIGIN+'/catalogo/');
  Object.assign(window,{document,location,navigator:{sendBeacon:(...args)=>{beacons.push(args);return options.beacon!==false;},...options.navigator},URL,URLSearchParams,Blob,AbortController,
    fetch:(...args)=>{fetches.push(args);return options.fetchResult?options.fetchResult(...args):Promise.resolve(new Response('{}',{status:202}));},
    crypto:{randomUUID:()=>`fixture_id_${++seq}_${time}`},innerWidth:1440,innerHeight:800,scrollY:0,
    sessionStorage:storage(store),localStorage:storage(local),MEGABOX_ANALYTICS:{enabled:true,publicPaths:paths,...options.config},
    history:{pushState(_state,_unused,value){if(value!=null)window.location=new URL(value,window.location.href);},replaceState(_state,_unused,value){if(value!=null)window.location=new URL(value,window.location.href);}},
    setInterval(fn,delay){const id=++token;timers.set(id,{fn,delay,at:time+delay,interval:true});return id;},
    clearInterval(id){timers.delete(id);},setTimeout(fn,delay){const id=++token;timers.set(id,{fn,delay,at:time+delay,interval:false});return id;},clearTimeout(id){timers.delete(id);}});
  window.self=window;window.top=options.frame?{}:window;
  if(options.storageFailure)for(const key of ['sessionStorage','localStorage'])Object.defineProperty(window,key,{get(){throw Error('Storage disabled');}});
  const FakeDate=class extends Date{static now(){return time;}};
  const context=vm.createContext({window,document,navigator:window.navigator,location:window.location,URL,URLSearchParams,Request,Response,Blob,TextDecoder,ArrayBuffer,Promise,Date:FakeDate,module:{exports:{}},console});
  vm.runInContext(source,context);const api=context.module.exports(window);window.MegaboxAnalytics=api;
  const tick=ms=>{const end=time+ms;let safety=0;while(true){const due=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;if(++safety>10000)throw Error('Timer loop');const [id,timer]=due;time=timer.at;if(timer.interval)timer.at+=timer.delay;else timers.delete(id);timer.fn();}time=end;};
  const events=async()=>{await flush();const payloads=[...beacons.filter(x=>x[0]==='/api/analytics/events').map(x=>x[1]),...fetches.filter(x=>x[0]==='/api/analytics/events').map(x=>x[1]?.body)];const seen=new Set(),result=[];for(const body of payloads){let value;try{value=JSON.parse(typeof body==='string'?body:await body.text());}catch{continue;}if(seen.has(value.eventId))continue;seen.add(value.eventId);result.push(value);}return result;};
  return {window,document,api,fetches,beacons,local,store,tick,events,now:()=>time,timers,installCompat(){vm.runInContext(compatSource,context);},context};
}
const genericTarget={closest:()=>null};
const click=(s,target=genericTarget,coords={clientX:100,clientY:120})=>s.document.fire('click',{button:0,target,...coords});

test('only public top-level pages are measured; previews, private routes and privacy signals do not create IDs',async()=>{
  for(const options of [{url:ORIGIN+'/painel/cliente/'},{url:ORIGIN+'/login/'},{url:ORIGIN+'/cadastro/cliente/'},{url:ORIGIN+'/catalogo/?heatmap=1'},{frame:true},{navigator:{doNotTrack:'1'}},{navigator:{globalPrivacyControl:true}},{config:{enabled:false}},{url:ORIGIN+'/nao-listada'}]){
    const s=setup(options);s.tick(45000);assert.equal((await s.events()).length,0);assert.equal(s.store.size+s.local.size,0);
    if(options.config?.enabled===false)assert.equal(s.api.handleLegacy({trackingVersion:2,type:'page_view',page:'/catalogo'}),true);
    s.api.dispose();
  }
});
test('one canonical page view uses existing anonymous ID and excludes query/hash or form values',async()=>{
  const local=new Map([['megabox_anon_id','existing_visitor_123']]);
  const s=setup({url:ORIGIN+'/paletes-em-goiania/?email=private@example.test&utm_source=Google&utm_medium=cpc&utm_campaign=Campanha#cotacao',local,referrer:'https://search.example.test/results?q=private'});
  const views=(await s.events()).filter(e=>e.type==='page_view');assert.equal(views.length,1);const event=views[0];
  assert.equal(event.page,'/paletes-em-goiania');assert.equal(event.previousPage,'');assert.equal(event.landingPage,event.page);assert.equal(event.anonId,'existing_visitor_123');
  assert.equal(event.referrerHost,'search.example.test');assert.equal(event.utmSource,'Google');assert.equal(event.trackingVersion,2);assert.ok(event.pageViewId&&event.eventId&&event.sessionId);
  assert.ok(!JSON.stringify(event).includes('private'));assert.ok(!JSON.stringify([...s.store]).includes('private'));s.api.dispose();
});
test('active duration stops on blur and visibility changes, then resumes without including hidden time',async()=>{
  const s=setup();s.tick(20000);s.window.fire('blur');s.tick(120000);s.window.fire('focus');s.tick(15000);
  s.document.visibilityState='hidden';s.document.fire('visibilitychange');
  let engagements=(await s.events()).filter(e=>e.type==='page_engagement');assert.equal(engagements.at(-1).durationMs,35000);
  s.tick(120000);s.document.visibilityState='visible';s.document.fire('visibilitychange');s.tick(15000);s.window.fire('pagehide');
  engagements=(await s.events()).filter(e=>e.type==='page_engagement');assert.equal(engagements.at(-1).durationMs,50000);assert.equal(engagements.at(-1).reason,'pagehide');s.api.dispose();
});
test('idle caps active time at sixty seconds and real interaction resumes it',async()=>{
  const s=setup();s.tick(180000);let events=await s.events();assert.equal(events.filter(e=>e.type==='page_engagement').at(-1).durationMs,60000);
  assert.equal(events.filter(e=>e.reason==='idle').length,1);s.document.fire('pointermove');s.tick(15000);s.window.fire('pagehide');
  events=await s.events();assert.equal(events.filter(e=>e.type==='page_engagement').at(-1).durationMs,75000);s.api.dispose();
});
test('scroll depth uses viewport coverage and sends each milestone once with monotonic cumulative progress',async()=>{
  const s=setup();let depth=(await s.events()).filter(e=>e.type==='scroll_depth');assert.deepEqual(depth.map(e=>e.scrollThreshold),[25]);
  s.window.scrollY=600;s.window.fire('scroll');s.window.fire('scroll');s.document.documentElement.scrollHeight=1500;s.window.scrollY=900;s.window.fire('scroll');
  depth=(await s.events()).filter(e=>e.type==='scroll_depth');assert.deepEqual(depth.map(e=>e.scrollThreshold),[25,50,75,100]);
  assert.ok(depth.every(e=>e.scrollPercent>=e.scrollThreshold&&e.scrollPercent<=100));s.api.dispose();
});
test('heat clicks are throttled and omit inputs, sensitive links and keyboard-generated zero coordinates',async()=>{
  const s=setup();click(s);click(s);s.tick(120);click(s,{closest:selector=>selector.startsWith('input')?{}:null});s.tick(120);
  click(s,{closest:selector=>selector==='a[href]'?{href:'https://wa.me/123?text=private'}:null});s.tick(120);click(s,genericTarget,{clientX:0,clientY:0});s.tick(120);click(s);
  const heat=(await s.events()).filter(e=>e.type==='heat_click');assert.equal(heat.length,2);assert.ok(heat.every(e=>e.docH===2000&&e.viewportW===1440));s.api.dispose();
});
test('quotation attribution survives city-to-home navigation; form interaction is separate from validated submission',async()=>{
  const s=setup({url:ORIGIN+'/paletes-em-goiania/'});
  const anchor={href:ORIGIN+'/#cotacao'};click(s,{closest:selector=>selector==='a[href]'?anchor:null});
  s.window.history.pushState({},'', '/#cotacao');
  const form={closest:()=>({})};const input={value:'never capture this',closest:()=>form,matches:()=>true};
  s.document.fire('input',{target:input});s.document.fire('focusin',{target:input});s.document.fire('submit',{target:form});
  let events=await s.events();assert.equal(events.filter(e=>e.type==='quote_form_start').length,1);assert.equal(events.filter(e=>e.type==='quote_form_submit').length,0);
  const payload={type:'quote_form_submit',page:'/',itemName:'Palete',lead:{name:'Private person',email:'person@example.test'}};
  assert.equal(s.api.handleLegacy(payload),true);assert.equal(s.api.handleLegacy(payload),true);events=await s.events();const quotes=events.filter(e=>e.type==='quote_form_submit');
  assert.equal(quotes.length,1);assert.equal(quotes[0].previousPage,'/paletes-em-goiania');assert.equal(quotes[0].quoteSourcePage,'/paletes-em-goiania');assert.equal(quotes[0].lead.name,'Private person');
  assert.ok(!JSON.stringify([...s.store]).includes('Private person'));assert.ok(!JSON.stringify([...s.store]).includes('person@example'));assert.ok(!JSON.stringify(events.filter(e=>e.type==='quote_form_start')).includes('never capture'));s.api.dispose();
});
test('sessions persist through full reloads and expire after thirty minutes without activity',async()=>{
  const first=setup({url:ORIGIN+'/paletes-em-goiania/'});const initial=(await first.events()).find(e=>e.type==='page_view');first.window.fire('pagehide');
  const second=setup({url:ORIGIN+'/',store:first.store,local:first.local,now:first.now()+1000});const continued=(await second.events()).find(e=>e.type==='page_view');
  assert.equal(continued.sessionId,initial.sessionId);assert.equal(continued.previousPage,'/paletes-em-goiania');assert.equal(continued.landingPage,initial.page);
  second.window.fire('pagehide');const expired=setup({url:ORIGIN+'/catalogo',store:first.store,local:first.local,now:second.now()+1800001});const restarted=(await expired.events()).find(e=>e.type==='page_view');
  assert.notEqual(restarted.sessionId,initial.sessionId);assert.equal(restarted.landingPage,'/catalogo');assert.equal(restarted.previousPage,'');first.api.dispose();second.api.dispose();expired.api.dispose();
});
test('SPA query/hash changes do not duplicate page views; public/private transitions and BFCache keep distinct views',async()=>{
  const s=setup();s.window.history.replaceState({},'','/catalogo?utm_source=other#item');s.window.history.pushState({},'','/catalogo#other');
  assert.equal((await s.events()).filter(e=>e.type==='page_view').length,1);
  s.window.history.pushState({},'','/quem-somos');s.window.history.pushState({},'','/login/cliente');const count=(await s.events()).length;s.tick(30000);assert.equal((await s.events()).length,count);
  s.window.location=new URL(ORIGIN+'/quem-somos');s.window.fire('popstate');s.window.fire('pagehide',{persisted:true});s.window.fire('pageshow',{persisted:true});
  const views=(await s.events()).filter(e=>e.type==='page_view');assert.equal(views.length,4);assert.equal(new Set(views.map(e=>e.pageViewId)).size,4);assert.ok(views.every(e=>!e.page.startsWith('/login')));s.api.dispose();
});
test('a view keeps its entry device across breakpoint changes while a new navigation gets the new device',async()=>{
  const s=setup(),first=(await s.events()).find(e=>e.type==='page_view');assert.equal(first.device,'desktop');
  s.window.innerWidth=390;s.window.fire('resize');s.tick(15000);s.api.handleLegacy({type:'quote_form_submit',page:'/catalogo',lead:{name:'Synthetic'}});
  const same=(await s.events()).filter(e=>e.pageViewId===first.pageViewId);assert.ok(same.length>1);assert.ok(same.every(e=>e.device==='desktop'));
  s.window.history.pushState({},'','/quem-somos');const next=(await s.events()).filter(e=>e.type==='page_view').at(-1);assert.equal(next.device,'mobile');assert.notEqual(next.pageViewId,first.pageViewId);s.api.dispose();
});
test('BFCache restoration rehydrates the last visited page from shared sessionStorage instead of stale memory',async()=>{
  const first=setup(),initial=(await first.events()).find(e=>e.type==='page_view');first.tick(1000);first.window.fire('pagehide',{persisted:true});
  const second=setup({url:ORIGIN+'/quem-somos',store:first.store,local:first.local,now:first.now()});second.tick(1000);second.window.fire('pagehide',{persisted:true});
  first.tick(2000);first.window.fire('pageshow',{persisted:true});const returned=(await first.events()).filter(e=>e.type==='page_view').at(-1);
  assert.equal(returned.page,'/catalogo');assert.equal(returned.previousPage,'/quem-somos');assert.equal(returned.sessionId,initial.sessionId);assert.notEqual(returned.pageViewId,initial.pageViewId);first.api.dispose();second.api.dispose();
});
test('storage failures remain functional in memory and DOM-ready initialization stays single',async()=>{
  const s=setup({storageFailure:true,loading:true});assert.equal((await s.events()).length,0);s.document.readyState='interactive';s.document.fire('DOMContentLoaded');s.document.fire('DOMContentLoaded');
  const first=(await s.events()).find(e=>e.type==='page_view');s.window.history.pushState({},'','/quem-somos');const views=(await s.events()).filter(e=>e.type==='page_view');
  assert.equal(views.length,2);assert.equal(views[1].sessionId,first.sessionId);s.api.dispose();const count=(await s.events()).length;s.tick(60000);click(s);assert.equal((await s.events()).length,count);
});
test('beacon failure falls back to bounded fetch retries with the same event ID and payload',async()=>{
  const s=setup({beacon:false,fetchResult:()=>Promise.reject(Error('Offline'))});await flush();assert.ok(s.fetches.length>0);const first=JSON.parse(s.fetches[0][1].body);
  s.tick(1000);await flush();s.tick(3000);await flush();const copies=s.fetches.filter(x=>JSON.parse(x[1].body).eventId===first.eventId);assert.equal(copies.length,3);
  assert.ok(copies.every(x=>x[1].body===copies[0][1].body&&x[1].keepalive&&x[1].credentials==='omit'));s.api.dispose();
});
test('legacy page/click events are suppressed, modal duration is retained, and modern metadata cannot be overwritten',async()=>{
  const s=setup();assert.equal(s.api.handleLegacy({type:'page_view',page:'/catalogo'}),true);assert.equal(s.api.handleLegacy({type:'heat_click',page:'/catalogo'}),true);
  assert.equal(s.api.handleLegacy({type:'catalog_details_close',page:'/bad',durationMs:4200,trackingVersion:1,eventId:'hostile',pageViewId:'bad'}),true);
  const events=await s.events(),modal=events.find(e=>e.type==='catalog_details_close');assert.equal(events.filter(e=>e.type==='page_view').length,1);assert.equal(modal.durationMs,4200);assert.equal(modal.trackingVersion,2);assert.notEqual(modal.eventId,'hostile');assert.equal(modal.page,'/catalogo');
  assert.equal(s.api.handleLegacy({trackingVersion:2,type:'page_view'}),false);assert.equal(s.api.handleLegacy({type:'unknown_event'}),false);s.api.dispose();
});
test('oversized pasted quotation fields retain a bounded analytics copy without changing the original WhatsApp payload',async()=>{
  const s=setup(),payload={type:'quote_form_submit',page:'/catalogo',itemName:'P'.repeat(1000),lead:{name:'N'.repeat(1000),company:'C'.repeat(1000),phone:'1'.repeat(1000),email:'E'.repeat(1000),cnpj:'2'.repeat(1000),state:'S'.repeat(1000),city:'Y'.repeat(1000),message:'中'.repeat(100000),attachmentsCount:30}};
  const original=structuredClone(payload);assert.equal(s.api.handleLegacy(payload),true);const recorded=(await s.events()).find(e=>e.type==='quote_form_submit');
  assert.ok(recorded);assert.equal(recorded.lead.message.length,1200);assert.equal(recorded.lead.name.length,120);assert.equal(recorded.lead.company.length,160);assert.equal(recorded.itemName.length,140);assert.equal(recorded.lead.attachmentsCount,20);
  assert.ok(Buffer.byteLength(JSON.stringify(recorded),'utf8')<16384);assert.deepEqual(payload,original);s.api.dispose();
});
test('compatibility handles legacy fetch strings, Request overrides and Blob beacons once, preserving unrelated calls',async()=>{
  const s=setup();s.installCompat();const baseline=(await s.events()).length;
  const response=await s.window.fetch('https://megabox-production.up.railway.app/api/analytics/events',{method:'POST',body:JSON.stringify({type:'page_view',page:'/catalogo'})});assert.equal(response.status,202);assert.equal((await s.events()).length,baseline);
  await s.window.fetch(new Request(ORIGIN+'/api/analytics/events',{method:'POST',body:'old'}),{body:JSON.stringify({type:'site_whatsapp_click',page:'/catalogo'}),keepalive:true});
  assert.equal((await s.events()).filter(e=>e.type==='site_whatsapp_click').length,1);
  assert.equal(s.window.navigator.sendBeacon('https://megabox-production.up.railway.app/api/analytics/events',new Blob([JSON.stringify({type:'catalog_photo_view',page:'/catalogo',photoIndex:2})],{type:'application/json'})),true);
  await new Promise(resolve=>setTimeout(resolve,0));assert.equal((await s.events()).filter(e=>e.type==='catalog_photo_view').length,1);
  const options={method:'POST',headers:{Authorization:'Bearer fixture'},body:'unchanged'};await s.window.fetch('https://megabox-production.up.railway.app/api/shipments',options);
  assert.equal(s.fetches.at(-1)[0],ORIGIN+'/api/shipments');assert.equal(s.fetches.at(-1)[1],options);s.api.dispose();
});
test('privacy signals suppress legacy analytics before body decoding without changing form or other API transports',async()=>{
  const s=setup({navigator:{globalPrivacyControl:true}});s.installCompat();let decoded=false;
  const response=await s.window.fetch('/api/analytics/events',{method:'POST',body:{text(){decoded=true;throw Error('Must not inspect');}}});assert.equal(response.status,202);assert.equal(decoded,false);assert.equal(s.beacons.length,0);
  assert.equal(s.window.navigator.sendBeacon('/api/analytics/events',new Blob(['private'])),true);assert.equal(s.fetches.length,0);
  await s.window.fetch('/api/catalog');assert.equal(s.fetches.length,1);s.api.dispose();
});
test('coarse location uses only the configured direct first-party endpoint and late proof enriches the existing view',async()=>{
  let complete;const pending=new Promise(resolve=>complete=resolve);
  const endpoint='https://megabox-production.up.railway.app/api/analytics/location';
  const s=setup({config:{locationEndpoint:endpoint},fetchResult:()=>pending});s.installCompat();await flush();
  assert.equal(s.fetches.length,1);assert.equal(s.fetches[0][0],endpoint);assert.equal(s.fetches[0][1].credentials,'omit');assert.equal(s.fetches[0][1].cache,'no-store');
  const first=(await s.events()).find(e=>e.type==='page_view');assert.equal(first.geoToken,undefined);
  const token='eyJ2IjoxfQ.'+'x'.repeat(43);complete(new Response(JSON.stringify({geoToken:token,expiresAt:s.now()+86400000,geo:{country:'BR',state:'GO',city:'Goiânia',lat:-16.7,lon:-49.3}})));
  await new Promise(resolve=>setTimeout(resolve,0));const events=await s.events(),updated=events.find(e=>e.reason==='geo');
  assert.ok(updated);assert.equal(updated.pageViewId,first.pageViewId);assert.equal(updated.geoToken,token);assert.equal(events.filter(e=>e.type==='page_view').length,1);
  assert.ok(!JSON.stringify([...s.store,...s.local]).includes(token));assert.ok(!JSON.stringify([...s.store,...s.local]).includes('Goiânia'));s.api.dispose();
});
test('location failures and unknown responses leave metrics functional without fabricated country or city',async()=>{
  const s=setup({config:{locationEndpoint:'https://megabox-production.up.railway.app/api/analytics/location'},fetchResult:()=>Promise.resolve(new Response(JSON.stringify({available:false,geo:null,geoToken:null})))});
  await new Promise(resolve=>setTimeout(resolve,0));s.tick(15000);s.api.handleLegacy({type:'quote_form_whatsapp_click',page:'/catalogo'});
  const events=await s.events();assert.ok(events.some(e=>e.type==='quote_form_whatsapp_click'));assert.ok(events.every(e=>e.geoToken===undefined&&e.country===undefined&&e.city===undefined));s.api.dispose();
});
test('location is never requested for opt-out visitors or a destination containing a query, credentials or non-HTTPS scheme',async()=>{
  for(const options of [{navigator:{doNotTrack:'1'},config:{locationEndpoint:'https://megabox-production.up.railway.app/api/analytics/location'}},{config:{locationEndpoint:'http://external.example/api/analytics/location'}},{config:{locationEndpoint:'https://external.example/api/analytics/location?email=private'}},{config:{locationEndpoint:'https://user:password@external.example/api/analytics/location'}}]){
    const s=setup(options);await flush();assert.equal(s.fetches.length,0);s.api.dispose();
  }
});
test('a stalled coarse-location lookup is aborted after five seconds and never blocks quotation events',async()=>{
  let signal;
  const s=setup({config:{locationEndpoint:'https://megabox-production.up.railway.app/api/analytics/location'},fetchResult:(_url,options)=>new Promise((_resolve,reject)=>{signal=options.signal;signal.addEventListener('abort',()=>reject(Error('Aborted')));})});
  await flush();assert.equal(signal.aborted,false);s.tick(5000);await flush();assert.equal(signal.aborted,true);
  assert.equal(s.api.handleLegacy({type:'quote_form_submit',page:'/catalogo',lead:{name:'Synthetic'}}),true);
  assert.equal((await s.events()).filter(e=>e.type==='quote_form_submit').length,1);s.api.dispose();
});

test('quotation requests prefer acknowledged keepalive fetch and do not beacon again after acceptance',async()=>{
  const s=setup();s.api.handleLegacy({type:'quote_form_submit',lead:{name:'Example',email:'example@example.test'}});await flush();
  const requests=s.fetches.filter(x=>x[0]==='/api/analytics/events');assert.equal(requests.length,1);assert.equal(requests[0][1].keepalive,true);assert.equal(requests[0][1].credentials,'omit');
  const payload=JSON.parse(requests[0][1].body);assert.equal(payload.type,'quote_form_submit');assert.equal(payload.trackingVersion,2);
  s.window.fire('pagehide');const beacons=await Promise.all(s.beacons.map(async x=>JSON.parse(await x[1].text())));assert.equal(beacons.filter(e=>e.type==='quote_form_submit').length,0);s.api.dispose();
});
test('an unacknowledged quotation keeps its event identity on retry and page exit backup',async()=>{
  const s=setup({fetchResult:()=>new Promise(()=>{})});s.api.handleLegacy({type:'quote_form_submit',lead:{name:'Example'}});
  const payload=JSON.parse(s.fetches[0][1].body);s.window.fire('pagehide');const backups=await Promise.all(s.beacons.map(async x=>JSON.parse(await x[1].text())));const backup=backups.find(e=>e.type==='quote_form_submit');assert.ok(backup);assert.equal(backup.eventId,payload.eventId);assert.deepEqual(backup,payload);s.api.dispose();
});
test('explicit requests under DNT or GPC retain submitted contact without creating behavioural IDs or sessions',async()=>{
  for(const navigator of [{doNotTrack:'1'},{globalPrivacyControl:true}]){
    const s=setup({navigator});s.installCompat();const original={type:'quote_form_submit',page:'/',anonId:'must-not-forward',sessionId:'must-not-forward',lead:{name:'Example',email:'example@example.test',city:'Goiânia',state:'GO'}};
    const response=await s.window.fetch('/api/analytics/events',{method:'POST',body:JSON.stringify(original)});assert.equal(response.status,202);await flush();
    const events=await s.events();assert.equal(events.length,1);const e=events[0];assert.equal(e.privacyMode,'lead_only');assert.equal(e.type,'quote_form_submit');assert.equal(e.page,'/catalogo');assert.equal(e.lead.email,'example@example.test');
    for(const field of ['anonId','sessionId','pageViewId','trackingVersion','geoToken','visitorGeo','device','previousPage','landingPage'])assert.equal(e[field],undefined);
    assert.equal(s.store.size+s.local.size,0);assert.deepEqual(original.lead,{name:'Example',email:'example@example.test',city:'Goiânia',state:'GO'});s.api.dispose();
  }
});
test('privacy-mode legacy Blob requests are decoded once and unrelated analytics remain suppressed',async()=>{
  const s=setup({navigator:{globalPrivacyControl:true}});s.installCompat();
  s.window.navigator.sendBeacon('/api/analytics/events',new Blob([JSON.stringify({type:'quote_form_submit',lead:{company:'Example'}})]));await new Promise(r=>setTimeout(r,0));
  assert.equal((await s.events()).filter(x=>x.privacyMode==='lead_only').length,1);
  s.window.navigator.sendBeacon('/api/analytics/events',new Blob([JSON.stringify({type:'page_view',page:'/catalogo',anonId:'private'})]));await new Promise(r=>setTimeout(r,0));assert.equal((await s.events()).length,1);assert.equal(s.local.size+s.store.size,0);s.api.dispose();
});

test('privacy mode suppresses malformed string beacons instead of forwarding their raw contents',async()=>{
  const s=setup({navigator:{globalPrivacyControl:true}});s.installCompat();
  for(const data of ['not-json-private','null','[]'])assert.equal(s.window.navigator.sendBeacon('/api/analytics/events',data),true);
  await flush();assert.equal(s.beacons.length,0);assert.equal(s.fetches.length,0);s.api.dispose();
});
test('private routes, disabled collectors, previews and frames cannot use the request-only exception',async()=>{
  for(const options of [{navigator:{doNotTrack:'1'},url:ORIGIN+'/painel/administrador/'},{navigator:{doNotTrack:'1'},config:{enabled:false}},{navigator:{doNotTrack:'1'},frame:true},{navigator:{doNotTrack:'1'},url:ORIGIN+'/catalogo?heatmap=1'}]){
    const s=setup(options);s.api.handleLegacy({type:'quote_form_submit',lead:{name:'Example'}});assert.equal((await s.events()).length,0);assert.equal(s.local.size+s.store.size,0);s.api.dispose();
  }
});
test('turning privacy protection on cannot replay a pending behavioural quotation on exit',async()=>{
  const s=setup({fetchResult:()=>new Promise(()=>{})});s.api.handleLegacy({type:'quote_form_submit',lead:{name:'Example'}});assert.equal(s.fetches.length,1);
  s.window.navigator.globalPrivacyControl=true;s.window.fire('pagehide');s.api.dispose();
  const sent=await Promise.all(s.beacons.map(async x=>JSON.parse(await x[1].text())));assert.equal(sent.filter(e=>e.type==='quote_form_submit').length,0);
});
