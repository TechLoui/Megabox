import test from "node:test";
import assert from "node:assert/strict";
import {AnalyticsMemory} from "./helpers/analytics-memory";
import {recordLeadOnly} from "../src/analytics/lead-only";
import {AnalyticsInputError,buildAnalyticsInsights,insightsRange} from "../src/analytics/v2";

test("explicit requests without behavioural consent store one contact, no analytics event or visitor identity",async()=>{
 const now=Date.parse("2026-11-30T12:00:00Z"),db=new AnalyticsMemory();
 const body={privacyMode:"lead_only",type:"quote_form_submit",eventId:"request_fixture_0001",page:"/",lead:{name:"Example",email:"example@example.test",city:"Goiânia",state:"GO"}};
 const data={leadName:"Example",leadEmail:"example@example.test",leadCity:"Goiânia",leadState:"GO"};
 assert.equal((await recordLeadOnly(db,body,data,now)).duplicate,false);
 assert.equal((await recordLeadOnly(db,body,data,now+1000)).duplicate,true);
 const row=db.rows.get("analytics_leads/form_request_fixture_0001");assert.equal(row.ts,now);assert.equal(row.leadEmail,data.leadEmail);assert.equal(row.collectionMode,"lead_only");
 assert.equal(db.rows.get("analytics_meta/site").leadRevision,1);assert.equal([...db.rows.keys()].filter(x=>x.startsWith("analytics_events/")||x.startsWith("analytics_pageviews/")).length,0);
 for(const key of ["anonId","sessionId","pageViewId","visitorGeo","geoToken","trackingVersion","device"])assert.equal(row[key],undefined);
 await assert.rejects(()=>recordLeadOnly(db,body,{...data,leadName:"Changed"},now),error=>error instanceof AnalyticsInputError&&error.status===409);
 const value=buildAnalyticsInsights({views:[],events:[],leads:[{id:"form_request_fixture_0001",...row}],bins:[]},insightsRange({period:"all",geoBasis:"lead"},now),now);
 assert.equal(value.totals.quoteSubmits,1);assert.equal(value.totals.sessions,0);assert.equal(value.totals.conversionRate,null);assert.equal(value.leadSummary.historicalWithoutEvent,0);assert.equal(value.leadSummary.recordOnlySubmits,1);assert.ok(!JSON.stringify(value).includes(data.leadEmail));
});
test("request-only envelope rejects injected tracking fields, private pages, missing contacts and wrong event types",async()=>{
 const db=new AnalyticsMemory(),body={privacyMode:"lead_only",type:"quote_form_submit",eventId:"request_fixture_0001",page:"/",lead:{name:"Example"}},data={leadName:"Example"};
 for(const input of [{...body,privacyMode:"unknown"},{...body,sessionId:"forged"},{...body,visitorGeo:{city:"Forged"}},{...body,type:"page_view"},{...body,page:"/painel/cliente"},{...body,eventId:"../../escape"},{...body,lead:[]},{...body,lead:null}])await assert.rejects(()=>recordLeadOnly(db,input,data),error=>error instanceof AnalyticsInputError&&error.status===400);
 await assert.rejects(()=>recordLeadOnly(db,body,{}),error=>error instanceof AnalyticsInputError&&error.status===400);assert.equal(db.rows.size,0);
});
