import "express-async-errors";
import express from "express";
import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { AnalyticsMemory } from "./helpers/analytics-memory";

test("actual analytics router keeps reads admin-only, public ingestion idempotent and legacy reports compatible",async()=>{
  const db=new AnalyticsMemory();
  // Replace only the Firebase provider module before loading the real router.
  // No environment or credential module is loaded and every request is loopback.
  const providerPath=require.resolve("../src/config/firebase");
  const previous=require.cache[providerPath];
  require.cache[providerPath]={id:providerPath,filename:providerPath,loaded:true,exports:{firestore:db,firebaseAuth:{verifyIdToken:async(token:string)=>{if(!["admin","seller","client","unknown"].includes(token))throw new Error("Invalid fixture token");return {uid:"fictional-user",role:token};}}}} as any;
  let server:ReturnType<express.Express["listen"]>|undefined;
  try {
    const router=require("../src/routes/analytics").default;
    const app=express();app.use(express.json({limit:"1mb"}));app.use("/api",router);
    app.use((error:any,_req:any,res:any,_next:any)=>res.status(500).json({error:String(error.message)}));
    server=app.listen(0,"127.0.0.1");await once(server,"listening");
    const address=server.address();assert.ok(address&&typeof address!=="string");
    const origin=`http://127.0.0.1:${address.port}`;
    const request=async(method:string,path:string,role?:string,body?:any)=>{
      const response=await fetch(origin+path,{method,headers:{...(role?{Authorization:"Bearer "+role}:{}),...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(5000)});
      return {status:response.status,data:await response.json(),cache:response.headers.get("cache-control")};
    };
    for(const endpoint of ["insights","revision","report","heatmap"]) {
      assert.equal((await request("GET","/api/analytics/"+endpoint)).status,401);
      for(const role of ["seller","client","unknown"])assert.equal((await request("GET","/api/analytics/"+endpoint,role)).status,403);
    }
    const now=Date.now(),base={trackingVersion:2,eventId:"http_event_00001",pageViewId:"http_view_00001",anonId:"http_anon_00001",sessionId:"http_session_00001",page:"/",device:"desktop",viewStartedAt:now-1000,landingPage:"/",type:"page_view"};
    assert.equal((await request("POST","/api/analytics/events",undefined,base)).status,202);
    assert.equal((await request("POST","/api/analytics/events",undefined,base)).data.duplicate,true);
    const quote={...base,eventId:"http_quote_00001",type:"quote_form_submit",geoToken:"forged",visitorGeo:{country:"BR",city:"Goiânia",state:"GO"},lead:{name:"PRIVATE CONTACT",email:"contact@example.test",city:"Goiânia",state:"GO"}};
    assert.equal((await request("POST","/api/analytics/events",undefined,quote)).status,202);
    assert.equal((await request("POST","/api/analytics/events",undefined,quote)).data.duplicate,true);
    let revision=await request("GET","/api/analytics/revision","admin");
    assert.equal(revision.status,200);assert.equal(revision.data.leadRevision,1);assert.equal(revision.cache,"no-store");
    const insights=await request("GET","/api/analytics/insights?days=1","admin");
    assert.equal(insights.status,200);assert.equal(insights.data.totals.pageViews,1);assert.equal(insights.data.totals.quoteSubmits,1);assert.equal(insights.data.geo.visitor.locatedViews,0);assert.equal(insights.cache,"no-store");
    assert.ok(!JSON.stringify(insights.data).includes("contact@example.test")&&!JSON.stringify(insights.data).includes("PRIVATE CONTACT")&&!JSON.stringify(insights.data).includes("forged"));
    for(const query of ["days=91","fromDay=2026-02-30&toDay=2026-03-01","geoBasis=invalid","state=ZZ","page=%2Fpainel%2Fcliente"])assert.equal((await request("GET","/api/analytics/insights?"+query,"admin")).status,400);
    assert.equal((await request("POST","/api/analytics/events",undefined,{...base,eventId:"invalid_http_0001",page:"/painel/cliente"})).status,400);
    const location=await request("GET","/api/analytics/location");assert.ok([200,503].includes(location.status));assert.ok(!JSON.stringify(location.data).includes("127.0.0.1"));
    assert.equal((await request("POST","/api/analytics/events",undefined,{type:"quote_form_submit",page:"/",lead:{email:"legacy@example.test"}})).status,202);
    revision=await request("GET","/api/analytics/revision","admin");assert.equal(revision.data.leadRevision,2);
    const report=await request("GET","/api/analytics/report?days=1","admin");assert.equal(report.status,200);assert.equal(report.data.totals.quoteFormSubmits,2);
    const heatmap=await request("GET","/api/analytics/heatmap?page=%2F&days=1","admin");assert.equal(heatmap.status,200);assert.equal(heatmap.data.gridW,60);
    const historical={leadType:"quote_form_submit",ts:Date.parse("2026-02-27T22:00:00Z"),page:"/",leadName:"PRIVATE HISTORY",leadEmail:"history@example.test",cidade:"Goiânia",estado:"GO",itemId:"fixture-product",sessionId:"legacy_fixture_01",hiddenSecret:"must-not-leak"};
    db.rows.set("analytics_leads/history_fixture_001",structuredClone(historical));
    for(const role of [undefined,"seller","client"])assert.equal((await request("GET","/api/analytics/lead-records/history_fixture_001",role)).status,role?403:401);
    const detail=await request("GET","/api/analytics/lead-records/history_fixture_001","admin");assert.equal(detail.status,200);assert.equal(detail.data.lead.leadEmail,"history@example.test");assert.equal(detail.data.lead.historical,true);assert.equal(detail.data.lead.sessionId,undefined);assert.equal(detail.data.lead.hiddenSecret,undefined);assert.equal(detail.cache,"no-store, private");
    assert.equal(detail.data.lead.leadCity,"Goiânia");assert.equal(detail.data.lead.leadState,"GO");assert.equal(detail.data.lead.itemId,"fixture-product");
    assert.equal((await request("GET","/api/analytics/lead-records/missing_fixture_001","admin")).status,404);assert.equal((await request("GET","/api/analytics/lead-records/bad%2Fpath","admin")).status,400);
    const alltime=await request("GET","/api/analytics/insights?period=all&geoBasis=lead","admin");assert.equal(alltime.status,200);assert.equal(alltime.data.leadSummary.total,3);assert.equal(alltime.data.leads.find((r:any)=>r.leadId==="history_fixture_001").historical,true);assert.ok(!JSON.stringify(alltime.data).includes("history@example.test"));assert.deepEqual(db.rows.get("analytics_leads/history_fixture_001"),historical);
    const privateRequest={privacyMode:"lead_only",type:"quote_form_submit",eventId:"private_http_00001",page:"/",lead:{name:"EXAMPLE REQUEST",email:"request@example.test",city:"Goiânia",state:"GO"}};
    const beforeEvents=[...db.rows.keys()].filter(x=>x.startsWith("analytics_events/")).length;
    assert.equal((await request("POST","/api/analytics/events",undefined,privateRequest)).data.collectionMode,"lead_only");assert.equal((await request("POST","/api/analytics/events",undefined,privateRequest)).data.duplicate,true);
    assert.equal([...db.rows.keys()].filter(x=>x.startsWith("analytics_events/")).length,beforeEvents);assert.equal((await request("GET","/api/analytics/revision","admin")).data.leadRevision,3);
    assert.equal((await request("POST","/api/analytics/events",undefined,{...privateRequest,sessionId:"forged"})).status,400);
    const privateDetail=await request("GET","/api/analytics/lead-records/form_private_http_00001","admin");assert.equal(privateDetail.data.lead.historical,false);assert.equal(privateDetail.data.lead.attributionKnown,false);
  } finally {
    if(server)await new Promise<void>((resolve,reject)=>server!.close(error=>error?reject(error):resolve()));
    if(previous)require.cache[providerPath]=previous;else delete require.cache[providerPath];
  }
});
