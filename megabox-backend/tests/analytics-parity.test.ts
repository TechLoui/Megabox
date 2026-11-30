import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { buildAnalyticsInsights, insightsRange } from "../src/analytics/v2";

const root=path.resolve(__dirname,"../..");
const portable=path.resolve(root,"../Megabox/.runtime/php83/php.exe");
const php=process.env.PHP_BINARY||(fs.existsSync(portable)?portable:"php");
const fixture=JSON.parse(fs.readFileSync(path.join(root,"docs/analytics/insights-fixture.json"),"utf8"));
const canonical=(value:any,key=""):any=>{
  if(Array.isArray(value)){
    const array=value.map(item=>canonical(item));
    return ["steps","series","scrollDepth"].includes(key)?array:array.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  if(value&&typeof value==="object")return Object.fromEntries(Object.keys(value).filter(field=>field!=="definitions").sort().map(field=>[field,canonical(value[field],field)]));
  return value;
};
function compare(input:any,queries:any[],truncatedCollections:string[]=[]) {
  const payload={...input,queries,now:fixture.now,truncatedCollections};
  const expected=queries.map(query=>buildAnalyticsInsights({...input,truncatedCollections},insightsRange(query,fixture.now),fixture.now));
  const actual=JSON.parse(execFileSync(php,[path.join(root,"tests/analytics-parity.php")],{input:JSON.stringify(payload),encoding:"utf8",cwd:root,maxBuffer:5*1024*1024}));
  assert.deepEqual(canonical(actual),canonical(expected));
}

test("Node and native PHP agree on metrics, nulls, journey order, geographic bases and period/device/page filters",()=>{
  const query=fixture.query;
  compare(fixture.input,[query,{...query,device:"mobile"},{...query,page:"/catalogo"},{...query,geoBasis:"visitor",state:"GO"},{...query,geoBasis:"page",state:"GO",city:"goiania"},{...query,geoBasis:"lead",state:"SP"},{...query,geoBasis:"visitor",state:"São Paulo",city:"sao paulo"},{days:1}]);
});

test("Node and native PHP both withhold incomplete/truncated session metrics and preserve unknown empty results",()=>{
  compare(fixture.input,[fixture.query], ["analytics_pageviews","analytics_events"]);
  compare({views:[],events:[],leads:[],bins:[]},[fixture.query,{...fixture.query,geoBasis:"lead",state:"DF"}]);
});

test("Node and PHP reconcile historical leads, exact event pairs and unknown records identically across all-history and scoped windows",()=>{
  const ts=fixture.now-5000;
  const input={views:[],bins:[],events:[{id:"event_pair",type:"quote_form_submit",page:"/",ts,sessionId:"paired_session"},{id:"v2_event_modern",eventId:"event_modern",trackingVersion:2,type:"quote_form_submit",page:"/",ts:ts-1000}],leads:[
    {id:"lead_pair",leadType:"quote_form_submit",page:"/",ts,sessionId:"paired_session",leadCity:"Goiânia",leadState:"GO",leadEmail:"private@example.test"},
    {id:"v2_event_modern",leadType:"quote_form_submit",trackingVersion:2,page:"/",ts:ts-1000,leadCity:"Brasília",leadState:"DF"},
    {id:"old_alias",created_at:"2026-02-27T14:30:00Z",page_url:"https://grupomegabox.com/paletes-em-goiania/?secret=private",city:"Goiânia",state:"Goiás"},
    {id:"without_date",leadType:"quote_form_submit",leadCity:"São Paulo",leadState:"SP"},
    {id:"private@example.test",leadType:"quote_form_submit",ts:ts-2000,leadCity:"Campinas",leadState:"SP"},
    {id:"no_tracking",leadType:"quote_form_submit",collectionMode:"lead_only",page:"/",ts:ts-3000,leadCity:"Rio de Janeiro",leadState:"RJ"}
    ,{id:"lead_identifiers_only",leadType:"quote_form_submit",page:"/",ts:ts-4000,sessionId:"orphan_session",anonId:"orphan_visitor",leadCity:"Goiânia",leadState:"GO"}
  ]};
  compare(input,[{period:"all",geoBasis:"lead"},{period:"all",geoBasis:"lead",state:"GO"},{period:"all",geoBasis:"page"},{days:7,geoBasis:"lead"},{days:1,device:"desktop"}]);
});

test("Node and PHP count a historical quotation without manufacturing a session, but recognize an independently observed session",()=>{
  const ts=fixture.now-5000,leads=[{id:"legacy_with_ids",leadType:"quote_form_submit",page:"/",ts,sessionId:"legacy_session",anonId:"legacy_visitor",leadCity:"Goiânia",leadState:"GO"}];
  compare({views:[],bins:[],events:[],leads},[{period:"all",geoBasis:"lead"}]);
  compare({views:[],bins:[],events:[{id:"real_page_view",type:"page_view",page:"/",ts:ts-1000,sessionId:"legacy_session",anonId:"legacy_visitor"}],leads},[{period:"all",geoBasis:"lead"},{period:"all",geoBasis:"visitor"}]);
});

test("Node and PHP expose ambiguous legacy event/lead links instead of silently merging people, and date-only precision stays explicit",()=>{
  const ts=fixture.now-5000;
  const input={views:[],bins:[],events:[{id:"event_one",type:"quote_form_submit",ts,page:"/",sessionId:"same_session"},{id:"event_two",type:"quote_form_submit",ts,page:"/",sessionId:"same_session"}],leads:[
    {id:"one",leadType:"quote_form_submit",ts,page:"/",sessionId:"same_session",leadCity:"Goiânia",leadState:"GO"},
    {id:"two",leadType:"quote_form_submit",ts,page:"/",sessionId:"same_session",leadCity:"Brasília",leadState:"DF"},
    {id:"day_only",date:"2026-02-27",page:"/"},
    {id:"timestamp_object",createdAt:{seconds:Math.floor(ts/1000),nanoseconds:123000000},page:"/"}
  ]};
  compare(input,[{period:"all",geoBasis:"lead"},{days:7,geoBasis:"lead"}]);
});
