import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
const root=path.resolve(import.meta.dirname,'..');
const {Window}=await import(pathToFileURL(path.join(root,'.runtime/test-dom/node_modules/happy-dom/lib/index.js')).href);
const php=process.env.PHP_BINARY||path.join(path.dirname(root),'Megabox/.runtime/php83/php.exe');
let checks=0,external=0;const windows=[];
const check=(condition,label)=>{checks++;assert.ok(condition,label);};
const equal=(actual,expected,label)=>{checks++;assert.deepEqual(actual,expected,label);};
const settle=async()=>{for(let i=0;i<12;i++)await delay(0);};
function documentHTML(role){const view=path.join(root,'public_html/_app/views/dashboard.php').replaceAll('\\','/');return execFileSync(php,['-n','-r',`function h($v){return htmlspecialchars((string)$v,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');}$role='${role}';$user=['uid'=>'fixture-${role}','email'=>'${role}@example.test','displayName'=>'Revisão de exemplo'];$csrf='fixture-csrf';$config=['read_only'=>true];require '${view}';`],{encoding:'utf8'}).replace(/<script src="[^"]+"[^>]*><\/script>/g,'');}
const leads=Array.from({length:45},(_,i)=>({id:'record-'+i,leadId:'source-'+i,ts:1795791600000+i*86400000,page:i===0?'':'/catalogo',device:i===0?null:'desktop',city:i===0?'Goiânia':'Cidade '+i,state:'GO',provenance:i<30?'tracked_event':'lead_record',historical:i%2===0,trackingKnown:i<30}));
const payload={schemaVersion:2,period:'all',fromDay:'2026-02-27',toDay:'2026-11-30',seriesGranularity:'month',totals:{pageViews:30,visitors:20,sessions:25,measuredViews:10,avgActiveDurationMs:10000,avgScrollPercent:50,quoteSubmits:45,convertedSessions:15,conversionRate:60,quoteCtaClicks:18,quoteStarts:17,whatsappClicks:1,heatClicks:1,exits:1,bounceRate:0},leadSummary:{total:45,observedEventSubmits:30,historicalWithoutEvent:8,recordOnlySubmits:15,withoutDate:0,withoutLocation:0},leads,pages:[{page:'/catalogo',pageViews:30,quoteSubmits:44,sessions:25}],geography:[{basis:'lead',country:'BR',state:'GO',city:'Goiânia',lat:-16.7,lon:-49.3,pageViews:null,quoteSubmits:45}],series:[{day:'2026-02-01',pageViews:0,quoteSubmits:20},{day:'2026-11-01',pageViews:30,quoteSubmits:25}],quality:{legacyViews:30,durationSamples:10,truncated:false},sources:[],transitions:[],quoteJourneys:[],scrollDepth:[]};
async function setup(role='admin',width=390){
 const window=new Window({url:`https://fixture.local/painel/${role==='admin'?'administrador':'vendedor'}/?tab=heatmap`,width,height:844,settings:{enableJavaScriptEvaluation:true,disableJavaScriptFileLoading:true,disableCSSFileLoading:true,disableIframePageLoading:true,suppressInsecureJavaScriptEnvironmentWarning:true}});windows.push(window);
 const requests=[];let held=null,detailResponseStatus=200;
 window.IntersectionObserver=undefined;window.fetch=async(input,options={})=>{
  const url=new URL(String(input),window.location.href);if(url.origin!=='https://fixture.local'){external++;throw Error('External fetch forbidden');}
  requests.push({path:url.pathname,query:Object.fromEntries(url.searchParams),method:options.method||'GET'});
  const json=(data,status=200)=>new window.Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
  if(url.pathname==='/api/analytics/revision')return json({leadRevision:45,lastLeadAt:1795791600000});
  if(url.pathname==='/api/analytics/insights')return json(structuredClone(payload));
  if(url.pathname.startsWith('/api/analytics/lead-records/')){if(held)await held.promise;return detailResponseStatus===200?json({lead:{id:url.pathname.split('/').at(-1),ts:Date.UTC(2026,10,27),datePrecision:'day',page:'',device:null,leadName:'Contato de exemplo',leadEmail:'contato@example.test',leadPhone:'(00) 00000-0000',leadCity:'Goiânia',leadState:'GO',leadMessage:'Mensagem de exemplo'}}):json({message:'Forbidden'},detailResponseStatus);}
  if(/^\/api\/(admin|seller)\/users$/.test(url.pathname))return json({users:[],nextPageToken:null});
  if(/^\/api\/(admin|seller)\//.test(url.pathname))return json({items:[]});
  throw Error('Unexpected fixture route '+url.pathname);
 };
 window.document.write(documentHTML(role));for(const file of ['admin-dashboard.js','brazil-map-data.js','admin-analytics.js','admin.js'])window.eval(fs.readFileSync(path.join(root,'public_html/assets',file),'utf8'));
 window.dispatchEvent(new window.Event('resize'));await settle();
 return {window,requests,hold(){let release;held={promise:new Promise(r=>release=r)};return ()=>{release();held=null;};},deny(status){detailResponseStatus=status;}};
}
const click=(w,selector)=>{const el=w.document.querySelector(selector);assert.ok(el,'Missing '+selector);el.click();return el;};
const change=(w,selector,value)=>{const el=w.document.querySelector(selector);assert.ok(el,'Missing '+selector);el.value=value;el.dispatchEvent(new w.Event('change',{bubbles:true}));return el;};
try{
 const {window:w,requests,hold,deny}=await setup();const d=w.document;
 const first=requests.find(x=>x.path==='/api/analytics/insights');equal(first.query.period,'all','Default queries all historical periods explicitly');equal(first.query.geoBasis,'lead','Default uses city declared on form');equal(first.query.days,undefined,'All time never becomes a malformed numeric days parameter');
 equal(d.querySelector('[name="days"]').value,'all','All history selected in the form');equal(d.querySelector('[data-analytics-map="metric"]').value,'quoteSubmits','Default map shows quotations');equal(d.querySelector('[data-analytics-map="basis"]').value,'lead','Map declares the source of geography');check(d.querySelector('.analytics-map-marker')?.textContent.includes('45'),'Real supplied lead count becomes marker, not fake visits');
 equal(d.querySelectorAll('[data-action="analytics-lead-detail"]').length,20,'Lead list starts with twenty entries');check(d.querySelector('.analytics-leads-table').textContent.includes('Histórico preservado'),'Historical marker present');check(!d.querySelector('#content').textContent.includes('contato@example.test'),'No contact address appears before individual detail request');
 click(w,'[data-action="analytics-leads-next"]');await settle();equal(d.querySelectorAll('[data-action="analytics-lead-detail"]').length,20,'Second page has twenty records');click(w,'[data-action="analytics-leads-next"]');await settle();equal(d.querySelectorAll('[data-action="analytics-lead-detail"]').length,5,'Last page preserves five records');
 const search=d.querySelector('[data-filter="analyticsLead"]');search.value='GOIANIA';search.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();equal(d.querySelectorAll('[data-action="analytics-lead-detail"]').length,1,'City search ignores accents and resets pagination');check(d.querySelector('.analytics-leads-table').textContent.includes('Página não registrada'),'Missing page stays unknown');
 click(w,'[data-action="analytics-lead-detail"]');await settle();check(d.querySelector('#app-dialog').open,'Individual contact opens in existing dialog');check(d.querySelector('#app-dialog').textContent.includes('contato@example.test'),'Contact fetched only on demand');check(d.querySelector('#app-dialog').textContent.includes('27/11/2026 (sem horário)'),'Date-only contact retains UTC calendar day without an invented time');check(requests.some(x=>x.path==='/api/analytics/lead-records/source-0'&&x.method==='GET'),'Detail uses original lead id in protected GET');check(!requests.some(x=>x.method!=='GET'),'All lead actions are read only');
 click(w,'[data-action="dialog-close"]');const release=hold();click(w,'[data-action="analytics-lead-detail"]');await settle();click(w,'[data-action="dialog-close"]');release();await settle();check(!d.querySelector('#app-dialog').open,'Late detail cannot reopen a closed dialog');
 deny(403);click(w,'[data-action="analytics-lead-detail"]');await settle();check(!d.querySelector('#app-dialog').textContent.includes('contato@example.test'),'Denied detail does not retain another contact');check(d.querySelector('#app-dialog').textContent.includes('Não foi possível'),'Denied detail has recoverable error state');click(w,'[data-action="dialog-close"]');
 change(w,'[data-analytics-map="metric"]','pageViews');await settle();const access=requests.filter(x=>x.path==='/api/analytics/insights').at(-1);equal(access.query.geoBasis,'visitor','Selecting accesses switches from declared city to approximate visitor location');equal(d.querySelector('[data-analytics-map="basis"]').value,'visitor','Map shows the switched geography basis');
 change(w,'[data-analytics-map="basis"]','lead');await settle();equal(d.querySelector('[data-analytics-map="metric"]').value,'quoteSubmits','Returning to declared geography restores quotations');
 change(w,'[name="days"]','30');d.querySelector('#heatmap-filter').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await settle();equal(requests.filter(x=>x.path==='/api/analytics/insights').at(-1).query.days,'30','Numeric date ranges retain existing API contract');
 d.querySelector('[name="fromDay"]').value='2026-02-27';d.querySelector('[name="toDay"]').value='2026-11-30';change(w,'[name="days"]','all');equal(d.querySelector('[name="fromDay"]').value,'','Selecting full history clears stale date boundaries');equal(d.querySelector('[name="toDay"]').value,'','Both stale boundaries cleared');
 click(w,'[data-action="analytics-clear"]');await settle();equal(d.querySelector('[name="days"]').value,'all','Clear restores complete history');equal(d.querySelector('[data-filter="analyticsLead"]').value,'','Clear removes local lead search');
 const seller=await setup('seller');check(!seller.requests.some(x=>x.path.startsWith('/api/analytics/')),'Seller never requests analytics or contact details');check(!seller.window.document.querySelector('[data-action="analytics-lead-detail"]'),'Seller cannot navigate lead metadata');
 equal(external,0,'No external request made');
 console.log(JSON.stringify({ok:true,checks,source:'actual_admin_controller_and_view',external_requests:external,production_mutations:0}));
}finally{for(const w of windows)await w.happyDOM.close();}
