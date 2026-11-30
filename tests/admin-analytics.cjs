const test = require('node:test');
const assert = require('node:assert/strict');
const panel = require('../public_html/assets/admin-analytics.js');
const map = require('../public_html/assets/brazil-map-data.js');

// Pure presentation tests with fictitious records. No browser, API or Firebase.
const totals = overrides => ({pageViews:30,visitors:15,sessions:20,measuredViews:12,avgActiveDurationMs:45000,
  avgScrollPercent:55,quoteCtaClicks:8,quoteStarts:5,quoteSubmits:3,convertedSessions:3,conversionRate:15,
  whatsappClicks:4,heatClicks:25,exits:5,bounceRate:20,...overrides});
const data = overrides => ({schemaVersion:2,timezone:'UTC',totals:totals(),quality:{legacyViews:0,v2Views:30,durationSamples:12,truncated:false},
  pages:[],series:[],sources:[],transitions:[],quoteJourneys:[],scrollDepth:[],geography:[],...overrides});
const page = (path,overrides={}) => ({page:path,pageViews:10,sessions:8,avgActiveDurationMs:12000,avgScrollPercent:65,
  quoteSubmits:2,convertedSessions:2,conversionRate:25,entries:3,exits:1,...overrides});
const place = (basis,overrides={}) => ({basis,country:'BR',state:'GO',city:'Goiânia',lat:-16.7,lon:-49.3,pageViews:11,quoteSubmits:1,...overrides});
const html = (payload,ui={}) => panel.render(payload,{mapData:map,dateTime:()=> '27/11/2026 10:00'},ui);
const markerTags = value => [...value.matchAll(/<a\b[^>]*class="analytics-map-marker"[^>]*>/g)].map(match=>match[0]);
const attribute = (tag,name) => tag.match(new RegExp('(?:^|\\s)'+name+'="([^"]*)"'))?.[1] || '';
const markers = value => markerTags(value).map(tag=>({state:attribute(tag,'data-state'),city:attribute(tag,'data-city'),label:attribute(tag,'aria-label')}));
const mapPoints = value => [...value.matchAll(/(<a\b[^>]*class="analytics-map-marker"[^>]*>)([\s\S]*?)<\/a>/g)].map(([,tag,body])=>{
  const circle=body.match(/<circle class="analytics-map-point"[^>]*>/)?.[0];
  const leader=body.match(/<path d="M([-\d.]+),([-\d.]+)L([-\d.]+),([-\d.]+)" class="analytics-map-leader"/);
  return {city:attribute(tag,'data-city'),state:attribute(tag,'data-state'),x:Number(attribute(circle||'','cx')),y:Number(attribute(circle||'','cy')),radius:Number(attribute(circle||'','r')),leader:leader?leader.slice(1).map(Number):null};
});
function csvRows(value) {
  const rows=[];let row=[],cell='',quoted=false;
  for(let i=value.charCodeAt(0)===0xfeff?1:0;i<value.length;i++){
    const char=value[i];
    if(char==='"'){if(quoted&&value[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
    else if(char===';'&&!quoted){row.push(cell);cell='';}
    else if(char==='\r'&&value[i+1]==='\n'&&!quoted){row.push(cell);rows.push(row);row=[];cell='';i++;}
    else cell+=char;
  }
  row.push(cell);rows.push(row);return rows;
}
test('unavailable metrics remain distinct from a measured zero and the supplied overall average stays authoritative',()=>{
  for(const value of [null,undefined,NaN,Infinity,'1000'])assert.equal(panel.duration(value),'—');
  assert.equal(panel.duration(0),'0 s');assert.equal(panel.duration(45000),'45 s');assert.equal(panel.duration(125000),'2 min 05 s');
  const missing=html(data({totals:totals({avgActiveDurationMs:null,avgScrollPercent:null,conversionRate:null,measuredViews:0}),quality:{legacyViews:30,durationSamples:0}}));
  assert.match(missing,/Tempo ativo médio<\/span>[\s\S]*?overview-kpi-value">—<\/strong>/);
  assert.match(missing,/Conversão por sessão<\/span>[\s\S]*?overview-kpi-value">—<\/strong>/);
  assert.match(missing,/não têm todas as novas medidas/);assert.match(missing,/O traço indica uma informação que não foi medida/);
  const known=html(data({totals:totals({avgActiveDurationMs:0,avgScrollPercent:0,conversionRate:0})}));
  assert.match(known,/Tempo ativo médio<\/span>[\s\S]*?overview-kpi-value">0 s<\/strong>/);assert.match(known,/Rolagem média <strong>0%<\/strong>/);
  const average=html(data({totals:totals({avgActiveDurationMs:45000}),pages:[page('/a',{avgActiveDurationMs:1000,pageViews:100}),page('/b',{avgActiveDurationMs:9000,pageViews:1})]}));
  assert.match(average,/Tempo ativo médio<\/span>[\s\S]*?overview-kpi-value">45 s<\/strong>/);
});
test('map asset contains exactly the 27 unique Brazilian states, complete geometry and a finite local projection',()=>{
  const expected='AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ').sort();
  assert.deepEqual(map.states.map(state=>state.code).sort(),expected);assert.equal(new Set(map.states.map(state=>state.id)).size,27);
  for(const state of map.states){assert.ok(state.name&&state.path.startsWith('M')&&state.path.length>100);assert.ok(/^[MLZ0-9.,-]+$/.test(state.path));assert.ok(state.center.every(Number.isFinite));}
  assert.ok(Object.values(map.projection).every(Number.isFinite));assert.match(map.source,/IBGE/i);
  const rendered=panel.brazil(data(),map,{});assert.equal((rendered.match(/class="analytics-map-state(?: is-selected)?"/g)||[]).length,27);
  assert.match(rendered,/<svg[^>]*class="analytics-brazil-map"/);assert.doesNotMatch(rendered,/<iframe|maps\.google|mapbox|leaflet/i);
});
test('visitor, page and declared-lead geography never mix and lead mode never invents accesses',()=>{
  const input=data({geography:[place('visitor'),place('page',{state:'SP',city:'São Paulo',lat:-23.6,lon:-46.6,pageViews:22,quoteSubmits:2}),place('lead',{state:'DF',city:'Brasília',lat:-15.8,lon:-47.9,pageViews:999,quoteSubmits:3})]});
  const visitor=panel.brazil(input,map,{geoBasis:'visitor',mapGroup:'states',mapMetric:'pageViews'});
  assert.deepEqual(markers(visitor).map(item=>item.state),['GO']);assert.match(markers(visitor)[0].label,/: 11 visualizações$/);
  const pages=panel.brazil(input,map,{geoBasis:'page',mapGroup:'states',mapMetric:'pageViews'});
  assert.deepEqual(markers(pages).map(item=>item.state),['SP']);assert.match(markers(pages)[0].label,/: 22 visualizações$/);
  const leads=panel.brazil(input,map,{geoBasis:'lead',mapGroup:'states',mapMetric:'pageViews'});
  assert.deepEqual(markers(leads).map(item=>item.state),['DF']);assert.match(markers(leads)[0].label,/: 3 cotações$/);assert.match(leads,/<option value="quoteSubmits" selected>Cotações<\/option>/);assert.match(leads,/data-analytics-map="basis"/);
  assert.match(leads,/Cidade fornecida no formulário; não comprova presença física/);assert.match(pages,/não indica origem física do visitante/);
});
test('city points require finite coordinates inside the map rather than guessed municipal or state centroids',()=>{
  const input=data({geography:[place('visitor'),place('visitor',{city:'No coordinates',lat:null,lon:null}),place('visitor',{city:'NaN coordinates',lat:NaN,lon:-49}),
    place('visitor',{city:'Infinite coordinates',lat:-16,lon:Infinity}),place('visitor',{city:'Invalid latitude',lat:999,lon:-49}),
    place('visitor',{city:'Invalid longitude',lat:-16,lon:999}),place('visitor',{city:'Outside Brazil',lat:0,lon:0})]});
  const rendered=panel.brazil(input,map,{geoBasis:'visitor',mapGroup:'cities',mapMetric:'pageViews'});
  assert.deepEqual(markers(rendered).map(item=>item.city),['Goiânia']);assert.doesNotMatch(rendered,/(?:cx|cy)="(?:NaN|Infinity|-Infinity)"/);
  assert.match(rendered,/Sem coordenadas da cidade/);
});
test('unknown and foreign locations remain separate from Brazilian markers even when a plausible UF is supplied',()=>{
  const input=data({geography:[place('visitor',{country:'US',state:'SP',city:'Foreign city',pageViews:5}),place('visitor',{country:'',state:'GO',city:'Unknown country',pageViews:7}),
    place('visitor',{country:'BR',state:'',city:'Unknown state',pageViews:9}),place('visitor',{country:'BR',state:'XX',city:'Invalid state',pageViews:3})]});
  const rendered=panel.brazil(input,map,{geoBasis:'visitor',mapGroup:'states'});
  assert.equal(markers(rendered).length,0);assert.match(rendered,/Sem pontos para este filtro/);
  assert.match(rendered,/Fora do Brasil <strong>5<\/strong>/);assert.match(rendered,/Sem UF identificada <strong>19<\/strong>/);
});
test('named geographic coverage uses the selected basis and metric without double-counting unknown or foreign records',()=>{
  const input=data({geo:{visitor:{locatedViews:4,unlocatedViews:7,foreignViews:5,locatedQuotes:1,unlocatedQuotes:2,foreignQuotes:1},
    page:{locatedViews:20,unlocatedViews:90,foreignViews:8,locatedQuotes:2,unlocatedQuotes:9,foreignQuotes:4},
    lead:{locatedViews:null,unlocatedViews:null,foreignViews:null,locatedQuotes:7,unlocatedQuotes:3,foreignQuotes:1}},
    geography:[place('visitor',{city:'State only',lat:null,lon:null,pageViews:4,quoteSubmits:1}),place('visitor',{country:'',state:'',pageViews:7,quoteSubmits:2}),
      place('visitor',{country:'US',state:'',pageViews:5,quoteSubmits:1}),place('page',{state:'SP',pageViews:20,quoteSubmits:2}),place('lead',{state:'DF',pageViews:999,quoteSubmits:7})]});
  const visitorStates=panel.brazil(input,map,{geoBasis:'visitor',mapGroup:'states'});
  assert.match(visitorStates,/Sem UF identificada <strong>7<\/strong>/);assert.match(visitorStates,/Fora do Brasil <strong>5<\/strong>/);
  const visitorCities=panel.brazil(input,map,{geoBasis:'visitor',mapGroup:'cities'});
  assert.match(visitorCities,/Sem coordenadas da cidade <strong>11<\/strong>/);assert.match(visitorCities,/Fora do Brasil <strong>5<\/strong>/);
  const pageBasis=panel.brazil(input,map,{geoBasis:'page',mapGroup:'states'});
  assert.match(pageBasis,/Sem UF identificada <strong>90<\/strong>/);assert.match(pageBasis,/Fora do Brasil <strong>8<\/strong>/);
  const leadBasis=panel.brazil(input,map,{geoBasis:'lead',mapGroup:'states',mapMetric:'pageViews'});
  assert.match(leadBasis,/Sem UF identificada <strong>3<\/strong>/);assert.match(leadBasis,/Fora do Brasil <strong>1<\/strong>/);assert.match(markers(leadBasis)[0].label,/: 7 cotações$/);
  const visitorQuotes=panel.brazil(input,map,{geoBasis:'visitor',mapGroup:'states',mapMetric:'quoteSubmits'});
  assert.match(visitorQuotes,/Sem UF identificada <strong>2<\/strong>/);assert.match(visitorQuotes,/Fora do Brasil <strong>1<\/strong>/);
});
test('map aggregates duplicate places only inside the chosen basis and transparently limits city markers',()=>{
  const records=[place('visitor',{pageViews:4}),place('visitor',{pageViews:6}),place('lead',{pageViews:500,quoteSubmits:500})];
  const aggregate=panel.brazil(data({geography:records}),map,{geoBasis:'visitor',mapGroup:'cities'});
  assert.equal(markers(aggregate).length,1);assert.match(markers(aggregate)[0].label,/: 10 visualizações$/);
  const many=Array.from({length:25},(_,index)=>place('visitor',{city:'Cidade '+String(index).padStart(2,'0'),pageViews:100-index}));
  const rendered=panel.brazil(data({geography:many}),map,{geoBasis:'visitor',mapGroup:'cities'});assert.equal(markers(rendered).length,20);
  assert.match(rendered,/Até 20 cidades/);assert.equal((rendered.match(/class="analytics-rank"/g)||[]).length,8);
});
test('nearby city circles separate deterministically and connect to their original coordinates without changing filters or records',()=>{
  const records=[place('visitor',{state:'DF',city:'Brasília',lat:-15.8,lon:-47.9,pageViews:6}),place('visitor',{state:'GO',city:'Goiânia',lat:-16.7,lon:-49.3,pageViews:6})];
  const payload=data({geography:records}),original=structuredClone(payload),ui={geoBasis:'visitor',mapGroup:'cities',mapMetric:'pageViews'};
  const rendered=panel.brazil(payload,map,ui),points=mapPoints(rendered);assert.equal(points.length,2);
  assert.ok(Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y)>=points[0].radius+points[1].radius+12,'nearby circles have a readable gap');
  assert.ok(points.some(point=>point.leader),'a moved point has a leader to its real position');
  for(const point of points){
    const record=records.find(item=>item.city===point.city);assert.equal(point.state,record.state);
    if(point.leader){
      const expected=[map.projection.offsetX+(record.lon-map.projection.minLon)*map.projection.scale,map.projection.offsetY+(map.projection.maxLat-record.lat)*map.projection.scale];
      assert.ok(Math.abs(point.leader[0]-expected[0])<=.01&&Math.abs(point.leader[1]-expected[1])<=.01,'leader starts at actual geographical anchor');
      assert.equal(point.leader[2],point.x);assert.equal(point.leader[3],point.y);
    }
  }
  assert.equal(panel.brazil(data({geography:[...records].reverse()}),map,ui),rendered,'layout does not depend on input ordering');assert.deepEqual(payload,original);
});
test('a dense group of twenty city circles stays separated and inside the viewBox including its visible halos',()=>{
  const records=Array.from({length:20},(_,index)=>place('visitor',{city:'Cidade '+String(index).padStart(2,'0'),lat:5.9-index*.001,lon:-74.4+index*.001,pageViews:20-index}));
  const points=mapPoints(panel.brazil(data({geography:records}),map,{geoBasis:'visitor',mapGroup:'cities'}));assert.equal(points.length,20);
  const [minX,minY,width,height]=map.viewBox.split(/\s+/).map(Number);
  for(let index=0;index<points.length;index++){
    const point=points[index],halo=point.radius+5;
    assert.ok(point.x-halo>=minX&&point.x+halo<=minX+width&&point.y-halo>=minY&&point.y+halo<=minY+height,'visible point stays inside viewport');
    for(let other=0;other<index;other++)assert.ok(Math.hypot(point.x-points[other].x,point.y-points[other].y)>=point.radius+points[other].radius+12,'dense city markers do not overlap');
  }
});
test('page search, sorting, legacy views aliases and invalid entries preserve the source records',()=>{
  const records=[page('/paletes-em-goiania',{pageViews:3,quoteSubmits:7,avgActiveDurationMs:null}),page('/catalogo',{pageViews:20,quoteSubmits:2,avgActiveDurationMs:8000}),
    page('/quem-somos',{pageViews:10,quoteSubmits:4,avgActiveDurationMs:0}),null,'invalid',{page:'/legacy',views:12},page('https://foreign.example/',{pageViews:999})];
  const original=structuredClone(records);
  assert.deepEqual(panel.filteredPages(records).map(item=>item.page),['/catalogo','/legacy','/quem-somos','/paletes-em-goiania']);
  assert.deepEqual(panel.filteredPages(records,'GOIANIA').map(item=>item.page),['/paletes-em-goiania']);
  assert.deepEqual(panel.filteredPages(records,'','quoteSubmits').map(item=>item.page),['/paletes-em-goiania','/quem-somos','/catalogo','/legacy']);
  assert.deepEqual(panel.filteredPages(records,'','avgActiveDurationMs').map(item=>item.page),['/catalogo','/quem-somos','/legacy','/paletes-em-goiania']);
  assert.deepEqual(panel.filteredPages(records,'','unrecognized').map(item=>item.page),panel.filteredPages(records).map(item=>item.page));assert.deepEqual(records,original);
});
test('page table pagination is bounded while CSV exports all matching rows in the selected order',()=>{
  const records=Array.from({length:45},(_,index)=>page('/page-'+String(index).padStart(2,'0'),{pageViews:100-index}));const payload=data({pages:records});
  const first=html(payload,{pageIndex:0});assert.equal((first.match(/data-action="analytics-page"/g)||[]).length,20);assert.match(first,/1–20 de 45 páginas/);
  assert.match(first,/data-action="analytics-pages-prev" disabled/);assert.doesNotMatch(first,/data-action="analytics-pages-next" disabled/);
  const middle=html(payload,{pageIndex:1});assert.equal((middle.match(/data-action="analytics-page"/g)||[]).length,20);assert.match(middle,/21–40 de 45 páginas/);
  const last=html(payload,{pageIndex:100});assert.equal((last.match(/data-action="analytics-page"/g)||[]).length,5);assert.match(last,/41–45 de 45 páginas/);assert.match(last,/data-action="analytics-pages-next" disabled/);
  const exported=csvRows(panel.csv(records,'page-0','quoteSubmits'));assert.equal(exported.length,11);assert.ok(exported.slice(1).every(row=>row[0].startsWith('/page-0')));
  assert.equal(csvRows(panel.csv(records)).length,46);assert.match(html(payload,{query:'not-found'}),/Nenhuma página corresponde à busca/);
});
test('CSV encodes UTF-8 BOM, semicolon delimiters, quotes and formula-like fields while retaining measured zero',()=>{
  const records=[page('/cidade-zero',{sessions:' =HYPERLINK("x")',avgActiveDurationMs:0,avgScrollPercent:0,quoteSubmits:'@SUM(1)',attributedQuotes:'=1',convertedSessions:'+1',entries:'\t-2',exits:'-1'}),
    page('/cidade-null',{avgActiveDurationMs:null,avgScrollPercent:null,conversionRate:null})];
  const output=panel.csv(records),parsed=csvRows(output);assert.equal(output.charCodeAt(0),0xfeff);assert.match(output,/"Página";"Visualizações"/);
  const zero=parsed.find(row=>row[0]==='/cidade-zero'),missing=parsed.find(row=>row[0]==='/cidade-null');
  for(const index of [2,5,6,7,9,10])assert.ok(zero[index].startsWith("'"),index);assert.equal(zero[2],"' =HYPERLINK(\"x\")");
  assert.equal(zero[3],'0');assert.equal(zero[4],'0');assert.equal(missing[3],'');assert.equal(missing[4],'');assert.equal(missing[8],'');
});
test('dangerous paths cannot become page navigation targets, including encoded traversal and private routes',()=>{
  for(const value of [undefined,null,{},'', 'javascript:alert(1)','https://foreign.example/','//foreign.example/','/login/cliente','/painel/administrador','/cadastro/cliente',
    '/api/analytics/events','/_system/session','/page?token=secret','/page#quote','/foo/../bar','/foo/./bar','/foo\\bar','/foo\u0000bar','/%2e%2e/api','/%2f%2fforeign.example','/%70ainel/cliente']){
    assert.equal(panel.path(value),null,String(value));
  }
  assert.equal(panel.path('/'),'/');assert.equal(panel.path('/catalogo/'),'/catalogo');assert.equal(panel.path('/paletes-em-goiania'),'/paletes-em-goiania');
});
test('stored HTML and XSS are escaped in sources, journeys, map labels, filters and contact context',()=>{
  const attack='\"><img src=x onerror=alert(1)><script>alert(2)</script>';
  const payload=data({pages:[page('/catalogo')],sources:[{source:attack,medium:attack,campaign:attack,sessions:1,quoteSubmits:1}],transitions:[{from:attack,to:attack,count:1}],
    quoteJourneys:[{ts:1,page:attack,landingPage:attack,quoteSourcePage:attack,previousPage:attack,device:attack}],geography:[place('visitor',{city:attack})],series:[{day:attack,pageViews:3,quoteSubmits:1}]});
  const rendered=panel.render(payload,{mapData:map,dateTime:()=>attack},{query:attack,geoBasis:'visitor',mapGroup:'cities'});
  const detail=panel.journey({ts:1,page:attack,landingPage:attack,source:attack,steps:[{page:attack,ts:1}]},{dateTime:()=>attack});
  for(const value of [rendered,detail]){assert.doesNotMatch(value,/<(?:script|img|iframe)\b/i);assert.doesNotMatch(value,/<a\b[^>]*href="javascript:/i);assert.match(value,/&lt;img/);assert.doesNotMatch(value,/"\s+on(?:error|load)=/i);}
  assert.doesNotMatch(rendered,/data-action="analytics-page" data-id="https?:/);
});
test('legacy and unavailable coverage stay explicit instead of manufacturing time, journeys or geographic points',()=>{
  assert.equal(panel.render(null),'');assert.equal(panel.render({schemaVersion:1}),'');
  const legacy=html(data({totals:totals({pageViews:30,avgActiveDurationMs:null,avgScrollPercent:null,measuredViews:0,quoteStarts:null,bounceRate:null}),quality:{legacyViews:30,durationSamples:0,truncated:true}}));
  assert.match(legacy,/Consulta parcial/);assert.match(legacy,/Reduza o período/);assert.match(legacy,/O tempo ativo e a rolagem aparecerão após a coleta/);
  assert.match(legacy,/Os caminhos entre páginas aparecerão com as novas visitas/);assert.match(legacy,/Ainda não há medições de rolagem/);assert.match(legacy,/Sem pontos para este filtro/);
  assert.match(panel.journey({page:'/',ts:1}),/As páginas anteriores não foram registradas/);
  assert.match(panel.brazil(data(),null,{}),/Os gráficos e as tabelas continuam disponíveis/);
});
test('daily chart keeps quote-only historical days within its scale rather than clipping conversions above the plot',()=>{
  const rendered=html(data({series:[{day:'2026-11-25',pageViews:0,quoteSubmits:4},{day:'2026-11-26',pageViews:2,quoteSubmits:1}]}));
  const bars=[...rendered.matchAll(/<rect class="analytics-quote-bar"[^>]* y="([^"]+)"[^>]* height="([^"]+)"/g)];assert.equal(bars.length,2);
  for(const [,y,height] of bars){assert.ok(Number(y)>=0&&Number(y)<=183,'bar y is inside plot');assert.ok(Number(height)>=0&&Number(height)<=148,'bar height is bounded by chart scale');}
});
test('historical lead list keeps missing facts explicit, source filters correct and contact data out of aggregate presentation',()=>{
  const input=[{id:'historical-a',leadId:'legacy-source-a',ts:1795791600000,page:'',device:null,city:'Goiânia',state:'GO',provenance:'lead_record',historical:true,trackingKnown:false,leadName:'SECRET NAME',leadEmail:'SECRET EMAIL'},
    {id:'tracked-b',leadId:'tracked-source-b',ts:1795878000000,page:'/catalogo',device:'desktop',city:'Anápolis',state:'GO',provenance:'tracked_event',historical:false,trackingKnown:true},
    {id:'undated',leadId:null,ts:null,page:null,device:null,city:'',state:'',provenance:'lead_record',historical:true,outsidePeriod:true,trackingKnown:false}];
  const payload=data({leads:input,leadSummary:{total:2,observedEventSubmits:1,historicalWithoutEvent:1,recordOnlySubmits:1,withoutDate:1,withoutLocation:1}}),original=structuredClone(payload);
  const rendered=html(payload);
  assert.match(rendered,/Leads recebidos/);assert.match(rendered,/Histórico preservado/);assert.match(rendered,/Página não registrada/);assert.match(rendered,/Data não registrada/);assert.match(rendered,/Fora da contagem do período/);assert.match(rendered,/Sem navegação medida/);assert.match(rendered,/data-action="analytics-lead-detail" data-id="legacy-source-a"/);
  assert.doesNotMatch(rendered,/SECRET NAME|SECRET EMAIL/);assert.match(rendered,/sem data na base consultada/);
  assert.deepEqual(panel.filteredLeads(input,'GOIANIA').map(x=>x.id),['historical-a']);
  assert.deepEqual(panel.filteredLeads(input,'','historical').map(x=>x.id),['historical-a','undated']);
  assert.deepEqual(panel.filteredLeads(input,'','current').map(x=>x.id),['tracked-b']);
  assert.deepEqual(panel.filteredLeads(input,'','all','oldest').map(x=>x.id),['historical-a','tracked-b','undated']);
  assert.deepEqual(payload,original,'Rendering and filtering never rewrite the source lead facts.');
});
test('lead table paginates safely and the metadata CSV exports all selected records without contact columns',()=>{
  const leads=Array.from({length:45},(_,index)=>({id:'lead-'+index,leadId:'source-'+index,ts:1795791600000+index,city:'Cidade '+index,state:'GO',page:null,device:null,provenance:'lead_record',historical:true,trackingKnown:false}));
  const payload=data({leads,leadSummary:{total:45,withoutDate:0,historicalWithoutEvent:45,recordOnlySubmits:45,withoutLocation:0}});
  const first=html(payload),last=html(payload,{leadPageIndex:100});
  assert.equal((first.match(/data-action="analytics-lead-detail"/g)||[]).length,20);assert.match(first,/1–20 de 45 registros carregados/);
  assert.equal((last.match(/data-action="analytics-lead-detail"/g)||[]).length,5);assert.match(last,/41–45 de 45 registros carregados/);
  const csv=panel.leadsCSV([...leads,{id:'=danger',ts:null,city:'@city',state:'+UF',page:'',device:'',provenance:'lead_record',historical:true,trackingKnown:false,leadPhone:'SECRET PHONE',leadMessage:'SECRET MESSAGE'}]);
  const parsed=csvRows(csv);assert.equal(parsed.length,47);assert.match(csv,/Data\/hora UTC/);assert.match(csv,/"Histórico"/);assert.doesNotMatch(csv,/SECRET PHONE|SECRET MESSAGE|Telefone|E-mail/);
  const dangerous=parsed.find(row=>row[0]==="'=danger");assert.ok(dangerous);assert.equal(dangerous[1],'');assert.equal(dangerous[2],"'@city");assert.equal(dangerous[3],"'+UF");
});
test('historical lead totals never manufacture funnel events, sessions or daily timestamps',()=>{
  const rendered=html(data({period:'all',seriesGranularity:'month',totals:totals({quoteSubmits:11,sessions:1,convertedSessions:1}),leadSummary:{total:11,observedEventSubmits:1,historicalWithoutEvent:10,recordOnlySubmits:10,withoutDate:1,withoutLocation:2},leads:[],series:[{day:'2026-02-01',pageViews:0,quoteSubmits:5},{day:'2026-11-01',pageViews:1,quoteSubmits:6}]}));
  assert.match(rendered,/Leads e cotações<\/span>[\s\S]*?overview-kpi-value">11<\/strong>/);
  assert.match(rendered,/Cotações com evento<\/strong>[\s\S]*?<b>1<\/b>/);
  assert.match(rendered,/Agrupamento mensal/);assert.match(rendered,/Visualizações e cotações por mês/);assert.match(rendered,/>02\/2026<\/text>/);
  assert.match(rendered,/registros preservados sem evento/);assert.match(rendered,/Conversão por sessão considera somente as visitas identificadas/);
});
test('lead list escapes untrusted geography, ids and chronology labels without creating unsafe page targets',()=>{
  const attack='\"><img src=x onerror=alert(1)><script>alert(2)</script>';
  const rendered=panel.render(data({leads:[{id:'x',leadId:attack,ts:1,page:'javascript:alert(1)',city:attack,state:attack,device:attack,provenance:'lead_record',historical:true,trackingKnown:false}]}),{dateTime:()=>attack,mapData:map},{});
  assert.doesNotMatch(rendered,/<(?:script|img|iframe)\b/i);assert.doesNotMatch(rendered,/"\s+on(?:error|load)=/i);assert.match(rendered,/&lt;img/);assert.match(rendered,/Página não registrada/);
});
test('date-only legacy leads retain their recorded day without inventing a São Paulo hour',()=>{
  const lead={id:'date-only',ts:Date.UTC(2026,10,27),datePrecision:'day',city:'Goiânia',state:'GO',provenance:'lead_record',historical:true};
  const rendered=panel.render(data({leads:[lead]}),{dateTime:()=> '26/11/2026 21:00',mapData:map},{});
  assert.match(rendered,/27\/11\/2026<span class="subtext">Data registrada sem horário/);
  assert.doesNotMatch(rendered,/26\/11\/2026 21:00/);
  assert.equal(panel.leadDate(lead,()=> '26/11/2026 21:00'),'27/11/2026');
  assert.equal(csvRows(panel.leadsCSV([lead]))[1][1],'2026-11-27');
  assert.equal(csvRows(panel.leadsCSV([{...lead,datePrecision:'millisecond'}]))[1][1],'2026-11-27T00:00:00.000Z');
});
