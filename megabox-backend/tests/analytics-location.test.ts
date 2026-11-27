import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createLocationHandler, createLocationService, deriveGeoSecret, publicAddress, requestAddress, verifyLocationToken } from "../src/analytics/location";

// Fake provider only: these documentation tests never locate a real visitor,
// access Firebase, call a third-party service or read private credentials.
const SECRET = "fixture-signing-key-at-least-thirty-two-bytes";
const NOW = Date.parse("2026-11-27T12:00:00Z");
const record = (overrides: any = {}) => ({country:{iso_code:"BR"},subdivisions:[{iso_code:"GO"}],city:{names:{"pt-BR":"Goiânia",en:"Goiania"}},location:{latitude:-16.6869,longitude:-49.2648},...overrides});
const service = (options: any = {}) => createLocationService({secret:SECRET,lookup:()=>record(),now:()=>NOW,...options});
const request = (headers: any = {}, address = "127.0.0.1") => ({headers,socket:{remoteAddress:address}}) as any;

test("only public addresses reach the provider; local, documentation, mapped-local and multicast ranges remain unknown", async () => {
  let lookups=0; const geo=service({lookup:()=>{lookups++;return record();}});
  for(const ip of ["",null,"invalid","1.1.1.1, 8.8.8.8","0.0.0.0","10.0.0.1","127.0.0.1","169.254.1.1","172.16.1.1","192.168.1.1","100.64.0.1","192.0.2.3","198.18.0.1","198.51.100.1","203.0.113.1","224.1.1.1","255.255.255.255","::","::1","fc01::1","fd01::1","fe80::1","ff02::1","100::1","2001:2::1","2001:20::1","3fff::1","2001:db8::1","::ffff:127.0.0.1"]){
    assert.equal(publicAddress(ip),null,String(ip));assert.deepEqual(await geo.resolve(ip as any),{geo:null,geoToken:null,expiresAt:null});
  }
  assert.equal(lookups,0);assert.equal(publicAddress("::ffff:8.8.8.8"),"8.8.8.8");assert.equal(publicAddress("2606:4700:4700::1111"),"2606:4700:4700::1111");
});
test("Railway headers are used only with Railway runtime, edge marker and the allowed public host",()=>{
  const headers={host:"megabox-production.up.railway.app","x-railway-edge":"edge-fixture","x-real-ip":"8.8.8.8","x-forwarded-for":"9.9.9.9"};
  const options={railway:true,publicHosts:["megabox-production.up.railway.app"]};
  assert.equal(requestAddress(request(headers),options),"8.8.8.8");
  for(const altered of [{...headers,host:"attacker.example"},{...headers,"x-railway-edge":""},{...headers,"x-real-ip":"127.0.0.1"},{...headers,"x-real-ip":"8.8.8.8, 9.9.9.9"}])assert.equal(requestAddress(request(altered,"9.9.9.9"),options),null);
  assert.equal(requestAddress(request(headers),{...options,railway:false}),null);
  assert.equal(requestAddress(request(headers,"1.1.1.1"),{...options,railway:false}),"1.1.1.1");
});
test("known locations are coarse, signed, timestamped and exclude the source IP",async()=>{
  const geo=service(), result=await geo.resolve("8.8.8.8");
  assert.deepEqual(result.geo,{country:"BR",state:"GO",city:"Goiânia",lat:-16.7,lon:-49.3,source:"dbip-city-lite",approximate:true});
  assert.equal(result.expiresAt,NOW+86400000);assert.deepEqual(geo.verify(result.geoToken),result.geo);
  const claims=JSON.parse(Buffer.from(result.geoToken!.split(".")[0],"base64url").toString("utf8"));
  assert.equal(claims.iat,NOW);assert.equal(claims.exp,NOW+86400000);assert.ok(!JSON.stringify(claims).includes("8.8.8.8"));assert.ok(!JSON.stringify(result).includes(SECRET));
});
test("token tampering, wrong secrets, malformed bodies, excessive length and expired claims are rejected",async()=>{
  const geo=service(), result=await geo.resolve("8.8.8.8"), token=result.geoToken!;
  const [body,signature]=token.split("."), claim=JSON.parse(Buffer.from(body,"base64url").toString("utf8"));claim.geo.city="Outra cidade";
  const tampered=Buffer.from(JSON.stringify(claim)).toString("base64url")+"."+signature;
  for(const value of [undefined,null,{},"",token+".extra",body+".short",tampered,"x".repeat(2049)])assert.equal(geo.verify(value),null);
  assert.equal(service({secret:SECRET+"-other"}).verify(token),null);assert.equal(geo.verify(token,NOW+86400000),null);assert.equal(geo.verify(token,NOW-120000),null);
  const signed=(payload:any)=>{const encoded=Buffer.from(JSON.stringify(payload)).toString("base64url");return encoded+"."+createHmac("sha256",SECRET).update(encoded).digest("base64url");};
  for(const value of [{...claim,exp:NOW+86400001},{...claim,iat:"bad"},{...claim,v:2},{...claim,geo:{...claim.geo,source:"body-input"}},{...claim,geo:{...claim.geo,country:"ZZ"}}])assert.equal(geo.verify(signed(value)),null);
});
test("country-only records do not invent a city point, and database failures remain explicitly unavailable",async()=>{
  const country=await service({lookup:()=>record({city:undefined,subdivisions:[]})}).resolve("8.8.8.8");
  assert.deepEqual(country.geo,{country:"BR",state:"",city:"",lat:null,lon:null,source:"dbip-city-lite",approximate:true});
  const invalidState=await service({lookup:()=>record({subdivisions:[{iso_code:"INVALID"}],location:{latitude:999,longitude:NaN}})}).resolve("8.8.8.8");
  assert.equal(invalidState.geo?.state,"");assert.equal(invalidState.geo?.lat,null);assert.equal(invalidState.geo?.lon,null);
  for(const lookup of [()=>null,()=>({registered_country:{iso_code:"BR"}}),()=>{throw Error("MMDB unavailable");}])assert.deepEqual(await service({lookup}).resolve("8.8.8.8"),{geo:null,geoToken:null,expiresAt:null});
});
test("DB-IP's real subdivision name format maps Brazilian states without inventing a state from city names",async()=>{
  for(const [name,code] of [["São Paulo","SP"],["Sao Paulo","SP"],["Federal District","DF"],["Distrito Federal","DF"],["State of Goiás","GO"],["Minas Gerais","MG"]]){
    const result=await service({lookup:()=>record({subdivisions:[{names:{en:name}}]})}).resolve("8.8.8.8");assert.equal(result.geo?.state,code);
  }
  const unknown=await service({lookup:()=>record({subdivisions:[{names:{en:"Unknown"}}],city:{names:{en:"Brasília"}}})}).resolve("8.8.8.8");assert.equal(unknown.geo?.state,"");
});
test("handler returns no-store coarse data or explicit unknown and never trusts X-Forwarded-For",async()=>{
  const headers=new Map<string,string>();let result:any;
  const res={setHeader:(name:string,value:string)=>headers.set(name,value),json:(value:any)=>{result=value;}} as any;
  const handler=createLocationHandler({service:service(),railway:true,publicHosts:["megabox-production.up.railway.app"]});
  await handler(request({host:"megabox-production.up.railway.app","x-railway-edge":"edge","x-real-ip":"8.8.8.8"}),res,()=>{});
  assert.equal(result.available,true);assert.equal(result.geo.city,"Goiânia");assert.equal(headers.get("Cache-Control"),"private, no-store, max-age=0");assert.ok(!JSON.stringify(result).includes("8.8.8.8"));
  await handler(request({host:"megabox-production.up.railway.app","x-forwarded-for":"8.8.8.8"}),res,()=>{});
  assert.equal(result.available,false);assert.equal(result.geo,null);assert.equal(result.geoToken,null);
});
test("PEM key normalization matches the shared PHP derivation and runtime verification without loading the MMDB",async()=>{
  const normalized="-----BEGIN PRIVATE KEY-----\nfictional-fixture-only\n-----END PRIVATE KEY-----\n";
  const copied='"'+normalized.trim().replace(/\n/g,"\\n")+'",';
  assert.deepEqual(deriveGeoSecret(copied),createHmac("sha256",normalized).update("megabox.analytics.location.v1").digest());assert.deepEqual(deriveGeoSecret(normalized),deriveGeoSecret(copied));
  assert.equal(deriveGeoSecret(""),null);assert.throws(()=>service({secret:"short"}));
  const previous=process.env.FIREBASE_PRIVATE_KEY;process.env.FIREBASE_PRIVATE_KEY=copied;
  try{const proof=await service({secret:deriveGeoSecret(normalized)!}).resolve("8.8.8.8");assert.deepEqual(verifyLocationToken(proof.geoToken,NOW),proof.geo);}
  finally{if(previous===undefined)delete process.env.FIREBASE_PRIVATE_KEY;else process.env.FIREBASE_PRIVATE_KEY=previous;}
});
