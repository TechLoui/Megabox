import test from "node:test";
import assert from "node:assert/strict";
import { analyticsTimestamp } from "../src/analytics/lead-normalizer";
import { buildAnalyticsInsights, insightsRange, loadAnalyticsInsights, normalizeLeadRecord } from "../src/analytics/v2";
import { AnalyticsMemory } from "./helpers/analytics-memory";

const NOW=Date.parse("2026-11-30T12:00:00Z"),FEB=Date.parse("2026-02-27T14:30:00Z"),NOV=Date.parse("2026-11-27T14:30:00Z");
const lead=(patch:any={})=>({id:"real_lead_one",leadType:"quote_form_submit",page:"/",ts:NOV,leadCity:"Goiânia",leadState:"GO",...patch});
const quote=(patch:any={})=>({id:"old_event",type:"quote_form_submit",page:"/",ts:NOV,...patch});
const range=(query:any={})=>insightsRange({period:"all",geoBasis:"lead",...query},NOW);
const report=(leads:any[],events:any[]=[],query:any={})=>buildAnalyticsInsights({views:[],events,bins:[],leads},range(query),NOW);

test("standalone historical leads populate the full-history totals, monthly timeline and declared-location map without manufactured visits",()=>{
  const before=[lead({id:"feb_lead",ts:FEB}),lead({id:"nov_lead",ts:NOV,leadName:"PRIVATE NAME",leadEmail:"private@example.test",leadPhone:"private phone"})];
  const snapshot=JSON.stringify(before),result=report(before);
  assert.equal(result.totals.quoteSubmits,2);assert.equal(result.totals.pageViews,0);assert.equal(result.totals.sessions,0);assert.equal(result.totals.visitors,0);assert.equal(result.totals.conversionRate,null);
  assert.equal(result.totals.avgActiveDurationMs,null);assert.equal(result.totals.avgScrollPercent,null);
  assert.equal(result.period,"all");assert.equal(result.fromDay,"2026-02-27");assert.equal(result.seriesGranularity,"month");
  assert.equal(result.series.reduce((sum,item)=>sum+item.quoteSubmits,0),2);
  assert.equal(result.series.find(item=>item.day==="2026-02-01")?.quoteSubmits,1);
  assert.equal(result.geography.find(item=>item.basis==="lead")?.quoteSubmits,2);assert.equal(result.geo.visitor.unlocatedQuotes,2);
  assert.deepEqual(result.leads.map(item=>item.leadId),["nov_lead","feb_lead"]);
  assert.ok(result.quoteJourneys.every(item=>item.steps.length===0&&item.previousPage===null));
  assert.equal(result.leadSummary.historicalWithoutEvent,2);assert.equal(result.leadSummary.observedEventSubmits,0);
  assert.ok(!JSON.stringify(result).includes("PRIVATE NAME")&&!JSON.stringify(result).includes("private@example.test")&&!JSON.stringify(result).includes("private phone"));
  assert.equal(JSON.stringify(before),snapshot);
});

test("exact event identities and unique legacy tuples reconcile one lead/event pair without comparing personal contacts",()=>{
  const legacy=lead({sessionId:"same_session",anonId:"same_anon"}),legacyEvent=quote({sessionId:"same_session",anonId:"same_anon"});
  const old=report([legacy],[legacyEvent]);assert.equal(old.totals.quoteSubmits,1);assert.equal(old.leadSummary.matchedEvents,1);assert.equal(old.leadSummary.recordOnlySubmits,0);assert.equal(old.leads[0].leadId,legacy.id);
  const modern=report([lead({id:"v2_event_12345678",trackingVersion:2})],[quote({id:"v2_event_12345678",eventId:"event_12345678",trackingVersion:2})]);
  assert.equal(modern.totals.quoteSubmits,1);assert.equal(modern.leadSummary.matchedEvents,1);assert.equal(modern.leads[0].leadId,"v2_event_12345678");
  const linkage=report([lead({id:"legacy_linked",eventId:"actual_event_id"})],[quote({id:"actual_event_id",eventId:"actual_event_id"})]);
  assert.equal(linkage.totals.quoteSubmits,1);assert.equal(linkage.leads[0].leadId,"legacy_linked");
});

test("ambiguous timestamps never silently merge separate leads or infer an event linkage",()=>{
  const result=report([lead({id:"one",sessionId:"same_session"}),lead({id:"two",sessionId:"same_session"})],[quote({id:"event_one",sessionId:"same_session"}),quote({id:"event_two",sessionId:"same_session"})]);
  assert.equal(result.leads.length,4);assert.equal(result.leadSummary.matchedEvents,0);assert.ok(result.leadSummary.ambiguousMatches>0);
  assert.equal(result.leads.filter(row=>row.leadId!==null).length,2);
});

test("missing page, device, date and location remain unknown instead of becoming a fake Home view, current-day quote or geography",()=>{
  const input=[lead({id:"undated",ts:undefined,page:undefined,leadState:undefined,leadCity:undefined}),lead({id:"dated_no_page",page:"",device:undefined})];
  const all=report(input);assert.equal(all.totals.quoteSubmits,2);assert.equal(all.leadSummary.withoutDate,1);assert.equal(all.leadSummary.withoutPage,2);assert.equal(all.leadSummary.withoutDevice,2);
  assert.deepEqual(all.pages,[]);assert.deepEqual(all.quoteJourneys,[]);assert.equal(all.series.reduce((sum,item)=>sum+item.quoteSubmits,0),1);assert.equal(all.leads.find(item=>item.leadId==="undated")?.ts,null);
  const selected=buildAnalyticsInsights({views:[],events:[],bins:[],leads:input},insightsRange({days:7,geoBasis:"lead"},NOW),NOW);
  assert.equal(selected.totals.quoteSubmits,1);assert.equal(selected.leadSummary.withoutDate,1);assert.equal(selected.leads.find(item=>item.leadId==="undated")?.outsidePeriod,true);
});

test("privacy-respecting lead-only collection is a real new lead, without a fabricated measured funnel or legacy label",()=>{
  const result=report([lead({id:"form_explicit_request",collectionMode:"lead_only"})]);
  assert.equal(result.totals.quoteSubmits,1);assert.equal(result.leadSummary.historicalWithoutEvent,0);assert.equal(result.leadSummary.recordOnlySubmits,1);assert.equal(result.leadSummary.observedEventSubmits,0);
  assert.equal(result.leads[0].historical,false);assert.equal(result.leads[0].trackingKnown,false);assert.equal(result.totals.sessions,0);assert.equal(result.totals.conversionRate,null);
});

test("identifiers stored only on a historical lead do not manufacture visitors, sessions, geography sessions or conversion",()=>{
  const record=lead({sessionId:"legacy_session",anonId:"legacy_visitor"}),result=report([record]);
  assert.equal(result.totals.quoteSubmits,1);assert.equal(result.leadSummary.observedEventSubmits,0);
  assert.equal(result.totals.visitors,0);assert.equal(result.totals.sessions,0);assert.equal(result.totals.convertedSessions,0);assert.equal(result.totals.conversionRate,null);
  assert.equal(result.pages[0].sessions,0);assert.equal(result.pages[0].conversionRate,null);assert.equal(result.geography.find(row=>row.basis==="lead")?.sessions,0);assert.equal(result.sources[0].sessions,0);
  const measured=buildAnalyticsInsights({views:[],events:[{id:"visit",type:"page_view",ts:NOV-1000,page:"/",sessionId:"legacy_session",anonId:"legacy_visitor"}],leads:[record],bins:[]},range(),NOW);
  assert.equal(measured.totals.visitors,1);assert.equal(measured.totals.sessions,1);assert.equal(measured.totals.convertedSessions,1);assert.equal(measured.totals.conversionRate,100);assert.equal(measured.totals.pageViews,1);
});

test("legacy timestamp representations and safe page aliases are normalized read-only with date precision and provenance",()=>{
  for(const value of [NOV,String(NOV),NOV/1000,String(NOV/1000),"2026-11-27T14:30:00Z",{seconds:NOV/1000,nanoseconds:0},{_seconds:NOV/1000,_nanoseconds:0},new Date(NOV),{toMillis:()=>NOV}])assert.equal(analyticsTimestamp(value,NOW).ts,NOV);
  assert.deepEqual(analyticsTimestamp("2026-11-27",NOW),{ts:Date.parse("2026-11-27T00:00:00Z"),precision:"day"});
  for(const invalid of ["2026-02-30","2026-11-27 14:30:00",Infinity,-10,"bad date",{seconds:1,nanoseconds:-1},NOW+172800000])assert.equal(analyticsTimestamp(invalid,NOW).ts,null);
  const normalized=normalizeLeadRecord({id:"legacy",created_at:"2026-11-27T14:30:00Z",page_url:"https://grupomegabox.com/paletes-em-goiania/?email=private@example.test",cidade:"Goiânia",estado:"Goiás",leadEmail:"private@example.test"},NOW)!;
  assert.equal(normalized.ts,NOV);assert.equal(normalized.timestampField,"created_at");assert.equal(normalized.page,"/paletes-em-goiania");assert.equal(normalized.device,"unknown");assert.equal(normalized.leadCity,"Goiânia");assert.ok(!JSON.stringify(normalized).includes("private@example.test"));
  assert.equal(normalizeLeadRecord({leadType:"site_whatsapp_click",ts:NOV,page:"/"},NOW),null);
});

test("bounded history loading includes aliases and undated records that a numeric ts query used to omit, and reuses a revisioned cache",async()=>{
  const db=new AnalyticsMemory({"analytics_leads/old_alias":{createdAt:"2026-02-27T14:30:00Z",page:"/",city:"Goiânia",state:"GO"},"analytics_leads/no_date":{leadType:"quote_form_submit",page:"/",leadCity:"Brasília",leadState:"DF"}});
  const before=JSON.stringify([...db.rows]);
  const first=await loadAnalyticsInsights(db,{period:"all",geoBasis:"lead"},NOW);assert.equal(first.totals.quoteSubmits,2);assert.equal(first.leadSummary.withoutDate,1);assert.equal(first.fromDay,"2026-02-27");
  const reads=db.queryReads;await loadAnalyticsInsights(db,{period:"all",geoBasis:"lead",state:"GO"},NOW+1000);assert.equal(db.queryReads-reads,3,"Filtering reuses the full-history lead projection instead of rereading contacts or all leads.");
  assert.equal(JSON.stringify([...db.rows]),before);
});

test("full history is explicit and rejects contradictory date filters; ordinary day windows keep their existing limit",()=>{
  assert.equal(insightsRange({period:"all"},NOW).start,0);
  assert.throws(()=>insightsRange({period:"all",fromDay:"2026-11-01",toDay:"2026-11-30"},NOW));
  assert.throws(()=>insightsRange({period:"bad"},NOW));assert.throws(()=>insightsRange({days:91},NOW));
  const empty=report([]);assert.equal(empty.fromDay,"2026-11-30");assert.equal(empty.days,1);assert.equal(empty.leadSummary.earliestAt,null);
});
