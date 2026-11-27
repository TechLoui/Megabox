import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";
import * as contracts from "../src/integrations/bubble/contracts";
import * as security from "../src/integrations/bubble/security";
import { BubbleError, BubblePrincipal, capability, digest, owns } from "../src/integrations/bubble/contracts";
import { authenticate, BubbleSettings, providerConfigured, readSettings, requireWrite } from "../src/integrations/bubble/security";

const NOW = Date.parse("2026-11-27T12:00:00Z");
const testToken = "mbx_bubble_test_" + "A".repeat(43);
const productionToken = "mbx_bubble_production_" + "B".repeat(43);
const privatePem = "-----BEGIN PRIVATE KEY-----\nEXEMPLO_NOT_A_REAL_KEY\n-----END PRIVATE KEY-----";
const key = (environment: "test" | "production" = "test") => ({ key_id: "fixture-" + environment, integration_id: "fixture-integration", environment, token_sha256: digest(environment === "test" ? testToken : productionToken), enabled: true, expires_at: "2099-01-01T00:00:00Z", capabilities: ["clients:create", "clients:read", "branches:create", "users:create"], account_ids: ["account-example"], seller_id: null });
const environment = (overrides: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv => ({
  BUBBLE_INTEGRATION_ENABLED: "1", BUBBLE_TEST_WRITE_ENABLED: "1", BUBBLE_PRODUCTION_WRITE_ENABLED: "1", MEGABOX_READ_ONLY: "0",
  BUBBLE_INTEGRATION_KEYS_JSON: JSON.stringify([key(), key("production")]), BUBBLE_PORTAL_BASE_URL: "https://portal.example.test", BUBBLE_TEST_PORTAL_BASE_URL: "https://test-portal.example.test", BUBBLE_RESPONSE_KEY_BASE64: Buffer.alloc(32, 0x42).toString("base64"),
  FIREBASE_PROJECT_ID: "production-example", FIREBASE_CLIENT_EMAIL: "fixture-production@production-example.iam.gserviceaccount.com", FIREBASE_PRIVATE_KEY: privatePem, FIREBASE_STORAGE_BUCKET: "production-example.appspot.com",
  BUBBLE_TEST_FIREBASE_PROJECT_ID: "test-example", BUBBLE_TEST_FIREBASE_CLIENT_EMAIL: "fixture-test@test-example.iam.gserviceaccount.com", BUBBLE_TEST_FIREBASE_PRIVATE_KEY: privatePem, BUBBLE_TEST_FIREBASE_STORAGE_BUCKET: "test-example.appspot.com", ...overrides,
});
const principal = (settings = readSettings(environment()), mode: "test" | "production" = "test") => authenticate(settings, "Bearer " + (mode === "test" ? testToken : productionToken), NOW);
const safeError = (run: () => unknown, status: number, code?: string) => assert.throws(run, (error: any) => {
  assert.ok(error instanceof BubbleError); assert.equal(error.status, status); if (code) assert.equal(error.code, code);
  const exposed = JSON.stringify({ ...error, message: error.message });
  for (const sensitive of [testToken, productionToken, privatePem, "EXEMPLO_SECRET", "fixture-production@", "fixture-test@", Buffer.alloc(32, 0x42).toString("base64")]) assert.ok(!exposed.includes(sensitive));
  return true;
});

/** Compile the exact runtime source with only fake SDK modules. No real SDK is loaded/called. */
function isolatedRuntime(options: { env?: Record<string,string>; apps?: any[]; productionMismatch?: "project" | "bucket" | "auth" } = {}) {
  const events: Array<{ operation: string; app?: string; options?: any }> = [], apps = options.apps ?? [];
  const shared = { firestore: { projectId: options.productionMismatch === "project" ? "wrong-project-example" : "production-example" }, firebaseAuth: { fixture: "production-auth",app:{options:{projectId:options.productionMismatch==="auth"?"wrong-project-example":"production-example"}} }, storage: { name: options.productionMismatch === "bucket" ? "wrong-bucket-example" : "production-example.appspot.com" } };
  const firestore = new Map<any, any>();
  const appModule = {
    getApps: () => { events.push({operation:"getApps"}); return apps; },
    cert: (data: any) => { events.push({operation:"cert"}); return { fixtureCredential: true, projectId:data.projectId }; },
    initializeApp: (settings:any,name:string) => { events.push({operation:"initializeApp",app:name,options:{projectId:settings.projectId,storageBucket:settings.storageBucket}});const app={name,options:settings};apps.push(app);return app; },
  };
  const sdk = {
    "firebase-admin/app": appModule,
    "firebase-admin/auth": { getAuth: (app:any) => {events.push({operation:"getAuth",app:app.name});return {fixture:"test-auth",app};} },
    "firebase-admin/firestore": {
      initializeFirestore: (app:any,settings:any) => {events.push({operation:"initializeFirestore",app:app.name,options:settings});const db={projectId:app.options.projectId,fixture:true};firestore.set(app,db);return db;},
      getFirestore: (app:any) => {events.push({operation:"getFirestore",app:app.name});return firestore.get(app)??{projectId:app.options.projectId,fixture:true};},
    },
    "firebase-admin/storage": {getStorage:(app:any)=>({bucket:()=>{events.push({operation:"bucket",app:app.name});return {name:app.options.storageBucket,fixture:true};}})},
  };
  const compiled=ts.transpileModule(readFileSync(path.resolve(__dirname,"../src/integrations/bubble/runtime.ts"),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  const module={exports:{} as any};
  const sandbox={module,exports:module.exports,process:{env:options.env??{}},Buffer,URL,Date,require:(name:string)=>{
    if(name in sdk)return sdk[name as keyof typeof sdk];if(name==="./contracts")return contracts;if(name==="./security")return security;
    if(name==="../../config/firebase"){events.push({operation:"productionModule"});return shared;}
    if(name==="node:crypto")return require("node:crypto");
    throw new Error("Runtime attempted an unexpected dependency");
  }};
  vm.runInNewContext(compiled,sandbox,{timeout:1000,filename:"runtime-fixture.js"});
  return {context:module.exports.runtimeContext as (p:BubblePrincipal,s:BubbleSettings)=>contracts.BubbleContext,events,shared,apps};
}

test("settings default to disabled with no production credentials or fallback",()=>{
  const settings=readSettings({});assert.equal(settings.enabled,false);assert.equal(settings.keys.length,0);assert.equal(settings.responseKey.length,0);assert.equal(settings.writes.test,false);assert.equal(settings.writes.production,false);assert.equal(providerConfigured(settings,"test"),false);assert.equal(providerConfigured(settings,"production"),false);safeError(()=>authenticate(settings,"Bearer "+testToken,NOW),503,"integration_disabled");
});

test("successful authentication exposes only principal fields and independent arrays",()=>{
  const settings=readSettings(environment());const actor=principal(settings);const exposed=JSON.stringify(actor);
  assert.deepEqual(Object.keys(actor).sort(),["accountIds","capabilities","environment","integrationId","keyId","sellerId"].sort());
  for(const sensitive of [testToken,productionToken,privatePem,settings.keys[0].hash,"PRIVATE_KEY","responseKey","clientEmail"])assert.ok(!exposed.includes(sensitive));
  actor.capabilities.push("invented:power");actor.accountIds.push("forged-account");assert.ok(!settings.keys[0].capabilities.includes("invented:power"));assert.ok(!settings.keys[0].accountIds.includes("forged-account"));
});

test("old Bubble tokens, Firebase JWTs, cookies and malformed Authorization never authenticate",()=>{
  const settings=readSettings(environment());
  for(const header of [undefined,null,{},["Bearer "+testToken],"",testToken,"Basic EXEMPLO","bearer "+testToken," Bearer "+testToken,"Bearer "+testToken+" ","Bearer mbx_bubble_"+"A".repeat(43),"Bearer eyJhbGciOiJSUzI1NiJ9.eyJyb2xlIjoiYWRtaW4ifQ.FIXTURE","megabox_admin=EXEMPLO","Bearer mbx_bubble_test_short"]){safeError(()=>authenticate(settings,header,NOW),401,"invalid_api_key");}
});

test("environment prefix and token hash must both match",()=>{
  const settings=readSettings(environment());assert.equal(principal(settings).environment,"test");assert.equal(principal(settings,"production").environment,"production");
  safeError(()=>authenticate(settings,"Bearer "+testToken.replace("_test_","_production_"),NOW),401,"invalid_api_key");safeError(()=>authenticate(settings,"Bearer "+productionToken.replace("_production_","_test_"),NOW),401,"invalid_api_key");
  const entry={...key(),environment:"production"};const mismatch=readSettings(environment({BUBBLE_INTEGRATION_KEYS_JSON:JSON.stringify([entry])}));safeError(()=>authenticate(mismatch,"Bearer "+testToken,NOW),401,"invalid_api_key");
});

test("revocation and exact expiry boundaries deny the next request",()=>{
  const settings=readSettings(environment());const expires=Date.parse(settings.keys[0].expiresAt);assert.equal(authenticate(settings,"Bearer "+testToken,expires-1).environment,"test");safeError(()=>authenticate(settings,"Bearer "+testToken,expires),403,"api_key_expired");
  settings.keys[0].enabled=false;safeError(()=>authenticate(settings,"Bearer "+testToken,NOW),401,"invalid_api_key");settings.keys=[];safeError(()=>authenticate(settings,"Bearer "+testToken,NOW),401,"invalid_api_key");settings.enabled=false;safeError(()=>authenticate(settings,"Bearer "+testToken,NOW),503,"integration_disabled");
});

test("malformed or duplicate private key configuration fails without reflecting values",()=>{
  for(const entries of [null,{},[key(),{...key(),key_id:"other-key"}],[key(),{...key("production"),key_id:key().key_id}],[{...key(),enabled:"false"}],[{...key(),token_sha256:"EXEMPLO_SECRET"}],[{...key(),capabilities:["admin:all"]}],[{...key(),capabilities:[]}],[{...key(),capabilities:["clients:read","clients:read"]}],[{...key(),account_ids:["../other"]}],[{...key(),seller_id:"unsafe/id"}],[{...key(),expires_at:"2099-02-30T00:00:00Z"}],[{...key(),expires_at:"2099-01-01"}],Array.from({length:21},(_,i)=>({...key(),key_id:"id"+i,token_sha256:digest("fixture"+i)}))])safeError(()=>readSettings(environment({BUBBLE_INTEGRATION_KEYS_JSON:JSON.stringify(entries)})),503,"integration_not_configured");
  safeError(()=>readSettings(environment({BUBBLE_INTEGRATION_KEYS_JSON:"{ EXEMPLO_SECRET"})),503,"integration_not_configured");
});

test("write capabilities are exact, never implied by client read or unknown names",()=>{
  const settings=readSettings(environment({BUBBLE_INTEGRATION_KEYS_JSON:JSON.stringify([{...key(),capabilities:["clients:read"]}])}));const actor=principal(settings);capability({principal:actor} as any,"clients:read");
  for(const cap of ["clients:create","branches:create","users:create","admin:all","clients:*"])safeError(()=>capability({principal:actor} as any,cap),403,"forbidden");
});

test("owned markers cannot cross environments even with an account allowlist",()=>{
  const actor=principal();const ctx={principal:actor} as any;
  assert.equal(owns(ctx,{integrationSource:{system:"bubble",environment:"production",integrationId:actor.integrationId}},"account-example"),false);assert.equal(owns(ctx,{integrationSource:{system:"bubble",environment:"test",integrationId:actor.integrationId}},"new-account"),true);assert.equal(owns(ctx,{integrationSource:{system:"bubble",environment:"test",integrationId:"other"}},"not-allowlisted"),false);assert.equal(owns(ctx,{name:"legacy"},"account-example"),true);
});

test("provider selection has no fallback to production when a test field is absent",()=>{
  for(const field of ["PROJECT_ID","CLIENT_EMAIL","PRIVATE_KEY","STORAGE_BUCKET"]){const settings=readSettings(environment({["BUBBLE_TEST_FIREBASE_"+field]:""}));assert.equal(providerConfigured(settings,"production"),true);assert.equal(providerConfigured(settings,"test"),false);safeError(()=>requireWrite(settings,principal(settings)),503,"integration_not_configured");const runtime=isolatedRuntime();safeError(()=>runtime.context(principal(settings),settings),503,"integration_not_configured");assert.equal(runtime.events.length,0);}
});

test("test project AND bucket must both differ from configured production",()=>{
  for(const overrides of [{BUBBLE_TEST_FIREBASE_PROJECT_ID:"production-example"},{BUBBLE_TEST_FIREBASE_STORAGE_BUCKET:"production-example.appspot.com"},{BUBBLE_TEST_FIREBASE_PROJECT_ID:"production-example",BUBBLE_TEST_FIREBASE_STORAGE_BUCKET:"production-example.appspot.com"},{FIREBASE_PROJECT_ID:""},{FIREBASE_STORAGE_BUCKET:""}]){const settings=readSettings(environment(overrides));assert.equal(providerConfigured(settings,"test"),false);safeError(()=>requireWrite(settings,principal(settings)),503,"integration_not_configured");}
  const valid=readSettings(environment());assert.equal(providerConfigured(valid,"test"),true);assert.equal(providerConfigured(valid,"production"),true);
});

test("production configuration never borrows test credentials",()=>{
  for(const field of ["PROJECT_ID","CLIENT_EMAIL","PRIVATE_KEY","STORAGE_BUCKET"]){const settings=readSettings(environment({["FIREBASE_"+field]:""}));assert.equal(providerConfigured(settings,"production"),false);safeError(()=>requireWrite(settings,principal(settings,"production")),503,"integration_not_configured");}
});

test("response encryption key must be canonical base64 of exactly32 bytes before writes",()=>{
  for(const value of [Buffer.alloc(31).toString("base64"),Buffer.alloc(33).toString("base64"),"EXEMPLO_SECRET",Buffer.alloc(32).toString("base64")+"\n"])safeError(()=>readSettings(environment({BUBBLE_RESPONSE_KEY_BASE64:value})),503,"integration_not_configured");const missing=readSettings(environment({BUBBLE_RESPONSE_KEY_BASE64:""}));safeError(()=>requireWrite(missing,principal(missing)),503,"integration_not_configured");
});

test("private flags require explicit write enablement and readonly wins for both environments",()=>{
  for(const name of ["BUBBLE_INTEGRATION_ENABLED","BUBBLE_TEST_WRITE_ENABLED","BUBBLE_PRODUCTION_WRITE_ENABLED"])for(const value of ["true","yes","false","2"," 1"])safeError(()=>readSettings(environment({[name]:value})),503,"integration_not_configured");
  for(const mode of ["test","production"] as const){const off=readSettings(environment({[mode==="test"?"BUBBLE_TEST_WRITE_ENABLED":"BUBBLE_PRODUCTION_WRITE_ENABLED"]:"0"}));safeError(()=>requireWrite(off,principal(off,mode)),423,"write_disabled");for(const value of ["1","true","yes","TRUE","YES"]){const readOnly=readSettings(environment({MEGABOX_READ_ONLY:value}));assert.equal(readOnly.readOnly,true);safeError(()=>requireWrite(readOnly,principal(readOnly,mode)),423,"write_disabled");}}
});

test("an unrecognized readonly flag cannot silently enable writes",()=>{
  for(const value of ["TRUE "," true","freeze","2","tr ue","flase"]){let settings:BubbleSettings;try{settings=readSettings(environment({MEGABOX_READ_ONLY:value}));}catch(error){assert.ok(error instanceof BubbleError);assert.equal(error.status,503);continue;}assert.equal(settings.readOnly,true,"Readonly intent must stay disabled or reject malformed configuration");safeError(()=>requireWrite(settings,principal(settings)),423,"write_disabled");}
});

test("portal configuration rejects credentials, paths and query before any SDK use",()=>{
  for(const value of ["http://portal.example.test","https://user:EXEMPLO_SECRET@portal.example.test","https://portal.example.test/other","https://portal.example.test/?token=EXEMPLO_SECRET","https://portal.example.test/#fragment"])safeError(()=>readSettings(environment({BUBBLE_PORTAL_BASE_URL:value})),503,"integration_not_configured");
});

test("test runtime creates/reuses only a separately named fake project and bucket",()=>{
  const settings=readSettings(environment()),actor=principal(settings),runtime=isolatedRuntime({apps:[{name:"[DEFAULT]",options:{projectId:"production-example",storageBucket:"production-example.appspot.com"}}]});const first=runtime.context(actor,settings),second=runtime.context(actor,settings);
  assert.equal(first.db.projectId,"test-example");assert.equal(first.bucket.name,"test-example.appspot.com");assert.equal(second.db.projectId,"test-example");assert.equal(runtime.events.filter(value=>value.operation==="initializeApp").length,1);assert.equal(runtime.events.filter(value=>value.operation==="initializeFirestore").length,1);assert.ok(!runtime.events.some(value=>value.operation==="productionModule"));assert.ok(runtime.events.filter(value=>["getAuth","bucket","getFirestore","initializeFirestore"].includes(value.operation)).every(value=>value.app==="megabox-bubble-test"));assert.equal(first.operationId,"");assert.match(first.now(),/^\d{4}-\d{2}-\d{2}T/);
  assert.equal(first.portalBaseUrl,"https://test-portal.example.test");
});

test("cached test app with different project or bucket cannot be reused",()=>{
  for(const options of [{projectId:"wrong-project-example",storageBucket:"test-example.appspot.com"},{projectId:"test-example",storageBucket:"wrong-bucket-example"}]){const settings=readSettings(environment()),runtime=isolatedRuntime({apps:[{name:"megabox-bubble-test",options}]});safeError(()=>runtime.context(principal(settings),settings),503,"integration_not_configured");assert.ok(!runtime.events.some(value=>["cert","initializeApp","getAuth","bucket","getFirestore"].includes(value.operation)));}
});

test("emulator variables refuse both runtime environments before any fake SDK call",()=>{
  for(const mode of ["test","production"] as const)for(const name of ["FIRESTORE_EMULATOR_HOST","FIREBASE_AUTH_EMULATOR_HOST","FIREBASE_STORAGE_EMULATOR_HOST"]){const settings=readSettings(environment()),runtime=isolatedRuntime({env:{[name]:"127.0.0.1:9999"}});safeError(()=>runtime.context(principal(settings,mode),settings),503,"integration_not_configured");assert.equal(runtime.events.length,0);}
});

test("production runtime uses only the shared production fake SDK without initialization",()=>{
  const settings=readSettings(environment()),runtime=isolatedRuntime(),ctx=runtime.context(principal(settings,"production"),settings);assert.equal(ctx.db,runtime.shared.firestore);assert.equal(ctx.auth,runtime.shared.firebaseAuth);assert.equal(ctx.bucket,runtime.shared.storage);assert.equal(ctx.portalBaseUrl,"https://portal.example.test");assert.deepEqual(runtime.events.map(value=>value.operation),["productionModule"]);
});

test("actual shared production project/bucket mismatch is refused despite valid settings",()=>{
  for(const productionMismatch of ["project","bucket","auth"] as const){const settings=readSettings(environment()),runtime=isolatedRuntime({productionMismatch});safeError(()=>runtime.context(principal(settings,"production"),settings),503,"integration_not_configured");}
});

test("missing test portal URL never falls back to the production portal",()=>{
  const settings=readSettings(environment({BUBBLE_TEST_PORTAL_BASE_URL:""})),runtime=isolatedRuntime();const ctx=runtime.context(principal(settings),settings);assert.equal(ctx.portalBaseUrl,"");assert.notEqual(ctx.portalBaseUrl,settings.portalBaseUrl);
});

test("test portal cannot share production origin or inject credentials, paths or query",()=>{
  for(const value of ["https://portal.example.test","https://portal.example.test/","http://test-portal.example.test","https://user:EXEMPLO_SECRET@test-portal.example.test","https://test-portal.example.test/production","https://test-portal.example.test/?token=EXEMPLO_SECRET","https://test-portal.example.test/#fragment"])safeError(()=>readSettings(environment({BUBBLE_TEST_PORTAL_BASE_URL:value})),503,"integration_not_configured");
});

test("HTTPS transport cannot be asserted by a public caller supplied header",()=>{
  const guard=(security as any).assertTransportSecurity;assert.equal(typeof guard,"function");
  for(const trust of ["0","1"]){const settings=readSettings(environment({BUBBLE_TRUST_PROXY:trust,NODE_ENV:"production"}));safeError(()=>guard(settings,{remoteAddress:"203.0.113.10",secure:false,forwardedProto:"https"}),400,"https_required");guard(settings,{remoteAddress:"203.0.113.10",secure:true,forwardedProto:""});}
});

test("forwarded HTTPS requires explicit trust and a private proxy peer",()=>{
  const guard=(security as any).assertTransportSecurity;assert.equal(typeof guard,"function");const untrusted=readSettings(environment({BUBBLE_TRUST_PROXY:"0",NODE_ENV:"production"})),trusted=readSettings(environment({BUBBLE_TRUST_PROXY:"1",NODE_ENV:"production"}));
  for(const peer of ["10.0.0.2","172.16.0.2","172.31.255.254","192.168.1.2","100.64.0.1","100.127.255.254","fd12:3456::1","fe80::1","::ffff:10.0.0.2"]){safeError(()=>guard(untrusted,{remoteAddress:peer,secure:false,forwardedProto:"https"}),400,"https_required");guard(trusted,{remoteAddress:peer,secure:false,forwardedProto:"https"});}
  for(const peer of ["172.15.255.254","172.32.0.1","100.63.255.254","100.128.0.1","192.169.1.2","2001:db8::1","localhost","not-an-ip"]){safeError(()=>guard(trusted,{remoteAddress:peer,secure:false,forwardedProto:"https"}),400,"https_required");}
  for(const forwardedProto of ["http","https,http","http,https",undefined,null,{}])safeError(()=>guard(trusted,{remoteAddress:"10.0.0.2",secure:false,forwardedProto}),400,"https_required");
});

test("loopback HTTP exemption exists only outside production",()=>{
  const guard=(security as any).assertTransportSecurity;assert.equal(typeof guard,"function");const local=readSettings(environment({BUBBLE_TRUST_PROXY:"0",NODE_ENV:"test"})),production=readSettings(environment({BUBBLE_TRUST_PROXY:"0",NODE_ENV:"production"}));
  for(const peer of ["127.0.0.1","::1","::ffff:127.0.0.1"]){guard(local,{remoteAddress:peer,secure:false,forwardedProto:""});safeError(()=>guard(production,{remoteAddress:peer,secure:false,forwardedProto:""}),400,"https_required");}
});
