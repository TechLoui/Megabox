import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import http from "node:http";
import { once } from "node:events";
import { createBubbleRouter } from "../src/integrations/bubble/router";
import { digest } from "../src/integrations/bubble/contracts";
import { capabilities, readSettings } from "../src/integrations/bubble/security";
import { fakeContext } from "./helpers/memory";

const BASE="/api/integrations/bubble/v2";
const TOKENS={test:"mbx_bubble_test_"+"A".repeat(43),production:"mbx_bubble_production_"+"B".repeat(43),reader:"mbx_bubble_test_"+"C".repeat(43),foreign:"mbx_bubble_test_"+"D".repeat(43)};
const PEM="-----BEGIN PRIVATE KEY-----\nEXEMPLO_NOT_REAL_PROVIDER_KEY\n-----END PRIVATE KEY-----";
const PDF=Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n");
function exactPdf(size:number):Buffer{
  let padding=size-1000;
  for(let attempt=0;attempt<5;attempt++){
    const stream="BT /F1 12 Tf 72 700 Td (PDF EXEMPLO NAO FISCAL) Tj ET\n%"+"X".repeat(padding)+"\n";
    const objects=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Count 1 /Kids [3 0 R] >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>","<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
    let content="%PDF-1.4\n";const offsets:number[]=[];for(const [i,object] of objects.entries()){offsets.push(content.length);content+=(i+1)+" 0 obj\n"+object+"\nendobj\n";}const xref=content.length;content+="xref\n0 6\n0000000000 65535 f \n";for(const offset of offsets)content+=String(offset).padStart(10,"0")+" 00000 n \n";content+="trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
    if(content.length===size)return Buffer.from(content);padding+=size-content.length;
  }throw new Error("Could not construct exact bounded PDF fixture");
}
const taxId=(number=1)=>{const base="98123456"+String(number).padStart(4,"0");const digit=(value:string,weights:number[])=>{const rest=[...value].reduce((sum,char,i)=>sum+(char.charCodeAt(0)-48)*weights[i],0)%11;return String(rest<2?0:11-rest);};const first=digit(base,[5,4,3,2,9,8,7,6,5,4,3,2]);return base+first+digit(base+first,[6,5,4,3,2,9,8,7,6,5,4,3,2]);};
const clientBody=(n=1)=>({external_id:"customer-http-example-"+n,cnpj:taxId(n),legal_name:"EMPRESA HTTP EXEMPLO "+n,contact_name:"CONTATO HTTP EXEMPLO",email:`example${n}@example.test`,phone:"6200000000",address:"Rua EXEMPLO, 100",city:"Cidade EXEMPLO",state:"GO"});
const branchBody=()=>({external_id:"branch-http-example",cnpj:taxId(20),branch_name:"FILIAL HTTP EXEMPLO",address:"Rua FILIAL EXEMPLO, 200",city:"Cidade EXEMPLO",state:"SP"});
const shipmentBody=(account:string,branch:string)=>({external_id:"shipment-http-example",account_id:account,branch_id:branch,code:"ENV-HTTP-001",order_number:"0000123",invoice_number:"0000456",invoice_date:"2026-11-27",eta:"2026-12-01",status:"Em trânsito",description:"PALLET EXEMPLO"});
type Response={status:number;data:any;raw:string;headers:Headers};
type RequestOptions={body?:any;raw?:any;form?:FormData;key?:string;token?:string|null;headers?:Record<string,string>;legacy?:boolean};

async function fixture(){
  const entries=[{key_id:"fixture-test",integration_id:"fixture-integration",environment:"test",token_sha256:digest(TOKENS.test),enabled:true,expires_at:"2099-01-01T00:00:00Z",capabilities:[...capabilities],account_ids:[],seller_id:null},{key_id:"fixture-production",integration_id:"fixture-integration",environment:"production",token_sha256:digest(TOKENS.production),enabled:true,expires_at:"2099-01-01T00:00:00Z",capabilities:[...capabilities],account_ids:[],seller_id:null},{key_id:"fixture-reader",integration_id:"fixture-integration",environment:"test",token_sha256:digest(TOKENS.reader),enabled:true,expires_at:"2099-01-01T00:00:00Z",capabilities:["clients:read"],account_ids:[],seller_id:null},{key_id:"fixture-foreign",integration_id:"other-integration",environment:"test",token_sha256:digest(TOKENS.foreign),enabled:true,expires_at:"2099-01-01T00:00:00Z",capabilities:[...capabilities],account_ids:[],seller_id:null}];
  const env:NodeJS.ProcessEnv={NODE_ENV:"test",BUBBLE_INTEGRATION_ENABLED:"1",BUBBLE_TEST_WRITE_ENABLED:"1",BUBBLE_PRODUCTION_WRITE_ENABLED:"1",MEGABOX_READ_ONLY:"0",BUBBLE_INTEGRATION_KEYS_JSON:JSON.stringify(entries),BUBBLE_RESPONSE_KEY_BASE64:Buffer.alloc(32,0x47).toString("base64"),BUBBLE_PORTAL_BASE_URL:"https://portal.example.test",BUBBLE_TEST_PORTAL_BASE_URL:"https://test-portal.example.test",FIREBASE_PROJECT_ID:"production-example",FIREBASE_CLIENT_EMAIL:"fixture@production-example.iam.gserviceaccount.com",FIREBASE_PRIVATE_KEY:PEM,FIREBASE_STORAGE_BUCKET:"production-example.appspot.com",BUBBLE_TEST_FIREBASE_PROJECT_ID:"test-example",BUBBLE_TEST_FIREBASE_CLIENT_EMAIL:"fixture@test-example.iam.gserviceaccount.com",BUBBLE_TEST_FIREBASE_PRIVATE_KEY:PEM,BUBBLE_TEST_FIREBASE_STORAGE_BUCKET:"test-example.appspot.com"};
  const stores={test:fakeContext(),production:fakeContext()};stores.test.bucket.name="test-example.appspot.com";stores.production.bucket.name="production-example.appspot.com";
  for(const ctx of Object.values(stores)){ctx.db.rows.set("shipment_statuses/transit",{name:"Em trânsito",isInitial:true,color:"#730790"});ctx.db.rows.set("shipment_statuses/delivered",{name:"Entregue",isFinal:true});}
  let now=Date.parse("2026-11-27T12:00:00Z"),factoryCalls=0;const dropped:Array<{status:number;data:any}>=[];
  const app=express();app.use((req,res,next)=>{if(req.headers["x-fixture-drop-response"]==="1"){res.json=((data:any)=>{dropped.push({status:res.statusCode,data:structuredClone(data)});res.destroy();return res;}) as any;}next();});
  app.use(BASE,createBubbleRouter({settings:()=>readSettings(env),now:()=>now,context:(principal,settings)=>{factoryCalls++;const base=stores[principal.environment];return {...base,principal:structuredClone(principal),portalBaseUrl:principal.environment==="test"?settings.testPortalBaseUrl:settings.portalBaseUrl,operationId:"",now:()=>new Date(now).toISOString()};}}));
  app.get("/api/health",(_req,res)=>res.json({ok:true,legacy:true}));
  const server=app.listen(0,"127.0.0.1");await once(server,"listening");const address=server.address();assert.ok(address&&typeof address!=="string");const origin=`http://127.0.0.1:${address.port}`;
  const url=(suffix:string,legacy=false)=>{assert.ok(suffix.startsWith("/")&&!suffix.startsWith("//"));const target=new URL(origin+(legacy?"":BASE)+suffix);assert.equal(target.origin,origin);assert.equal(target.hostname,"127.0.0.1");return target;};
  const request=async(method:string,suffix:string,options:RequestOptions={}):Promise<Response>=>{
    const headers=new Headers(options.headers);const token=options.token===undefined?TOKENS.test:options.token;if(token!==null)headers.set("Authorization","Bearer "+token);if(options.key!==undefined)headers.set("Idempotency-Key",options.key);
    let body:any;if(options.form)body=options.form;else if(options.raw!==undefined)body=options.raw;else if(options.body!==undefined){headers.set("Content-Type","application/json");body=JSON.stringify(options.body);}
    const response=await fetch(url(suffix,options.legacy),{method,headers,body,redirect:"manual",signal:AbortSignal.timeout(5000)});const raw=await response.text();let data=null;if(raw&&response.headers.get("content-type")?.includes("application/json"))data=JSON.parse(raw);return {status:response.status,data,raw,headers:response.headers};
  };
  const oversizedHeader=async(suffix:string,length:number)=>new Promise<Response>((resolve,reject)=>{
    const target=url(suffix);
    const req=http.request(target,{method:"POST",headers:{Authorization:"Bearer "+TOKENS.test,"Idempotency-Key":"oversized-header-example","Content-Type":"application/pdf","Content-Length":String(length),Connection:"close"}},res=>{
      const chunks:Buffer[]=[];res.on("data",chunk=>chunks.push(Buffer.from(chunk)));
      res.on("end",()=>{const raw=Buffer.concat(chunks).toString();resolve({status:res.statusCode!,data:JSON.parse(raw),raw,headers:new Headers(Object.entries(res.headers).map(([key,value])=>[key,String(value)]))});});
    });
    req.on("error",reject);req.setTimeout(3000,()=>req.destroy(new Error("Loopback fixture timeout")));req.end();
  });
  return {request,oversizedHeader,stores,env,entries,dropped,get factoryCalls(){return factoryCalls;},advance:(milliseconds:number)=>{now+=milliseconds;},refreshKeys:()=>{env.BUBBLE_INTEGRATION_KEYS_JSON=JSON.stringify(entries);},close:async()=>{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}};
}

async function setupShipment(f:Awaited<ReturnType<typeof fixture>>,token=TOKENS.test){
  const account=await f.request("POST","/clients",{token,key:"client-create-example",body:clientBody()});assert.equal(account.status,201);const accountId=account.data.account_id;
  const branch=await f.request("POST",`/clients/${accountId}/branches`,{token,key:"branch-create-example",body:branchBody()});assert.equal(branch.status,201);
  const shipment=await f.request("POST","/shipments",{token,key:"shipment-create-example",body:shipmentBody(accountId,branch.data.branch_id)});assert.equal(shipment.status,201);return {account:account.data,branch:branch.data,shipment:shipment.data};
}

test("real HTTP workflow creates client/branch/login and shipment with three PDF modes and safe updates",async()=>{
  const f=await fixture();try{
    const status=await f.request("GET","/status");assert.equal(status.status,200);assert.equal(status.data.environment,"test");assert.equal(status.data.connection_verified,false);assert.equal(status.headers.get("cache-control"),"no-store");assert.equal(status.headers.get("vary"),"Authorization");assert.equal(f.factoryCalls,0);
    for(const secret of [TOKENS.test,PEM,"fixture@test-example",Buffer.alloc(32,0x47).toString("base64")])assert.ok(!status.raw.includes(secret));
    const {account,branch,shipment}=await setupShipment(f);const user=await f.request("POST",`/clients/${account.account_id}/users`,{key:"user-create-example",body:{email:"login@example.test",display_name:"USUARIO HTTP EXEMPLO"}});assert.equal(user.status,201);assert.equal(user.data.login_email,"login@example.test");assert.match(user.data.initial_password,/^[a-f0-9]{32}$/);assert.equal(user.data.login_url,"https://test-portal.example.test/login/cliente");assert.ok(user.data.password_setup_link.startsWith("https://auth.example.test/"));assert.deepEqual(f.stores.test.auth.users.get(account.account_id).customClaims,{role:"client",bubbleManaged:true});assert.equal(f.stores.production.auth.users.size,0);
    const statuses=await f.request("GET","/statuses");assert.equal(statuses.status,200);assert.ok(statuses.data.items.some((value:any)=>value.name==="Em trânsito"&&value.is_initial));assert.ok(statuses.data.items.some((value:any)=>value.name==="Entregue"&&value.is_final));
    assert.equal(shipment.account_id,account.account_id);assert.equal(shipment.branch_id,branch.branch_id);assert.equal(shipment.order_number,"0000123");assert.equal(shipment.invoice_number,"0000456");assert.equal(shipment.invoice_date,"2026-11-27");assert.equal(shipment.eta,"2026-12-01");assert.equal(shipment.eta_original,"01/12/2026");assert.match(shipment.description,/Pedido: 0000123/);assert.match(shipment.description,/NF: 0000456/);
    const route=`/shipments/${shipment.id}/documents`;
    let uploaded=await f.request("POST",route,{key:"pdf-json-example",body:{external_id:"nf-json-example",name:"NF_JSON_EXEMPLO.pdf",kind:"nf",pdf_base64:PDF.toString("base64"),sha256:digest(PDF)}});assert.equal(uploaded.status,201);assert.equal(uploaded.data.document.kind,"nf");assert.equal(uploaded.data.document.sha256,digest(PDF));
    const form=new FormData();form.set("external_id","boleto-form-example");form.set("kind","boleto");form.set("name","Boleto_FORM_EXEMPLO.pdf");form.set("sha256",digest(PDF));form.set("file",new Blob([PDF],{type:"application/pdf"}),"Boleto_FORM_EXEMPLO.pdf");uploaded=await f.request("POST",route,{key:"pdf-form-example",form});assert.equal(uploaded.status,201);assert.equal(uploaded.data.document.kind,"boleto");
    uploaded=await f.request("POST",route,{key:"pdf-raw-example",raw:PDF,headers:{"Content-Type":"application/pdf","X-External-Id":"nf-raw-example","X-File-Name":"NF_RAW_EXEMPLO.pdf","X-Document-Kind":"nf","X-Content-SHA256":digest(PDF)}});assert.equal(uploaded.status,201);
    let get=await f.request("GET",`/shipments/${shipment.id}`);assert.equal(get.status,200);assert.equal(get.data.documents.length,3);assert.equal(get.data.version,4);for(const file of get.data.documents){assert.equal(file.content_type,"application/pdf");assert.equal(file.size_bytes,PDF.length);assert.equal(file.sha256,digest(PDF));assert.ok(!("path" in file));assert.ok(!("url" in file));}
    assert.equal(f.stores.test.bucket.saves,3);assert.equal(f.stores.production.bucket.saves,0);for(const [objectPath,value] of f.stores.test.bucket.objects){assert.match(objectPath,/^integrations\/bubble\/test\//);assert.deepEqual(value.bytes,PDF);}
    const patch=await f.request("PATCH",`/shipments/${shipment.id}`,{key:"patch-current-example",body:{expected_version:get.data.version,expected_revision:get.data.revision,status:"Entregue",description:"Entrega EXEMPLO confirmada."}});assert.equal(patch.status,200);assert.equal(patch.data.version,5);assert.equal(patch.data.documents.length,3);
    f.stores.test.db.rows.set("shipments/"+shipment.id,{...f.stores.test.db.rows.get("shipments/"+shipment.id),description:"Alterado no painel legado",photos:["legacy-private-photo.jpg"],issueReports:[{id:"legacy-issue",description:"PRESERVAR"}]});
    const before=JSON.stringify(f.stores.test.db.rows.get("shipments/"+shipment.id));const stale=await f.request("PATCH",`/shipments/${shipment.id}`,{key:"patch-stale-example",body:{expected_version:patch.data.version,expected_revision:patch.data.revision,status:"Em trânsito"}});assert.equal(stale.status,409);assert.equal(stale.data.error,"revision_conflict");assert.equal(JSON.stringify(f.stores.test.db.rows.get("shipments/"+shipment.id)),before);
    get=await f.request("GET",`/shipments/${shipment.id}`);const fresh=await f.request("PATCH",`/shipments/${shipment.id}`,{key:"patch-fresh-example",body:{expected_version:get.data.version,expected_revision:get.data.revision,code:"ENV-HTTP-001-EDIT"}});assert.equal(fresh.status,200);assert.deepEqual(f.stores.test.db.rows.get("shipments/"+shipment.id).photos,["legacy-private-photo.jpg"]);assert.equal(f.stores.test.db.rows.get("shipments/"+shipment.id).issueReports[0].description,"PRESERVAR");
    const operation=await f.request("GET","/operations/"+user.data.operation_id);assert.equal(operation.status,200);assert.equal(operation.data.credentials_included,false);assert.equal(operation.data.result.initial_password,null);assert.equal(operation.data.result.password_setup_link,null);assert.ok(!operation.raw.includes(user.data.initial_password));assert.ok(!operation.raw.includes(user.data.password_setup_link));
    assert.equal(Object.keys(require.cache).filter(value=>/[/\\]src[/\\]config[/\\](firebase|env)\.[jt]s$/.test(value)).length,0);
  }finally{await f.close();}
});

test("lost HTTP response replays the same credentials once and changed content never repeats Auth",async()=>{
  const f=await fixture();try{
    const created=await f.request("POST","/clients",{key:"lost-client-example",body:clientBody()});const id=created.data.account_id;const body={email:"login@example.test",display_name:"USUARIO EXEMPLO"};
    await assert.rejects(()=>f.request("POST",`/clients/${id}/users`,{key:"lost-user-response-example",body,headers:{"X-Fixture-Drop-Response":"1"}}));assert.equal(f.dropped.length,1);assert.equal(f.dropped[0].status,201);
    const replay=await f.request("POST",`/clients/${id}/users`,{key:"lost-user-response-example",body});assert.equal(replay.status,201);assert.equal(replay.data.idempotency_replayed,true);assert.equal(replay.data.initial_password,f.dropped[0].data.initial_password);assert.equal(replay.data.password_setup_link,f.dropped[0].data.password_setup_link);assert.equal(f.stores.test.auth.calls.filter((value:string)=>value==="createUser").length,1);
    const changed=await f.request("POST",`/clients/${id}/users`,{key:"lost-user-response-example",body:{...body,display_name:"OUTRO EXEMPLO"}});assert.equal(changed.status,409);assert.equal(changed.data.error,"idempotency_conflict");assert.equal(f.stores.test.auth.calls.filter((value:string)=>value==="createUser").length,1);
    const stored=f.stores.test.db.rows.get("bubble_operations/"+replay.data.operation_id);assert.ok(!JSON.stringify(stored).includes(replay.data.initial_password));assert.ok(!JSON.stringify(stored).includes(replay.data.password_setup_link));
    f.advance(16*60000);const expired=await f.request("POST",`/clients/${id}/users`,{key:"lost-user-response-example",body});assert.equal(expired.status,201);assert.equal(expired.data.initial_password,null);assert.equal(expired.data.password_setup_link,null);assert.equal(expired.data.credentials_replay_expired,true);assert.equal(f.stores.test.auth.users.size,1);
  }finally{await f.close();}
});

test("HTTP auth, revoked keys, environment hash, browser origins and administrative routes deny before work",async()=>{
  const f=await fixture();try{
    for(const token of [null,"mbx_bubble_"+"X".repeat(43),"eyJhbGciOiJSUzI1NiJ9.eyJyb2xlIjoiYWRtaW4ifQ.FIXTURE",TOKENS.test.replace("_test_","_production_")]){const denied=await f.request("GET","/status",{token});assert.equal(denied.status,401);}
    assert.equal(f.factoryCalls,0);assert.equal((await f.request("GET","/status",{headers:{Origin:"https://frontend.example.test"}})).status,403);
    const cap=await f.request("POST","/clients",{token:TOKENS.reader,key:"forbidden-cap-example",body:clientBody()});assert.equal(cap.status,403);assert.equal(cap.data.error,"forbidden");assert.equal(f.stores.test.db.rows.size,2);
    for(const suffix of ["/bootstrap","/admin/users","/admin/bootstrap","/seller/bootstrap"]){const denied=await f.request("POST",suffix,{key:"admin-route-example",body:{role:"admin"}});assert.equal(denied.status,404);}
    f.entries[0].enabled=false;f.refreshKeys();const before=f.factoryCalls;assert.equal((await f.request("POST","/clients",{key:"revoked-key-example",body:clientBody()})).status,401);assert.equal(f.factoryCalls,before);
    f.entries[0].enabled=true;f.entries[0].expires_at="2026-11-27T12:00:00Z";f.refreshKeys();assert.equal((await f.request("GET","/status")).status,403);
    f.env.BUBBLE_INTEGRATION_ENABLED="0";assert.equal((await f.request("GET","/status")).status,503);const health=await f.request("GET","/api/health",{legacy:true,token:null});assert.equal(health.status,200);assert.equal(health.data.legacy,true);
  }finally{await f.close();}
});

test("test and production HTTP contexts use independent DB/Auth/Storage and enforce current ownership",async()=>{
  const f=await fixture();try{
    const first=await setupShipment(f,TOKENS.test),second=await setupShipment(f,TOKENS.production);assert.notEqual(first.account.account_id,second.account.account_id);assert.notEqual(first.shipment.id,second.shipment.id);assert.notEqual(f.stores.test.db,f.stores.production.db);assert.notEqual(f.stores.test.auth,f.stores.production.auth);assert.notEqual(f.stores.test.bucket,f.stores.production.bucket);
    assert.equal((await f.request("GET","/shipments/"+second.shipment.id)).status,404);assert.equal((await f.request("GET","/shipments/"+first.shipment.id,{token:TOKENS.production})).status,404);assert.equal((await f.request("GET","/shipments/"+first.shipment.id,{token:TOKENS.foreign})).status,404);assert.equal((await f.request("GET","/operations/"+first.account.operation_id,{token:TOKENS.production})).status,404);
    const root=f.stores.test.db.rows.get("clients/"+first.account.account_id);f.stores.test.db.rows.set("clients/"+first.account.account_id,{...root,integrationSource:{system:"bubble",integrationId:"transferred-integration",environment:"test"}});
    assert.equal((await f.request("GET","/shipments/"+first.shipment.id)).status,404);assert.equal((await f.request("GET","/operations/"+first.account.operation_id)).status,404);const replay=await f.request("POST","/clients",{key:"client-create-example",body:clientBody()});assert.equal(replay.status,404);
    assert.equal((await f.request("GET","/shipments/"+second.shipment.id,{token:TOKENS.production})).status,200);
  }finally{await f.close();}
});

test("flags and test-provider aliasing reject writes without constructing provider contexts",async()=>{
  const f=await fixture();try{
    for(const [name,value] of [["BUBBLE_TEST_WRITE_ENABLED","0"],["MEGABOX_READ_ONLY","true"],["MEGABOX_READ_ONLY","YES"]]){f.env[name]=value;const calls=f.factoryCalls;const response=await f.request("POST","/clients",{key:"flag-block-example",body:clientBody()});assert.equal(response.status,423);assert.equal(f.factoryCalls,calls);f.env.BUBBLE_TEST_WRITE_ENABLED="1";f.env.MEGABOX_READ_ONLY="0";}
    for(const [name,value] of [["BUBBLE_TEST_FIREBASE_PROJECT_ID","production-example"],["BUBBLE_TEST_FIREBASE_STORAGE_BUCKET","production-example.appspot.com"]]){const old=f.env[name];f.env[name]=value;const calls=f.factoryCalls;const response=await f.request("POST","/clients",{key:"alias-block-example",body:clientBody()});assert.equal(response.status,503);assert.equal(f.factoryCalls,calls);f.env[name]=old;}
    f.env.MEGABOX_READ_ONLY="freeze";assert.equal((await f.request("GET","/status")).status,503);f.env.MEGABOX_READ_ONLY="0";f.env.NODE_ENV="production";assert.equal((await f.request("GET","/status")).status,400);assert.equal(f.factoryCalls,0);assert.equal((await f.request("GET","/api/health",{legacy:true,token:null})).status,200);
  }finally{await f.close();}
});

test("PDF HTTP parser rejects malformed JSON/Base64, unsafe metadata and multipart ambiguity",async()=>{
  const f=await fixture();try{
    const {shipment}=await setupShipment(f);const route=`/shipments/${shipment.id}/documents`;const base={external_id:"invalid-json-doc",name:"Nota_EXEMPLO.pdf",kind:"nf",pdf_base64:PDF.toString("base64")};
    for(const value of [{...base,extra:"forbidden"},{...base,pdf_base64:"???="},{...base,pdf_base64:base.pdf_base64+"\n"},{...base,pdf_base64:""},{...base,name:"../outside.pdf"},{...base,name:"not-pdf.html"},{...base,sha256:"0".repeat(64)}])assert.equal((await f.request("POST",route,{key:"invalid-json-document",body:value})).status,value.pdf_base64===""?415:422);
    assert.equal((await f.request("POST",route,{key:"fake-pdf-request",body:{...base,pdf_base64:Buffer.from("<html>fake</html>").toString("base64")}})).status,415);
    assert.equal((await f.request("POST","/clients",{key:"invalid-json-request",raw:"{broken",headers:{"Content-Type":"application/json"}})).status,400);assert.equal((await f.request("POST","/clients",{key:"non-json-request",raw:"text",headers:{"Content-Type":"text/plain"}})).status,415);
    for(const mutation of ["extra","duplicate-field","duplicate-file"]){const form=new FormData();form.set("external_id","multipart-invalid");form.set("kind","nf");form.set("name","Nota_EXEMPLO.pdf");form.set("file",new Blob([PDF],{type:"application/pdf"}),"Nota_EXEMPLO.pdf");if(mutation==="extra")form.set("unexpected","value");if(mutation==="duplicate-field")form.append("external_id","second");if(mutation==="duplicate-file")form.append("file",new Blob([PDF],{type:"application/pdf"}),"Other_EXEMPLO.pdf");assert.equal((await f.request("POST",route,{key:"invalid-multipart-request",form})).status,422);}
    assert.equal((await f.request("POST",route,{key:"multipart-no-boundary",raw:"invalid",headers:{"Content-Type":"multipart/form-data"}})).status,400);assert.equal((await f.request("POST",route,{key:"raw-type-request",raw:PDF,headers:{"Content-Type":"text/plain"}})).status,415);
    assert.equal((await f.oversizedHeader(route,5*1024*1024+1)).status,413);assert.equal(f.stores.test.bucket.saves,0);assert.equal(f.stores.test.db.rows.get("shipments/"+shipment.id).documents.length,0);
    const calls=f.factoryCalls;const oversized=JSON.stringify({value:"x".repeat(8*1024*1024)});assert.ok(Buffer.byteLength(oversized)<10*1024*1024);assert.equal((await f.request("POST","/clients",{key:"oversized-json-request",raw:oversized,headers:{"Content-Type":"application/json"}})).status,413);assert.equal(f.factoryCalls,calls);
  }finally{await f.close();}
});

test("creation idempotence and document replay preserve current data and object generation",async()=>{
  const f=await fixture();try{
    const {account,shipment}=await setupShipment(f);const before=structuredClone(f.stores.test.db.rows.get("clients/"+account.account_id));
    let response=await f.request("POST","/clients",{key:"client-create-example",body:{...clientBody(),legal_name:"CHANGED EXEMPLO"}});assert.equal(response.status,409);assert.equal(response.data.error,"idempotency_conflict");response=await f.request("POST","/clients",{key:"different-key-example",body:{...clientBody(),legal_name:"CHANGED EXEMPLO"}});assert.equal(response.status,409);assert.deepEqual(f.stores.test.db.rows.get("clients/"+account.account_id),before);
    const body={external_id:"nf-replay-example",name:"Nota_EXEMPLO.pdf",kind:"nf",pdf_base64:PDF.toString("base64")};const route=`/shipments/${shipment.id}/documents`;const first=await f.request("POST",route,{key:"document-replay-example",body});assert.equal(first.status,201);const replay=await f.request("POST",route,{key:"document-replay-example",body});assert.equal(replay.data.idempotency_replayed,true);assert.equal(replay.data.document.id,first.data.document.id);assert.equal(f.stores.test.bucket.saves,1);assert.equal(f.stores.test.db.rows.get("shipments/"+shipment.id).documents.length,1);assert.equal(f.stores.test.db.rows.get("shipments/"+shipment.id).version,2);
    assert.equal((await f.request("POST",route,{key:"document-replay-example",body:{...body,name:"Other_EXEMPLO.pdf"}})).status,409);assert.equal(f.stores.test.bucket.saves,1);
  }finally{await f.close();}
});

test("exact 5 MiB PDF succeeds over raw, multipart and JSON Base64 without parser overflow",async()=>{
  const f=await fixture();try{
    const {shipment}=await setupShipment(f),route=`/shipments/${shipment.id}/documents`,bytes=exactPdf(5*1024*1024);assert.equal(bytes.length,5*1024*1024);const hash=digest(bytes);
    let response=await f.request("POST",route,{key:"maximum-raw-pdf-example",raw:bytes,headers:{"Content-Type":"application/pdf","X-External-Id":"maximum-raw-example","X-File-Name":"Maximum_RAW_EXEMPLO.pdf","X-Document-Kind":"nf","X-Content-SHA256":hash}});assert.equal(response.status,201);assert.equal(response.data.document.size_bytes,bytes.length);
    const form=new FormData();form.set("external_id","maximum-form-example");form.set("kind","boleto");form.set("name","Maximum_FORM_EXEMPLO.pdf");form.set("file",new Blob([bytes],{type:"application/pdf"}),"Maximum_FORM_EXEMPLO.pdf");response=await f.request("POST",route,{key:"maximum-form-pdf-example",form});assert.equal(response.status,201);assert.equal(response.data.document.sha256,hash);
    response=await f.request("POST",route,{key:"maximum-json-pdf-example",body:{external_id:"maximum-json-example",name:"Maximum_JSON_EXEMPLO.pdf",kind:"nf",pdf_base64:bytes.toString("base64"),sha256:hash}});assert.equal(response.status,201);assert.equal(response.data.document.size_bytes,bytes.length);assert.equal(response.data.document.sha256,hash);
    assert.equal((await f.oversizedHeader(route,bytes.length+1)).status,413);assert.equal(f.stores.test.bucket.saves,3);assert.equal(f.stores.test.db.rows.get("shipments/"+shipment.id).documents.length,3);for(const value of f.stores.test.bucket.objects.values())assert.deepEqual(value.bytes,bytes);
  }finally{await f.close();}
});

test("request rate, methods and HEAD are bounded while the legacy health endpoint remains available",async()=>{
  const f=await fixture();try{
    const head=await f.request("HEAD","/status");assert.equal(head.status,200);assert.equal(head.raw,"");assert.equal(head.headers.get("cache-control"),"no-store");
    const method=await f.request("DELETE","/clients/example");assert.equal(method.status,405);assert.equal(method.headers.get("allow"),"GET, HEAD, POST, PATCH");
    for(let i=1;i<120;i++)assert.equal((await f.request("GET","/status")).status,200);const limited=await f.request("GET","/status");assert.equal(limited.status,429);assert.equal(limited.headers.get("retry-after"),"60");assert.equal(f.factoryCalls,0);assert.equal((await f.request("GET","/api/health",{legacy:true,token:null})).status,200);f.advance(60000);assert.equal((await f.request("GET","/status")).status,200);
  }finally{await f.close();}
});
