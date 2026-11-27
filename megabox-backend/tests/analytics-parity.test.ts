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
