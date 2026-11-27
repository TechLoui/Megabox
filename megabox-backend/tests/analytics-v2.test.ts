import assert from "node:assert/strict";
import test from "node:test";
import { ANALYTICS_IDLE, ANALYTICS_LIMIT, AnalyticsInputError, analyticsPage, analyticsRevision, buildAnalyticsInsights, insightsRange, loadAnalyticsInsights, normalizeAnalyticsEvent, recordAnalyticsV2 } from "../src/analytics/v2";
import { AnalyticsMemory } from "./helpers/analytics-memory";

const NOW=Date.parse("2026-11-27T15:00:00Z");
let sequence=0;
const event=(overrides:any={})=>({trackingVersion:2,eventId:"event_"+String(++sequence).padStart(8,"0"),pageViewId:"view_00000001",anonId:"anon_00000001",sessionId:"session_00000001",page:"/",device:"desktop",viewStartedAt:NOW-120000,...overrides});
const range=(query:any={})=>insightsRange({fromDay:"2026-11-27",toDay:"2026-11-27",...query},NOW);
const geo={country:"BR",state:"GO",city:"Goiânia",lat:-16.7,lon:-49.3,source:"dbip-city-lite",approximate:true};
const view=(overrides:any={})=>({id:"view_00000001",trackingVersion:2,pageViewId:"view_00000001",page:"/",device:"desktop",anonId:"anon_00000001",sessionId:"session_00000001",ts:NOW-3600000,day:"2026-11-27",landingPage:"/",viewSeen:true,durationMs:20000,durationMeasured:true,scrollPercent:75,scrollMeasured:true,lastActivityAt:NOW-3500000,...overrides});
const action=(overrides:any={})=>({id:"v2_event_00000001",eventId:"event_00000001",trackingVersion:2,type:"quote_form_submit",page:"/",device:"desktop",anonId:"anon_00000001",sessionId:"session_00000001",pageViewId:"view_00000001",ts:NOW-3500000,day:"2026-11-27",...overrides});

test("public paths are canonical and query secrets, private areas and encoded traversal are rejected or stripped",()=>{
  assert.equal(analyticsPage("/catalogo/?token=not-stored#secret"),"/catalogo");
  assert.equal(analyticsPage("/paletes-em-goiania/index.html"),"/paletes-em-goiania");
  for(const path of ["https://example.test/","//example.test/","/painel/cliente","/login","/api/shipments","/cadastro/cliente","/%2e%2e/secret","/x\\y","/%zz","/x%3fpassword"])assert.equal(analyticsPage(path),"",path);
  assert.equal(normalizeAnalyticsEvent(event({type:"page_view",utmCampaign:"São Paulo - cotação"}),NOW).utmCampaign,"São Paulo - cotação");
});

test("v2 validates identifiers, event allowlist, finite active time, coordinates and item paths before any write",async()=>{
  const db=new AnalyticsMemory();
  for(const patch of [{type:"whatever"},{type:"page_view",eventId:"bad"},{type:"page_view",trackingVersion:1},{type:"page_view",viewStartedAt:NOW+60001},{type:"page_engagement",durationMs:NaN},{type:"page_engagement",durationMs:180001},{type:"scroll_depth",scrollPercent:101},{type:"heat_click",viewportW:100,viewportH:100,docH:100,clientX:101,clientY:1,scrollY:0},{type:"catalog_details_open",itemId:".."},{type:"page_view",lead:{message:"x".repeat(20000)}}])await assert.rejects(()=>recordAnalyticsV2(db,event(patch),{},NOW),AnalyticsInputError);
  assert.equal(db.rows.size,0);
});

test("unknown payload fields, personal data, URLs and forged geography never enter the event or page-view record",async()=>{
  const db=new AnalyticsMemory();
  await recordAnalyticsV2(db,event({type:"page_view",page:"/catalogo?email=private@example.test",lead:{email:"private@example.test"},visitorGeo:geo,geoToken:"forged",utmSource:"private@example.test",referrerHost:"example.test/private?token=secret",password:"typed-password"}),{},NOW);
  const data=JSON.stringify([...db.rows.values()]);
  assert.ok(!data.includes("private@example.test")&&!data.includes("typed-password")&&!data.includes("forged")&&!data.includes("visitorGeo"));
  assert.equal([...db.rows.values()].find(row=>row.pageViewId)?.page,"/catalogo");
});

test("duplicate and concurrent retries create exactly one page view, quote, lead, item counter and revision",async()=>{
  const db=new AnalyticsMemory(),pageEvent=event({type:"page_view"});
  const first=await Promise.all(Array.from({length:4},()=>recordAnalyticsV2(db,pageEvent,{},NOW)));
  assert.equal(first.filter(result=>!result.duplicate).length,1);
  const quote=event({type:"quote_form_submit"});
  await Promise.all(Array.from({length:4},()=>recordAnalyticsV2(db,quote,{leadEmail:"contact@example.test"},NOW)));
  const item=event({type:"catalog_whatsapp_click",itemId:"item-one"});
  await Promise.all([recordAnalyticsV2(db,item,{},NOW),recordAnalyticsV2(db,item,{},NOW)]);
  assert.equal([...db.rows.keys()].filter(path=>path.startsWith("analytics_pageviews/")).length,1);
  assert.equal([...db.rows.keys()].filter(path=>path.startsWith("analytics_leads/")).length,1);
  assert.equal(db.rows.get("analytics_item_totals/item-one").whatsappClicks,1);
  assert.equal((await analyticsRevision(db)).leadRevision,1);
  assert.equal(db.rows.get("analytics_pageviews/view_00000001").quoteSubmits,1);
  assert.ok(!JSON.stringify([...db.rows.entries()].filter(([path])=>!path.startsWith("analytics_leads/"))).includes("contact@example.test"));
});

test("a new event identifier does not create a second page_view for an existing view",async()=>{
  const db=new AnalyticsMemory();
  await recordAnalyticsV2(db,event({type:"page_view"}),{},NOW);
  await recordAnalyticsV2(db,event({type:"page_view"}),{},NOW);
  assert.equal([...db.rows.values()].filter(row=>row.type==="page_view").length,1);
});

test("form starts are counted once per view and later events retain the view's established attribution",async()=>{
  const db=new AnalyticsMemory();
  await recordAnalyticsV2(db,event({type:"page_view",utmSource:"google",landingPage:"/catalogo"}),{},NOW);
  await recordAnalyticsV2(db,event({type:"quote_form_start",utmSource:"changed",landingPage:"/paletes"}),{},NOW);
  await recordAnalyticsV2(db,event({type:"quote_form_start"}),{},NOW);
  const starts=[...db.rows.values()].filter(row=>row.type==="quote_form_start");
  assert.equal(starts.length,1);assert.equal(starts[0].utmSource,"google");assert.equal(starts[0].landingPage,"/catalogo");
  assert.equal((await loadAnalyticsInsights(db,{days:1},NOW)).totals.quoteStarts,1);
});

test("out-of-order engagement uses cumulative maxima, preserves modal duration and keeps heartbeat/click storage aggregated",async()=>{
  const db=new AnalyticsMemory();
  await recordAnalyticsV2(db,event({type:"page_engagement",durationMs:30000,scrollPercent:75,reason:"hidden"}),{},NOW);
  await recordAnalyticsV2(db,event({type:"page_view"}),{},NOW);
  await recordAnalyticsV2(db,event({type:"page_engagement",durationMs:10000,scrollPercent:25}),{},NOW);
  await recordAnalyticsV2(db,event({type:"catalog_details_close",durationMs:90000,activeDurationMs:31000}),{},NOW);
  const heat=event({type:"heat_click",viewportW:1000,viewportH:500,clientX:500,clientY:500,scrollY:500,docH:2000});
  await recordAnalyticsV2(db,heat,{},NOW);await recordAnalyticsV2(db,heat,{},NOW);
  const stored=db.rows.get("analytics_pageviews/view_00000001");
  assert.equal(stored.durationMs,31000);assert.equal(stored.scrollPercent,75);assert.equal(stored.final,false);assert.equal(stored.heatClicks,1);
  assert.equal(db.rows.get("analytics_heatmap_bins/home_desktop_2026-11-27").counts["30_20"],1);
  assert.ok(![...db.rows.values()].some(row=>["heat_click","page_engagement","scroll_depth"].includes(row.type)));
  assert.equal([...db.rows.values()].find(row=>row.type==="catalog_details_close")?.durationMs,90000);
});

test("page-view identity cannot be rebound, ledger caps reject new writes and legitimate retries remain accepted",async()=>{
  const db=new AnalyticsMemory(),first=event({type:"page_view"});await recordAnalyticsV2(db,first,{},NOW);
  await assert.rejects(()=>recordAnalyticsV2(db,{...first,page:"/catalogo"},{},NOW),error=>error instanceof AnalyticsInputError&&error.status===409);
  const row=db.rows.get("analytics_pageviews/view_00000001");row.seenEvents=Array.from({length:4000},(_,i)=>"bounded_"+i);row.seenEvents[0]=first.eventId;
  await assert.rejects(()=>recordAnalyticsV2(db,event({type:"page_engagement"}),{},NOW),error=>error instanceof AnalyticsInputError&&error.status===429);
  assert.equal((await recordAnalyticsV2(db,first,{},NOW)).duplicate,true);
});

test("range validation uses complete calendar days and rejects incomplete, reversed, invalid or oversized ranges",()=>{
  assert.equal(insightsRange({days:"7"},NOW).fromDay,"2026-11-21");
  assert.equal(insightsRange({days:1},NOW).end,Date.parse("2026-11-28T00:00:00Z")-1);
  for(const query of [{fromDay:"2026-11-27"},{fromDay:"2026-02-30",toDay:"2026-03-01"},{fromDay:"2026-11-28",toDay:"2026-11-27"},{days:0},{days:1.5},{days:91},{device:"tablet"},{page:"/login"},{geoBasis:"ip"},{state:"ZZ"}])assert.throws(()=>insightsRange(query,NOW),AnalyticsInputError);
});

test("legacy history remains counted but never turns unknown permanence, scroll, exits, bounce or sources into measured zeros",()=>{
  const result=buildAnalyticsInsights({views:[],events:[{id:"legacy-one",type:"page_view",page:"/catalogo/",device:"desktop",ts:NOW-10000,day:"2026-11-27",anonId:"known-old",sessionId:"old-session",durationMs:999999},{id:"legacy-quote",type:"quote_form_submit",page:"/",ts:NOW-5000,day:"2026-11-27"}],bins:[]},range(),NOW);
  assert.equal(result.totals.pageViews,1);assert.equal(result.totals.quoteSubmits,1);
  assert.equal(result.totals.avgActiveDurationMs,null);assert.equal(result.totals.avgScrollPercent,null);assert.equal(result.totals.exits,null);assert.equal(result.totals.bounceRate,null);
  assert.equal(result.quality.legacyViews,1);assert.equal(result.quality.attributedQuotes,0);assert.equal(result.sources[0].source,"not_recorded");
  assert.equal(result.quoteJourneys[0].previousPage,null);assert.deepEqual(result.quoteJourneys[0].steps,[]);
  assert.equal(result.pages.find(page=>page.page==="/")?.attributedQuotes,0);
});

test("v2 averages use measured view maxima once, conversion deduplicates sessions and commercial actions remain distinct",()=>{
  const result=buildAnalyticsInsights({views:[view(),view({pageViewId:"view_00000002",page:"/catalogo",previousPage:"/",ts:NOW-3000000,durationMs:40000,scrollPercent:100})],events:[action(),action({id:"v2_quote_two",eventId:"quote_two",ts:NOW-2000000}),action({type:"quote_cta_click"}),action({type:"quote_form_start"}),action({type:"quote_form_whatsapp_click"})],bins:[{page:"/",day:"2026-11-27",device:"desktop",hits:3}]},range(),NOW);
  assert.equal(result.totals.pageViews,2);assert.equal(result.totals.sessions,1);assert.equal(result.totals.quoteSubmits,2);assert.equal(result.totals.convertedSessions,1);assert.equal(result.totals.conversionRate,100);
  assert.equal(result.totals.quoteCtaClicks,1);assert.equal(result.totals.quoteStarts,1);assert.equal(result.totals.whatsappClicks,1);assert.equal(result.totals.heatClicks,3);
  assert.equal(result.totals.avgActiveDurationMs,30000);assert.equal(result.totals.avgScrollPercent,87.5);assert.equal(result.scrollDepth.at(-1)?.rate,50);assert.equal(result.scrollDepth.at(-1)?.sampleViews,2);
});

test("quote on a new day is counted using event date even when its page view started yesterday",()=>{
  const before=Date.parse("2026-11-26T23:59:00Z");
  const result=buildAnalyticsInsights({views:[view({ts:before,day:"2026-11-26"})],events:[action({ts:Date.parse("2026-11-27T00:01:00Z")})],bins:[]},range(),NOW);
  assert.equal(result.totals.pageViews,0);assert.equal(result.totals.quoteSubmits,1);assert.equal(result.totals.sessions,1);assert.equal(result.totals.conversionRate,100);
});

test("known journeys attribute the quote to its source page without fabricating steps or exposing stored lead details",()=>{
  const origin="/paletes-em-goiania";
  const result=buildAnalyticsInsights({views:[view({page:origin,landingPage:origin}),view({pageViewId:"view_00000002",previousPage:origin,landingPage:origin,quoteSourcePage:origin,ts:NOW-3000000})],events:[action({pageViewId:"view_00000002",previousPage:origin,landingPage:origin,quoteSourcePage:origin,ts:NOW-2000000,leadEmail:"private@example.test"})],leads:[{id:"v2_event_00000001",leadType:"quote_form_submit",page:"/",ts:NOW-2000000,leadName:"PRIVATE PERSON",leadEmail:"private@example.test",leadCity:"Goiânia",leadState:"GO"}],bins:[]},range(),NOW);
  assert.deepEqual(result.quoteJourneys[0].steps.map(step=>step.page),[origin,"/"]);
  assert.equal(result.quoteJourneys[0].previousPage,origin);assert.equal(result.pages.find(page=>page.page===origin)?.attributedQuotes,1);
  assert.equal(result.transitions.find(entry=>entry.from===origin&&entry.to==="/")?.quoteSubmits,1);
  assert.ok(!JSON.stringify(result).includes("private@example.test")&&!JSON.stringify(result).includes("PRIVATE PERSON"));
});

test("unfinished sessions, incomplete starts, later views outside the selected day and truncated reads do not produce false bounce/exits",()=>{
  const base={views:[view()],events:[],bins:[]};
  assert.equal(buildAnalyticsInsights({...base,views:[view({lastActivityAt:NOW-10000})]},range(),NOW).totals.bounceRate,null);
  assert.equal(buildAnalyticsInsights({...base,views:[view({previousPage:"/catalogo"})]},range(),NOW).totals.exits,null);
  assert.equal(buildAnalyticsInsights({...base,truncatedCollections:["analytics_events"]},range(),NOW).totals.exits,null);
  const tomorrow=Date.parse("2026-11-28T00:01:00Z");
  assert.equal(buildAnalyticsInsights({...base,views:[view(),view({pageViewId:"view_tomorrow",ts:tomorrow,lastActivityAt:tomorrow})]},range(),tomorrow+ANALYTICS_IDLE).totals.exits,null);
  const ended=buildAnalyticsInsights({...base,views:[view({durationMs:5000})]},range(),NOW);
  assert.equal(ended.totals.bounceRate,100);assert.equal(ended.totals.exits,1);
});

test("geographic bases stay distinct and missing/foreign geography is not inferred from the page or declared lead",()=>{
  const cityPage="/paletes-em-goiania";
  const views=[view({page:cityPage,landingPage:cityPage}),view({pageViewId:"view_00000002",page:"/catalogo",visitorGeo:{...geo,state:"SP",city:"São Paulo",lat:-23.5,lon:-46.6}}),view({pageViewId:"view_00000003",visitorGeo:{country:"US",state:"",city:"New York",lat:40.7,lon:-74}})];
  const events=[action({pageViewId:"view_00000002",quoteSourcePage:cityPage})];
  const leads=[{id:"v2_event_00000001",leadType:"quote_form_submit",page:"/",ts:NOW-3500000,sessionId:"session_00000001",leadCity:"Brasília",leadState:"DF",pageViewId:"view_00000002"}];
  const result=buildAnalyticsInsights({views,events,leads,bins:[]},range(),NOW);
  assert.equal(result.geo.visitor.unlocatedViews,1);assert.equal(result.geo.visitor.foreignViews,1);assert.equal(result.geo.page.locatedViews,1);
  assert.equal(result.geography.find(row=>row.basis==="visitor")?.state,"SP");
  assert.equal(result.geography.find(row=>row.basis==="page")?.city,"Goiânia");
  assert.equal(result.geography.find(row=>row.basis==="lead")?.state,"DF");assert.equal(result.geography.find(row=>row.basis==="lead")?.pageViews,null);
  assert.equal(result.geo.lead.locatedViews,null);
  const filtered=buildAnalyticsInsights({views,events,leads,bins:[]},range({geoBasis:"visitor",state:"São Paulo",city:"sao paulo"}),NOW);
  assert.equal(filtered.totals.pageViews,1);assert.equal(filtered.totals.quoteSubmits,1);assert.equal(filtered.totals.heatClicks,null);
  assert.equal(buildAnalyticsInsights({views,events,leads,bins:[]},range({geoBasis:"lead",state:"DF"}),NOW).totals.pageViews,0);
});

test("verified geography can arrive after the view and quote without duplicating metrics; unsigned body geography stays ignored",async()=>{
  const db=new AnalyticsMemory();await recordAnalyticsV2(db,event({type:"page_view"}),{},NOW);
  await recordAnalyticsV2(db,event({type:"quote_form_submit"}),{},NOW);
  await recordAnalyticsV2(db,event({type:"page_engagement",reason:"geo",activeDurationMs:1000}),{},NOW,geo);
  const result=await loadAnalyticsInsights(db,{days:1},NOW);
  assert.equal(result.totals.pageViews,1);assert.equal(result.totals.quoteSubmits,1);assert.equal(result.geo.visitor.locatedQuotes,1);assert.equal(result.geo.visitor.locatedViews,1);
});

test("bounded reads disclose partial data and cache reuse is invalidated by a newly committed lead revision",async()=>{
  const db=new AnalyticsMemory();await recordAnalyticsV2(db,event({type:"page_view"}),{},NOW);
  await loadAnalyticsInsights(db,{days:1},NOW);const reads=db.queryReads;
  await loadAnalyticsInsights(db,{days:1},NOW+1000);assert.equal(db.queryReads,reads);
  await recordAnalyticsV2(db,event({type:"quote_form_submit"}),{},NOW+2000);
  const refreshed=await loadAnalyticsInsights(db,{days:1},NOW+3000);assert.equal(refreshed.totals.quoteSubmits,1);assert.equal(refreshed.revision.leadRevision,1);assert.equal(db.queryReads,reads+4);
  for(let i=0;i<=ANALYTICS_LIMIT;i++)db.rows.set("analytics_events/legacy_"+i,{type:"page_view",page:"/",ts:NOW,day:"2026-11-27",device:"desktop"});
  const partial=await loadAnalyticsInsights(db,{days:1},NOW+400000);
  assert.equal(partial.quality.truncated,true);assert.ok(partial.quality.truncatedCollections.includes("analytics_events"));assert.equal(partial.totals.bounceRate,null);
});
