import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';

// Pure DOM simulation: no browser session, external network or production records.
// Setup: pnpm --dir .runtime/test-dom add happy-dom@20.14.6 --ignore-scripts
const root=path.resolve(import.meta.dirname,'..');
const {Window}=await import(pathToFileURL(path.join(root,'.runtime/test-dom/node_modules/happy-dom/lib/index.js')).href);
const script=fs.readFileSync(path.join(root,'public_html/assets/admin.js'),'utf8');
const dashboardScript=fs.readFileSync(path.join(root,'public_html/assets/admin-dashboard.js'),'utf8');
const analyticsScript=fs.readFileSync(path.join(root,'public_html/assets/admin-analytics.js'),'utf8'),mapScript=fs.readFileSync(path.join(root,'public_html/assets/brazil-map-data.js'),'utf8');
const analyticsFixture=JSON.parse(fs.readFileSync(path.join(root,'docs/analytics/insights-example.json'),'utf8'));
const css=['admin.css','admin-polish.css','panel-mobile.css','admin-analytics.css'].map(name=>fs.readFileSync(path.join(root,'public_html/assets',name),'utf8')).join('\n');
const php=process.env.PHP_BINARY || path.join(root,'.runtime/php83/php.exe');
const windows=[];let checks=0;
const check=(condition,message)=>{checks++;assert.ok(condition,message);};

function renderHTML(role,readOnly) {
  const view=path.join(root,'public_html/_app/views/dashboard.php').replaceAll('\\','/');
  const code=`function h($v){return htmlspecialchars((string)$v,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');}$role='${role}';$user=['uid'=>'fixture-${role}','email'=>'${role}@example.test','displayName'=>''];$csrf='fixture-csrf';$config=['read_only'=>${readOnly?'true':'false'}];require '${view}';`;
  return execFileSync(php,['-n','-r',code],{encoding:'utf8'}).replace(/<script src="[^"]+"[^>]*><\/script>/g,'');
}
async function settle(window) {for(let index=0;index<8;index++)await delay(0);}
function click(window,selector) {const element=window.document.querySelector(selector);assert.ok(element,'Missing click target '+selector);element.click();return element;}
function fill(window,name,value) {const element=window.document.querySelector(`[name="${name}"]`);assert.ok(element,'Missing form field '+name);element.value=value;element.dispatchEvent(new window.Event('input',{bubbles:true}));return element;}

async function setup({role='admin',readOnly=false,width=1280,initialTab='shipments',failPath='',failStatus=500,defer=false,emptyCollections=[]}={}) {
  const window=new Window({url:`https://fixture.local/painel/${role==='admin'?'administrador':'vendedor'}/${initialTab?'?tab='+encodeURIComponent(initialTab):''}`,width,height:900,settings:{enableJavaScriptEvaluation:true,disableJavaScriptFileLoading:true,disableCSSFileLoading:true,disableIframePageLoading:true,suppressInsecureJavaScriptEnvironmentWarning:true}});
  windows.push(window);window.IntersectionObserver=undefined;
  const requests=[],opened=[],analyticsPollers=[];let release;const gate=defer?new Promise(resolve=>release=resolve):Promise.resolve();
  const analyticsState={revision:1,report:structuredClone(analyticsFixture)};
  const realInterval=window.setInterval.bind(window);window.setInterval=(callback,ms,...args)=>{if(ms===30000)analyticsPollers.push(callback);return realInterval(callback,ms,...args);};
  const now='2026-01-01T12:00:00Z';
  const records={
    clients:[{id:'fixture-client',accountId:'fixture-client',isMainBranch:true,responsavel:'Pessoa de teste',razaoSocial:'Empresa de teste',cnpj:'00000000000100',email:'client@example.test',telefone:'62999990000',endereco:'Endereço de teste',status:'Ativo',sellerId:'fixture-seller'},{id:'fixture-branch',accountId:'fixture-client',branchName:'Unidade de teste',city:'Anápolis',cnpj:'00000000000200',razaoSocial:'Empresa de teste',email:'client@example.test',status:'Ativo'}],
    shipments:[{id:'fixture-shipment',clientId:'fixture-client',clientBranchId:'fixture-branch',code:'FIXTURE-001',eta:'25/12/2026',status:'Em trânsito',description:'Carga de teste',photos:['shipments/fixture-client/fixture.jpg'],documents:[{storagePath:'shipments/fixture-client/document.pdf',filename:'Documento antigo.pdf'}],issueReports:[{description:'Ocorrência de teste',resolved:true,resolutionNote:'Observação preservada'}],sellerId:'fixture-seller',createdAt:now}],
    'shipment-statuses':[{id:'fixture-start',name:'Em trânsito',isInitial:true,color:'#730790'},{id:'fixture-final',name:'Entregue',isFinal:true,color:'#258149'}],
    invites:[{id:'fixture-invite',status:'active',token:'fixture-token',createdAt:now,expiresAt:new Date(Date.now()+86400000).toISOString(),openedAt:now}],
    documents:[],
    catalog:[{id:'fixture-product',name:'Palete de teste',type:'produto',status:'Ativo',description:'Descrição de teste',category:'Madeira',materials:['Madeira'],price:120,images:[]},{id:'fixture-category',name:'Madeira',type:'categoria',status:'Ativo'}],
    users:[{uid:'fixture-admin',email:'admin@example.test',displayName:'Administrador de teste',role:'admin',disabled:false},{uid:'fixture-seller',email:'seller@example.test',displayName:'Vendedor de teste',role:'seller',disabled:false},{uid:'fixture-unknown',email:'unknown@example.test',displayName:'Perfil sem função',role:'unknown',disabled:false}]
  };
  for(const collection of emptyCollections)records[collection]=[];
  window.open=()=>{const tab={opener:null,location:{replace(url){opened.push(url);}},close(){}};return tab;};
  window.fetch=async(input,options={})=>{
    const url=new URL(String(input),window.location.href),method=options.method || 'GET';
    const body=typeof options.body==='string'?JSON.parse(options.body):options.body || {};
    requests.push({path:url.pathname,query:Object.fromEntries(url.searchParams),method,body});
    await gate;
    const json=(data,status=200)=>new window.Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
    if(url.pathname===failPath)return json({message:failStatus===403?'Forbidden':'Serviço de teste indisponível'},failStatus);
    if(url.pathname==='/api/uploads/signed-url')return json({url:'https://fixture.local/file/'+encodeURIComponent(body.path)});
    if(url.pathname==='/api/analytics/report')return json({fromDay:'2026-01-01',toDay:'2026-01-07',totals:{quoteFormSubmits:1,uniqueVisitors:2,uniqueSessions:3},series:[],leads:[{id:'fixture-lead',leadName:'Contato de teste',leadEmail:'lead@example.test',itemName:'Palete de teste',page:'/',device:'desktop'}]});
    if(url.pathname==='/api/analytics/heatmap')return json({hits:1,max:1,gridW:24,gridH:40,counts:{'0_0':1}});
    if(url.pathname==='/api/analytics/revision')return role==='admin'?json({leadRevision:analyticsState.revision,lastLeadAt:1795791600000}):json({message:'Forbidden'},403);
    if(url.pathname==='/api/analytics/insights')return role==='admin'?json(analyticsState.report):json({message:'Forbidden'},403);
    if(url.pathname==='/api/seller/users')return json({sellers:records.users.filter(user=>user.role==='seller')});
    const match=url.pathname.match(/^\/api\/(admin|seller)\/(clients|shipments|shipment-statuses|invites|documents|catalog|users)(?:\/(.+))?$/);
    if(!match)throw new Error('Unexpected test request '+method+' '+url.pathname);
    const [,scope,collection,id]=match,list=records[collection];
    if(scope==='admin' && role!=='admin')return json({message:'Forbidden'},403);
    if(method==='GET')return collection==='users'?json({users:list,nextPageToken:null}):json({items:list});
    if(method==='PATCH') {const item=list.find(record=>(record.id || record.uid)===id);if(!item)return json({message:'Not found'},404);Object.assign(item,body);return json(item);}
    if(method==='POST') {const item={id:`fixture-new-${collection}`,...body};list.push(item);if(collection==='clients'&&id==='manual')return json({id:item.id,passwordLink:'https://fixture.local/reset?token=fixture-only'},201);if(collection==='invites')return json({...item,link:'https://fixture.local/cadastro/cliente?token=fixture-only',expiresAt:new Date(Date.now()+86400000).toISOString()},201);return json(item,201);}
    if(method==='DELETE')return json({ok:true});
    throw new Error('Unexpected test method '+method);
  };
  window.document.write(renderHTML(role,readOnly));
  const style=window.document.createElement('style');style.textContent=css;window.document.head.appendChild(style);
  window.eval(dashboardScript);window.eval(mapScript);window.eval(analyticsScript);window.eval(script);
  // Happy DOM initializes media-listener state as false, even on a matching
  // viewport. Prime its observer before testing a true-to-false resize.
  window.dispatchEvent(new window.Event('resize'));
  if(!defer)await settle(window);
  return {window,requests,records,opened,release,analyticsState,async tickAnalytics(){const at=window.Date.now()+31000;window.Date.now=()=>at;for(const callback of analyticsPollers)await callback();await settle(window);}};
}

try {
  const loading=await setup({defer:true});
  check(loading.window.document.querySelector('[data-action="shipment-new"]').disabled,'Creation is disabled while required data loads');
  check(loading.window.document.querySelector('#content').getAttribute('aria-busy')==='true','Initial loading announces busy state');
  loading.release();await settle(loading.window);
  check(loading.window.document.querySelector('.user-copy strong').textContent==='admin@example.test','Empty Firebase display name falls back to the account email');

  const {window,requests,records,opened,analyticsState,tickAnalytics}=await setup();
  check(window.document.querySelectorAll('[data-tab]').length===7,'Administrator has every original management tab and the overview');
  check(window.document.querySelectorAll('.navigation .panel-custom-icon').length===7&&!window.document.querySelector('.sidebar svg,.topbar svg'),'Sidebar and header use transparent custom icon images');
  check(window.document.querySelector('#content').textContent.includes('Unidade de teste'),'Shipment points to the correct branch');
  check(window.document.querySelector('.table-scroll')?.tabIndex===0,'Wide tables can receive keyboard focus for horizontal navigation');
  click(window,'#theme-toggle');check(window.document.documentElement.dataset.theme==='dark'&&window.document.querySelector('#theme-toggle').getAttribute('aria-pressed')==='true','Theme control communicates its active state');click(window,'#theme-toggle');
  for(const tab of ['clients','users','catalog','reports','heatmap','shipments']){
    click(window,`[data-tab="${tab}"]`);await settle(window);
    check(window.document.querySelector('[aria-current="page"]').dataset.tab===tab,'Active navigation follows '+tab);
    check(window.document.querySelector('#page-title').textContent.trim().length>0,'Each tab has a page title');
  }
  click(window,'[data-action="shipment-detail"]');await settle(window);
  check(window.document.querySelector('#app-dialog').textContent.includes('Documento antigo.pdf'),'Legacy document filename appears in shipment details');
  check(window.document.querySelector('#app-dialog').textContent.includes('Observação preservada'),'Stored occurrence resolution note remains visible');
  click(window,'[data-action="file-open"][data-id*="document.pdf"]');await settle(window);
  check(opened.some(url=>url.includes('document.pdf')),'Legacy storagePath downloads resolve through a read signed URL');
  click(window,'[data-action="dialog-close"]');
  click(window,'[data-action="shipment-edit"]');
  check(window.document.querySelector('[name="eta"]').value==='25/12/2026','Existing Brazilian ETA is preserved in the edit form');
  const cancel=new window.Event('cancel',{cancelable:true});window.document.querySelector('#app-dialog').dispatchEvent(cancel);
  check(!window.document.querySelector('#app-dialog').open,'Escape cancellation closes the form');
  const beforeCancelWrites=requests.filter(request=>['POST','PATCH','DELETE'].includes(request.method)&&request.path!=='/api/uploads/signed-url').length;
  check(beforeCancelWrites===0,'Opening and canceling forms does not mutate records');

  click(window,'[data-action="shipment-edit"]');fill(window,'description','Descrição revisada');
  window.document.querySelector('[data-form="shipment"]').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await settle(window);
  const shipmentWrite=requests.find(request=>request.method==='PATCH'&&request.path.endsWith('/shipments/fixture-shipment')&&Object.hasOwn(request.body,'eta'));
  check(shipmentWrite?.body.eta==='25/12/2026'&&shipmentWrite.body.clientBranchId==='fixture-branch','Saving an existing shipment preserves ETA and exact destination');
  check(records.shipments[0].documents[0].storagePath==='shipments/fixture-client/document.pdf','Saving metadata retains legacy document associations');

  click(window,'[data-tab="clients"]');await settle(window);click(window,'[data-action="client-edit"][data-id="fixture-client"]');
  fill(window,'responsavel','Responsável revisado');window.document.querySelector('[data-form="client"]').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await settle(window);
  const clientWrite=requests.find(request=>request.method==='PATCH'&&request.path.endsWith('/clients/fixture-client'));
  check(clientWrite?.body.responsavel==='Responsável revisado'&&!Object.hasOwn(clientWrite.body,'sellerId'),'Editing client contact details never reassigns its seller');
  click(window,'[data-action="invite-new"]');fill(window,'expiresInHours','36');window.document.querySelector('[data-form="invite"]').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await settle(window);
  check(requests.some(request=>request.method==='POST'&&request.path.endsWith('/invites')&&request.body.expiresInHours===36),'Invite expiration supports intermediate values within the original range');
  check(window.document.querySelector('.invite-link input')?.value.includes('fixture-only'),'Generated invitation is available to copy');click(window,'[data-action="dialog-close"]');

  click(window,'[data-tab="catalog"]');await settle(window);click(window,'[data-action="catalog-edit"][data-id="fixture-product"]');
  fill(window,'name','Produto revisado');fill(window,'materials','Madeira, Plástico');window.document.querySelector('[data-form="catalog"]').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await settle(window);
  const catalogWrite=requests.find(request=>request.method==='PATCH'&&request.path.endsWith('/catalog/fixture-product'));
  check(catalogWrite?.body.name==='Produto revisado'&&catalogWrite.body.price===120&&catalogWrite.body.materials.length===2,'Catalog edit preserves price and serializes material arrays');
  click(window,'[data-action="categories"]');fill(window,'name','Categoria de teste');window.document.querySelector('[data-form="category"]').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await settle(window);
  check(window.document.querySelector('#app-dialog').textContent.includes('Categoria de teste'),'Category creation returns to the updated category manager');click(window,'[data-action="dialog-close"]');
  click(window,'[data-tab="shipments"]');await settle(window);click(window,'[data-action="statuses"]');fill(window,'name','Em separação');window.document.querySelector('[name="isInitial"]').checked=true;window.document.querySelector('[data-form="status"]').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await settle(window);
  check(requests.some(request=>request.method==='POST'&&request.path.endsWith('/shipment-statuses')&&request.body.name==='Em separação'&&request.body.isInitial===true),'Status form retains checked initial-stage semantics while controls are locked');click(window,'[data-action="dialog-close"]');
  click(window,'[data-tab="reports"]');await settle(window);const beforeInvalid=requests.filter(request=>request.path==='/api/analytics/report').length;
  fill(window,'fromDay','2026-02-10');fill(window,'toDay','2026-01-01');window.document.querySelector('#report-filter').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await settle(window);
  check(requests.filter(request=>request.path==='/api/analytics/report').length===beforeInvalid,'An inverted report period is explained without issuing a malformed request');
  fill(window,'fromDay','2026-01-01');fill(window,'toDay','2026-01-07');window.document.querySelector('#report-filter').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await settle(window);
  check(requests.some(request=>request.path==='/api/analytics/report'&&request.query.fromDay==='2026-01-01'&&request.query.toDay==='2026-01-07'),'Report period submits the original fromDay/toDay contract');
  click(window,'[data-tab="heatmap"]');await settle(window);
  check(!window.document.querySelector('#heatmap-frame,#heatmap-overlay')&&window.document.querySelectorAll('.analytics-map-state').length===27,'Site analytics replaces the old page overlay with all 27 official state shapes');
  check(window.document.querySelector('.analytics-volume')&&window.document.querySelector('.analytics-funnel')&&window.document.querySelector('.analytics-pages-table'),'Page metrics, quotation steps and accessible charts are rendered from the supplied report');
  fill(window,'geoBasis','page');fill(window,'state','GO');fill(window,'city','Goiânia');window.document.querySelector('#heatmap-filter').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await settle(window);
  check(requests.some(request=>request.path==='/api/analytics/insights'&&request.query.geoBasis==='page'&&request.query.state==='GO'&&request.query.city==='Goiânia'),'City, state and geography basis are submitted to the protected insights API');
  check(window.location.search.includes('geoBasis=page')&&window.location.search.includes('state=GO'),'Applied geography filters survive page reload in the URL');
  click(window,'[data-action="analytics-journey"]');check(window.document.querySelector('#app-dialog').open&&window.document.querySelector('.analytics-journey-steps'),'Observed quotation path opens in the existing accessible dialog');click(window,'[data-action="dialog-close"]');
  window.document.activeElement?.blur();const initialInsights=requests.filter(request=>request.path==='/api/analytics/insights').length;await tickAnalytics();
  check(requests.filter(request=>request.path==='/api/analytics/insights').length===initialInsights,'Unchanged quotation revision polls only lightweight metadata instead of scanning metrics again');
  analyticsState.revision++;analyticsState.report.totals.quoteSubmits=8;await tickAnalytics();
  check(requests.filter(request=>request.path==='/api/analytics/insights').length===initialInsights+1&&window.document.querySelectorAll('.analytics-insights .overview-kpi-value')[2].textContent==='8','A new quotation revision refreshes the map and metric cards automatically');
  check(window.document.querySelector('[name="city"]').value==='Goiânia'&&window.document.querySelector('[name="geoBasis"]').value==='page','Background quotation refresh preserves the applied city and geography filters');
  window.document.querySelector('#analytics-filters').open=true;const cityInput=window.document.querySelector('[name="city"]');cityInput.value='Texto ainda não aplicado';cityInput.focus();analyticsState.revision++;await tickAnalytics();
  check(requests.filter(request=>request.path==='/api/analytics/insights').length===initialInsights+1&&cityInput.value==='Texto ainda não aplicado','Automatic refresh waits while a filter is being edited and never replaces unsent text');cityInput.blur();
  const auto=window.document.querySelector('#analytics-auto-refresh');auto.checked=false;auto.dispatchEvent(new window.Event('change',{bubbles:true}));check(window.document.querySelector('#analytics-live-status').textContent.includes('pausada'),'Automatic quotation updates can be paused without changing data');
  const pausedRequests=requests.length;await tickAnalytics();check(requests.length===pausedRequests,'Paused automatic updates make no polling requests');

  click(window,'[data-tab="users"]');await settle(window);
  click(window,'[data-action="user-edit"][data-id="fixture-unknown"]');
  fill(window,'displayName','Nome revisado');
  const form=window.document.querySelector('[data-form="user"]');form.dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));
  check(window.document.querySelector('#app-dialog').getAttribute('aria-busy')==='true','Saving locks the entire modal and announces busy state');
  check([...window.document.querySelectorAll('#app-dialog button')].every(button=>button.disabled),'Cancel and secondary controls cannot replace a form during save');
  await settle(window);
  const update=requests.find(request=>request.method==='PATCH'&&request.path.endsWith('/users/fixture-unknown'));
  check(update && !Object.hasOwn(update.body,'role'),'Editing a name never promotes an unknown-role account');
  check(records.users.find(user=>user.uid==='fixture-unknown').displayName==='Nome revisado','The edited fixture data returns in the refreshed table');

  const saveFailure=await setup({failPath:'/api/admin/users/fixture-unknown',failStatus:403});
  click(saveFailure.window,'[data-tab="users"]');await settle(saveFailure.window);click(saveFailure.window,'[data-action="user-edit"][data-id="fixture-unknown"]');
  saveFailure.window.document.querySelector('[data-form="user"]').dispatchEvent(new saveFailure.window.Event('submit',{bubbles:true,cancelable:true}));await settle(saveFailure.window);
  check(saveFailure.window.document.querySelector('#form-error').textContent.includes('Seu perfil não tem permissão'),'A failed save is explained within its form');
  check(saveFailure.window.document.querySelector('#app-dialog').open&&!saveFailure.window.document.querySelector('[data-action="dialog-close"]').disabled,'A failed save preserves the form and restores cancel controls');
  check(saveFailure.window.document.activeElement.id==='form-error','Form errors receive keyboard focus for correction');

  const forbidden=await setup({failPath:'/api/admin/shipments',failStatus:403});
  check(forbidden.window.document.querySelector('#content').textContent.includes('Não foi possível carregar envios'),'Authorization failure is not presented as an empty shipment list');
  check(!forbidden.window.document.querySelector('#content .stats-grid'),'Failed initial reads do not display fabricated zero statistics');
  check(forbidden.window.document.querySelector('#notifications').textContent.includes('Seu perfil não tem permissão'),'Permission failure has a clear Portuguese explanation');
  check(forbidden.window.document.querySelector('[data-action="retry-load"]'),'Failed reads offer a retry action');

  const preview=await setup({readOnly:true});
  check(preview.window.document.querySelector('[data-action="shipment-new"]').disabled,'Read-only preview disables new registrations');
  check(preview.window.document.querySelector('.inline-status').disabled,'Read-only preview disables inline status writes');
  click(preview.window,'[data-action="shipment-edit"]');
  check(preview.window.document.querySelector('[type="submit"]').disabled,'Read-only edit forms remain inspectable with saving disabled');
  preview.window.document.querySelector('form[data-form]').dispatchEvent(new preview.window.Event('submit',{bubbles:true,cancelable:true}));await settle(preview.window);
  check(!preview.requests.some(request=>request.method!=='GET'&&request.path!=='/api/uploads/signed-url'),'Forced read-only submit does not send a mutation');

  const mobile=await setup({role:'seller',width:390});
  check(mobile.window.document.querySelectorAll('[data-tab]').length===3,'Seller navigation is limited to overview, shipments and clients');
  check(mobile.window.document.querySelectorAll('.mobile-dock .dock-item').length===4&&mobile.window.document.querySelectorAll('[data-mobile-tab]').length===3,'Seller dock has four items and More preserves the three authorized areas');
  check(!mobile.window.document.querySelector('[data-mobile-tab="users"],[data-mobile-tab="catalog"],[data-mobile-tab="reports"],[data-mobile-tab="heatmap"]'),'Seller More never exposes administrative areas');
  check(!mobile.requests.some(request=>request.path.startsWith('/api/admin/')),'Seller bootstrapping never requests administrator endpoints');
  check(mobile.window.document.querySelector('#sidebar').inert===true,'Closed mobile sidebar is removed from keyboard navigation');
  check(mobile.window.document.querySelector('#mobile-menu').hidden&&mobile.window.document.querySelector('#mobile-menu').disabled,'The former mobile hamburger is hidden and disabled');
  click(mobile.window,'#dock-more');
  check(mobile.window.document.querySelector('#dock-more').getAttribute('aria-expanded')==='true'&&!mobile.window.document.querySelector('#mobile-more').hidden,'More exposes its expanded state and visible dialog');
  check(mobile.window.document.querySelector('.main-shell').inert===true,'Open mobile menu prevents background focus');
  check(mobile.window.document.querySelector('.skip-link').inert===true&&mobile.window.document.body.classList.contains('more-open'),'More also removes the skip link from focus and locks background scrolling');
  const more=mobile.window.document.querySelector('#mobile-more');
  check(more.contains(mobile.window.document.activeElement),'Opening More focuses a control inside the sheet');
  const moreControls=[...more.querySelectorAll('button:not([disabled])')],firstMore=moreControls[0],lastMore=moreControls.at(-1);
  lastMore.focus();lastMore.dispatchEvent(new mobile.window.KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}));
  check(mobile.window.document.activeElement===firstMore,'Tab on the last More control wraps focus to the first control');
  firstMore.dispatchEvent(new mobile.window.KeyboardEvent('keydown',{key:'Tab',shiftKey:true,bubbles:true,cancelable:true}));
  check(mobile.window.document.activeElement===lastMore,'Shift+Tab on the first More control wraps focus to the last control');
  lastMore.dispatchEvent(new mobile.window.KeyboardEvent('keydown',{key:'/',bubbles:true,cancelable:true}));
  check(more.contains(mobile.window.document.activeElement),'The global search shortcut cannot move focus behind More');
  mobile.window.document.dispatchEvent(new mobile.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  check(mobile.window.document.querySelector('#dock-more').getAttribute('aria-expanded')==='false'&&more.hidden,'Escape closes More and collapses its trigger');
  check(mobile.window.document.activeElement.id==='dock-more'&&!mobile.window.document.querySelector('.main-shell').inert,'Closing More restores focus to its trigger and releases the workspace');
  click(mobile.window,'#dock-more');click(mobile.window,'#mobile-more-backdrop');
  check(more.hidden&&mobile.window.document.activeElement.id==='dock-more','Tapping the backdrop closes More and restores the trigger');
  click(mobile.window,'#dock-more');click(mobile.window,'[data-mobile-tab="clients"]');
  check(more.hidden&&mobile.window.document.querySelector('[data-dock-tab="clients"]').getAttribute('aria-current')==='page','More navigation opens the original client area and updates the dock');
  check(!mobile.window.document.querySelector('.main-shell').inert&&mobile.window.document.activeElement.id==='page-title','Selecting a page releases the sheet and focuses the new heading');

  const mobileAdmin=await setup({width:390});
  check(mobileAdmin.window.document.querySelectorAll('.mobile-dock .dock-item').length===5&&mobileAdmin.window.document.querySelectorAll('[data-mobile-tab]').length===7,'Administrator has five dock items and all seven areas in More');
  for(const tab of ['overview','shipments','clients','users','catalog','reports','heatmap']){
    click(mobileAdmin.window,'#dock-more');click(mobileAdmin.window,`[data-mobile-tab="${tab}"]`);await settle(mobileAdmin.window);
    check(mobileAdmin.window.document.querySelector('#page-title').textContent.length>0&&mobileAdmin.window.document.querySelector('[data-mobile-tab="'+tab+'"]').getAttribute('aria-current')==='page','More preserves access to the administrator area '+tab);
  }
  const moreTrigger=mobileAdmin.window.document.querySelector('#dock-more');
  check(moreTrigger.classList.contains('is-active')&&moreTrigger.textContent.includes('Mais')&&moreTrigger.textContent.includes('Mapa de calor')&&moreTrigger.querySelector('img').getAttribute('src').includes('/heatmap.webp'),'More indicates a secondary active area while retaining its discovery label');
  click(mobileAdmin.window,'[data-dock-tab="shipments"]');
  check(!moreTrigger.classList.contains('is-active')&&moreTrigger.querySelector('img').getAttribute('src').includes('/more.webp'),'Selecting a primary dock item clears the secondary active state');
  click(mobileAdmin.window,'[data-action="shipment-detail"]');
  check(mobileAdmin.window.document.body.classList.contains('panel-dialog-open')&&mobileAdmin.window.document.querySelector('#app-dialog').open,'Native form/detail dialogs set the dock visibility guard');
  mobileAdmin.window.document.querySelector('#app-dialog').dispatchEvent(new mobileAdmin.window.Event('cancel',{cancelable:true}));
  check(!mobileAdmin.window.document.body.classList.contains('panel-dialog-open')&&!mobileAdmin.window.document.querySelector('#app-dialog').open,'Native Escape cancellation releases the dock visibility guard');
  click(mobileAdmin.window,'#dock-more');
  mobileAdmin.window.happyDOM.setWindowSize({width:1280,height:900});await settle(mobileAdmin.window);
  check(mobileAdmin.window.document.querySelector('#mobile-more').hidden&&!mobileAdmin.window.document.querySelector('.main-shell').inert&&!mobileAdmin.window.document.querySelector('#sidebar').inert,'Changing to desktop closes More and releases desktop navigation');
  mobileAdmin.window.happyDOM.setWindowSize({width:390,height:900});await settle(mobileAdmin.window);
  click(mobileAdmin.window,'#dock-more');click(mobileAdmin.window,'[data-dock-utility="theme"]');
  check(mobileAdmin.window.document.documentElement.dataset.theme==='dark'&&mobileAdmin.window.document.querySelector('#mobile-more').hidden,'More theme utility delegates the existing toggle and closes the sheet');
  click(mobileAdmin.window,'#dock-more');
  check(mobileAdmin.window.document.querySelector('[data-dock-utility="theme"]').getAttribute('aria-pressed')==='true'&&mobileAdmin.window.document.querySelector('[data-dock-utility="theme"]').textContent.includes('claro'),'More theme state stays synchronized with the existing control');
  const beforeRefresh=mobileAdmin.requests.filter(request=>request.path==='/api/admin/shipments').length;
  click(mobileAdmin.window,'[data-dock-utility="refresh"]');click(mobileAdmin.window,'[data-dock-utility="refresh"]');await settle(mobileAdmin.window);
  check(mobileAdmin.requests.filter(request=>request.path==='/api/admin/shipments').length===beforeRefresh+1,'Repeated refresh taps delegate one existing read cycle instead of duplicating requests');
  let siteClicks=0;mobileAdmin.window.document.querySelector('.site-link').addEventListener('click',event=>{event.preventDefault();siteClicks++;});
  click(mobileAdmin.window,'#dock-more');click(mobileAdmin.window,'[data-dock-utility="site"]');
  check(siteClicks===1&&mobileAdmin.window.document.querySelector('#mobile-more').hidden,'More site utility reuses the existing authorized link');

  const mobilePreview=await setup({role:'seller',readOnly:true,width:390,failPath:'/_system/logout',failStatus:503});
  click(mobilePreview.window,'#dock-more');click(mobilePreview.window,'[data-dock-utility="refresh"]');await settle(mobilePreview.window);
  check(!mobilePreview.requests.some(request=>request.method!=='GET'),'Read-only More refresh only performs existing reads');
  click(mobilePreview.window,'#dock-more');click(mobilePreview.window,'[data-dock-utility="logout"]');click(mobilePreview.window,'[data-dock-utility="logout"]');await settle(mobilePreview.window);
  const logoutRequests=mobilePreview.requests.filter(request=>request.path==='/_system/logout');
  check(logoutRequests.length===1&&logoutRequests[0].method==='POST'&&logoutRequests[0].body.csrf==='fixture-csrf','More logout delegates one original CSRF-protected session request even in read-only mode');
  check(!mobilePreview.window.document.querySelector('#logout').disabled&&!mobilePreview.window.document.querySelector('[data-dock-utility="logout"]').disabled,'A failed logout restores both original and More controls for retry');

  const empty=await setup({emptyCollections:['clients','shipments','shipment-statuses']});
  check(empty.window.document.querySelector('#content').textContent.includes('Nenhum envio encontrado'),'A successful empty query has an explicit empty state');
  click(empty.window,'[data-action="shipment-new"]');
  check(empty.window.document.querySelector('#dialog-title').textContent==='Antes do primeiro envio','First shipment explains its missing customer and status prerequisites');
  check(empty.window.document.querySelector('[data-action="client-new"]')&&empty.window.document.querySelector('[data-action="statuses"]'),'Empty-state workflow links directly to the required setup actions');

  const overview=await setup({initialTab:null});
  check(overview.window.document.querySelector('[aria-current="page"]').dataset.tab==='overview','Opening the panel without query starts with its dashboard');
  check(overview.window.document.querySelectorAll('.overview-kpi').length===4,'Overview has four data-driven indicators');
  check(!overview.window.document.querySelector('.overview-updated').textContent.includes('Atualizando'),'The overview does not keep a stale loading label after data finishes loading');
  check(overview.window.document.querySelector('.dashboard-recent-table').textContent.includes('FIXTURE-001'),'Overview renders real loaded shipment codes');
  const period=overview.window.document.querySelector('[data-dashboard-period]');period.value='7';period.dispatchEvent(new overview.window.Event('change',{bubbles:true}));
  check(overview.window.document.querySelector('[data-dashboard-period]').value==='7','Changing the chart period preserves the selected range');
  click(overview.window,'[data-dashboard-filter="issues"]');
  check(overview.window.document.querySelector('.attention-filter')?.textContent.includes('ocorrências pendentes')&&!overview.window.document.querySelector('.data-table tbody tr'),'The attention shortcut excludes resolved occurrences and exposes the applied filter');
  click(overview.window,'[data-clear-attention]');
  check(overview.window.document.querySelectorAll('.data-table tbody tr').length===1,'Clearing the attention filter restores the loaded list');
  click(overview.window,'[data-tab="overview"]');
  const overviewReads=overview.requests.length;
  click(overview.window,'[data-dashboard-link="shipments"]');
  check(overview.window.document.querySelector('[aria-current="page"]').dataset.tab==='shipments'&&overview.requests.length===overviewReads,'Overview shortcuts open the existing list without duplicate API fetches');
  check(new URL(overview.window.location.href).searchParams.get('tab')==='shipments','The shipment URL preserves the selected list on reload after the default changed to overview');
  check(overview.window.document.querySelector('#page-banner h2')?.textContent.includes('cada etapa'),'Each operational page has an appropriate banner');
  const globalSearch=overview.window.document.querySelector('#panel-search-input');globalSearch.value='FIXTURE';globalSearch.dispatchEvent(new overview.window.Event('input',{bubbles:true}));
  check(globalSearch.getAttribute('aria-expanded')==='true'&&overview.window.document.querySelector('[data-search-result="shipments"]'),'Global search finds only loaded data and exposes its results');
  click(overview.window,'[data-search-result="shipments"]');await settle(overview.window);
  check(overview.window.document.querySelector('#app-dialog').open&&overview.window.document.querySelector('#panel-search-results').hidden,'A search result opens the original detail dialog and closes the results');
  click(overview.window,'[data-action="dialog-close"]');
  const sellerOverview=await setup({role:'seller',initialTab:null});
  check(sellerOverview.window.document.querySelector('[aria-current="page"]').dataset.tab==='overview'&&!sellerOverview.window.document.querySelector('[data-dashboard-link="reports"]'),'Seller overview never exposes the administrative report shortcut');
  check(!sellerOverview.requests.some(request=>request.path.startsWith('/api/admin/')),'Seller dashboard does not expand API privileges');
  const failedOverview=await setup({initialTab:null,failPath:'/api/admin/shipments',failStatus:503});
  check(failedOverview.window.document.querySelector('.overview-kpi-value').textContent==='—','Unavailable shipment data is never presented as zero on the overview');
  check(failedOverview.window.document.querySelector('#notifications').textContent.includes('Envios'),'Overview keeps the read failure visible');
  check(!overview.requests.some(request=>['PATCH','DELETE'].includes(request.method)),'New dashboard and search navigation do not mutate business records');

  console.log(JSON.stringify({ok:true,checks,environment:'Happy DOM with PHP-rendered staff view and fixture-only fetch',verified:['all administrator tabs','seller scope','loading and retry states','authorization feedback','modal cancellation and save locking','shipment/client/catalog/category/status/invite form payloads','report date validation and heatmap toggles','unknown-role edit payload','legacy documents and ETA','read-only write blocking','mobile keyboard navigation and first-use prerequisites']},null,2));
} finally {await Promise.all(windows.map(window=>window.happyDOM.close()));}
