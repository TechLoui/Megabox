import test from "node:test";
import assert from "node:assert/strict";
import { createBranch, createClient, createUser, getClientByCnpj } from "../src/integrations/bubble/clients";
import { BubbleContext, BubbleError, entityId, source } from "../src/integrations/bubble/contracts";
import { fakeContext, MemoryAuth, MemoryFirestore } from "./helpers/memory";

const taxId = (number: number, prefix = "A1B2C3D4"): string => {
  const base = prefix + String(number).padStart(4, "0");
  const digit = (value: string, weights: number[]): string => { const remainder = [...value].reduce((sum, character, i) => sum + (character.charCodeAt(0) - 48) * weights[i], 0) % 11; return String(remainder < 2 ? 0 : 11 - remainder); };
  const first = digit(base, [5,4,3,2,9,8,7,6,5,4,3,2]);
  return base + first + digit(base + first, [6,5,4,3,2,9,8,7,6,5,4,3,2]);
};
const masked = (value: string): string => `${value.slice(0,2)}.${value.slice(2,5)}.${value.slice(5,8)}/${value.slice(8,12)}-${value.slice(12)}`;
const body = (n = 1) => ({ external_id: "customer-example-" + n, cnpj: taxId(n), legal_name: "EMPRESA EXEMPLO " + n, contact_name: "CONTATO EXEMPLO", email: `example${n}@example.test`, phone: "6200000000", address: "Rua EXEMPLO, 100", city: "Cidade EXEMPLO", state: "GO" });
const branch = (n = 20) => ({ external_id: "branch-example-" + n, cnpj: taxId(n), branch_name: "FILIAL EXEMPLO " + n, address: "Rua FILIAL EXEMPLO, 200", city: "Cidade FILIAL EXEMPLO", state: "SP" });
const snapshot = (ctx: BubbleContext): string => JSON.stringify([...((ctx.db as MemoryFirestore).rows.entries())]);
const reject = async (run: () => Promise<unknown>, status: number, code?: string, recovery?: boolean) => {
  await assert.rejects(run, (error: any) => { assert.ok(error instanceof BubbleError); assert.equal(error.status, status); if (code) assert.equal(error.code, code); if (recovery !== undefined) assert.equal(error.recoveryRequired, recovery); assert.ok(!/example\d*@example\.test|fixture-provider-secret/.test(error.message)); return true; });
};
const account = async (ctx: BubbleContext, n = 1): Promise<string> => (await createClient(ctx, body(n))).data.account_id;

test("service imports initialize no Firebase SDK configuration", () => {
  const paths = Object.keys(require.cache).map(value => value.replace(/\\/g, "/"));
  assert.ok(!paths.some(value => /\/src\/config\/(?:firebase|env)\.[jt]s$/.test(value)));
});

test("new account has stable native main-branch relationships and no Auth mutation", async () => {
  const ctx = fakeContext(); const response = await createClient(ctx, body()); const id = response.data.account_id;
  assert.equal(response.status, 201); assert.equal(id, entityId(ctx, "client", body().external_id)); assert.equal(response.data.branch_id, id);
  const saved = (ctx.db as MemoryFirestore).rows.get("clients/" + id);
  assert.equal(saved.accountId, id); assert.equal(saved.uid, id); assert.equal(saved.id, id); assert.equal(saved.isMainBranch, true); assert.equal(saved.branchName, "Matriz");
  assert.equal(saved.name, body().contact_name); assert.equal(saved.company, body().legal_name); assert.equal(saved.responsavel, saved.name); assert.equal(saved.razaoSocial, saved.company); assert.equal(saved.telefone, saved.phone); assert.equal(saved.uf, "GO"); assert.equal(saved.sellerId, null); assert.deepEqual(saved.integrationSource, source(ctx));
  assert.equal((ctx.auth as MemoryAuth).users.size, 0); assert.ok(!(ctx.auth as MemoryAuth).calls.some(call => /createUser|setCustom|generate/.test(call)));
  const index = (ctx.db as MemoryFirestore).rows.get("client_branch_cnpj_index/" + id + "__" + body().cnpj); assert.equal(index.branchId, id); assert.equal(index.accountId, id);
});

test("same external ID replays without changing stored data; changed payload conflicts", async () => {
  const ctx = fakeContext(); const first = await createClient(ctx, body()); const before = snapshot(ctx);
  ctx.operationId = "second-operation"; const second = await createClient(ctx, body()); assert.equal(second.status, 200); assert.equal(second.data.account_id, first.data.account_id); assert.equal(second.data.created, false); assert.equal(snapshot(ctx), before);
  await reject(() => createClient(ctx, { ...body(), legal_name: "OTHER EXEMPLO" }), 409, "client_conflict"); assert.equal(snapshot(ctx), before);
});

test("concurrent account creation by identical external ID creates exactly one row", async () => {
  const ctx = fakeContext(); const results = await Promise.all([createClient(ctx, body()), createClient({ ...ctx, operationId: "other-operation" }, body())]);
  assert.deepEqual(results.map(result => result.status).sort(), [200,201]); assert.equal(results[0].data.account_id, results[1].data.account_id); assert.equal([...ctx.db.rows.keys()].filter((path: string) => path.startsWith("clients/")).length, 1);
});

test("concurrent different external IDs cannot claim the same CNPJ", async () => {
  const ctx = fakeContext(); const results = await Promise.allSettled([createClient(ctx, body()), createClient(ctx, { ...body(), external_id: "different-external-id" })]);
  assert.equal(results.filter(value => value.status === "fulfilled").length, 1); const failure = results.find(value => value.status === "rejected") as PromiseRejectedResult; assert.equal(failure.reason.status, 409);
  assert.equal([...ctx.db.rows.keys()].filter((path: string) => path.startsWith("clients/")).length, 1);
});

test("formatted legacy CNPJ is conflict; legacy/current duplicate ID is merged read-only", async () => {
  const ctx = fakeContext({ db: new MemoryFirestore({ "partners/legacy": { cnpj: masked(body().cnpj), accountId: "legacy", company: "LEGACY EXEMPLO", custom: "preserve" } }) }); const before = snapshot(ctx);
  await reject(() => createClient(ctx, body()), 409, "client_conflict"); assert.equal(snapshot(ctx), before);
  const other = fakeContext({ db: new MemoryFirestore({ "partners/same-id": { cnpj: body().cnpj, custom: "unchanged" }, "clients/same-id": { cnpj: taxId(2), accountId: "same-id" } }) });
  await createClient(other, body()); assert.equal(other.db.rows.get("partners/same-id").custom, "unchanged"); assert.equal(other.db.rows.get("clients/same-id").cnpj, taxId(2));
});

test("bounded legacy scan fails closed without writing or assuming absence", async () => {
  const seed: Record<string, any> = {}; for (let i=0; i<1001; i++) seed["partners/legacy-" + i] = { name: "EXEMPLO " + i };
  const ctx = fakeContext({ db: new MemoryFirestore(seed) }); const before = snapshot(ctx); await reject(() => createClient(ctx, body()), 503, "client_lookup_incomplete"); assert.equal(snapshot(ctx), before);
});

test("legacy numeric CNPJ and leading zeroes cannot bypass the conflict guard", async () => {
  const canonical = taxId(1,"00123456");const ctx=fakeContext({db:new MemoryFirestore({"partners/numeric-legacy":{cnpj:Number(canonical),accountId:"numeric-legacy",name:"LEGACY EXEMPLO"}})});const before=snapshot(ctx);await reject(()=>createClient(ctx,{...body(),cnpj:canonical}),409,"client_conflict");assert.equal(snapshot(ctx),before);ctx.principal.accountIds=["numeric-legacy"];assert.equal((await getClientByCnpj(ctx,canonical)).data.cnpj,canonical);
});

test("key capabilities and body whitelist prevent role/seller/account escalation", async () => {
  for (const extra of [{ role: "admin" }, { sellerId: "other" }, { accountId: "foreign" }, { uid: "foreign" }, { password: "forbidden" }]) { const ctx = fakeContext(); await reject(() => createClient(ctx, { ...body(), ...extra }), 422); assert.equal(ctx.db.rows.size, 0); assert.equal(ctx.auth.calls.length, 0); }
  const ctx = fakeContext(); ctx.principal = { ...ctx.principal, capabilities: [] }; await reject(() => createClient(ctx, body()), 403, "forbidden"); await reject(() => createBranch(ctx, "account-example", branch()), 403, "forbidden"); await reject(() => createUser(ctx, "account-example", { email: "qa@example.test" }), 403, "forbidden"); await reject(() => getClientByCnpj(ctx, body().cnpj), 403, "forbidden");
});

test("configured seller must be an enabled seller Auth identity", async () => {
  for (const user of [{ uid: "seller-example", disabled: false, customClaims: { role: "admin" } }, { uid: "seller-example", disabled: true, customClaims: { role: "seller" } }]) {
    const ctx = fakeContext(); ctx.principal.sellerId = "seller-example"; ctx.auth.users.set("seller-example", user); await reject(() => createClient(ctx, body()), 503, "seller_not_configured"); assert.equal(ctx.db.rows.size, 0);
  }
  const ctx = fakeContext(); ctx.principal.sellerId = "seller-example"; ctx.auth.users.set("seller-example", { uid: "seller-example", disabled: false, customClaims: { role: "seller" } }); const id = await account(ctx); assert.equal(ctx.db.rows.get("clients/"+id).sellerId, "seller-example");
});

test("pre-existing reserved UID never receives a new client record or claim", async () => {
  const ctx = fakeContext(); const uid = entityId(ctx, "client", body().external_id); const internal = { uid, email: "internal@example.test", customClaims: { role: "admin" } }; ctx.auth.users.set(uid, internal);
  await reject(() => createClient(ctx, body()), 409, "client_conflict"); assert.equal(ctx.db.rows.size, 0); assert.deepEqual(ctx.auth.users.get(uid), internal); assert.ok(!ctx.auth.calls.includes("setCustomUserClaims"));
});

test("branch binds the same account, inherits contacts and preserves later parent changes", async () => {
  const ctx = fakeContext(); const id = await account(ctx); const first = await createBranch(ctx, id, branch()); const row = ctx.db.rows.get("clients/"+first.data.branch_id);
  assert.equal(first.status, 201); assert.equal(row.accountId, id); assert.equal(row.uid, id); assert.equal(row.isMainBranch, false); assert.equal(row.email, body().email); assert.equal(row.company, body().legal_name); assert.equal(row.state, "SP"); assert.equal(first.data.branch_id, entityId(ctx, "branch", id+":"+branch().external_id));
  const original = structuredClone(row); ctx.db.rows.set("clients/"+id, { ...ctx.db.rows.get("clients/"+id), email: "new-login@example.test", phone: "other" });
  assert.equal((await createBranch(ctx, id, branch())).status, 200); assert.deepEqual(ctx.db.rows.get("clients/"+row.id), original);
  await reject(() => createBranch(ctx, id, { ...branch(), city: "Different EXEMPLO" }), 409, "client_conflict"); await reject(() => createBranch(ctx, id, { ...branch(21), cnpj: body().cnpj }), 409, "client_conflict");
});

test("branch ownership and server-selected seller prevent portfolio reassignment", async () => {
  const ctx = fakeContext(); const id = await account(ctx); const foreign = { ...ctx, principal: { ...ctx.principal, integrationId: "foreign-integration" } }; const before = snapshot(ctx);
  await reject(() => createBranch(foreign, id, branch()), 404, "not_found"); assert.equal(snapshot(ctx), before);
  ctx.principal.sellerId = "different-seller"; await reject(() => createBranch(ctx, id, branch()), 409, "client_conflict"); assert.equal(snapshot(ctx), before);
});

test("two concurrent requests cannot duplicate a branch external ID/CNPJ", async () => {
  const ctx = fakeContext(); const id = await account(ctx); const results = await Promise.all([createBranch(ctx, id, branch()), createBranch(ctx, id, branch())]); assert.deepEqual(results.map(result => result.status).sort(), [200,201]); assert.equal(results[0].data.branch_id, results[1].data.branch_id);
});

test("scoped CNPJ lookup canonicalizes legacy formats without leaking foreign data", async () => {
  const ctx = fakeContext(); const id = await account(ctx); const result = await getClientByCnpj(ctx, masked(body().cnpj).toLowerCase()); assert.equal(result.data.account_id, id); assert.equal(result.data.cnpj, body().cnpj); assert.ok(!("email" in result.data));
  const foreign = { ...ctx, principal: { ...ctx.principal, integrationId: "other" } }; await reject(() => getClientByCnpj(foreign, body().cnpj), 404, "not_found");
  ctx.db.rows.set("partners/duplicate", { accountId: "duplicate", cnpj: masked(body().cnpj) }); await reject(() => getClientByCnpj(ctx, body().cnpj), 409, "cnpj_ambiguous"); await reject(() => getClientByCnpj(foreign, body().cnpj), 404, "not_found");
});

test("only new Auth user receives client role, generated credentials and account-email update", async () => {
  const ctx = fakeContext(); const id = await account(ctx); const previous = structuredClone(ctx.db.rows.get("clients/"+id));
  const response = await createUser(ctx, id, { email: "login@example.test", display_name: "USUARIO EXEMPLO" });
  assert.equal(response.status, 201); assert.equal(response.data.uid, id); assert.equal(response.data.login_email, "login@example.test"); assert.match(response.data.initial_password, /^[a-f0-9]{32}$/); assert.equal(response.data.login_url, "https://portal.example.test/login/cliente"); assert.ok(response.data.password_setup_link.startsWith("https://auth.example.test/")); assert.ok(!("expires_in" in response.data));
  assert.equal(ctx.auth.users.get(id).password, response.data.initial_password); assert.deepEqual(ctx.auth.users.get(id).customClaims, { role: "client", bubbleManaged: true }); assert.deepEqual(ctx.db.rows.get("clients/"+id), { ...previous, email: "login@example.test" }); assert.equal(ctx.db.rows.get("bubble_identity_locks/"+id).state, "COMPLETED");
  const calls = ctx.auth.calls.length; await reject(() => createUser({ ...ctx, operationId: "another" }, id, { email: "login@example.test" }), 409, "identity_locked", false); assert.equal(ctx.auth.calls.length, calls);
});

test("existing email or UID never gets reset, reclassified or silently linked", async () => {
  for (const collision of ["email", "uid"]) {
    const ctx = fakeContext(); const id = await account(ctx); const user = { uid: collision === "uid" ? id : "existing-internal", email: collision === "email" ? "taken@example.test" : "internal@example.test", customClaims: { role: "admin", preserved: true }, disabled: false }; ctx.auth.users.set(user.uid, structuredClone(user)); const previous = structuredClone(ctx.db.rows.get("clients/"+id));
    await reject(() => createUser(ctx, id, { email: "taken@example.test" }), 409, "identity_already_exists"); assert.deepEqual(ctx.auth.users.get(user.uid), user); assert.deepEqual(ctx.db.rows.get("clients/"+id), previous); assert.ok(!ctx.auth.calls.includes("setCustomUserClaims")); assert.ok(!ctx.auth.calls.includes("generatePasswordResetLink")); assert.ok(!ctx.auth.calls.includes("createUser")); assert.equal(ctx.db.rows.get("bubble_identity_locks/"+id).state, "CONFLICT");
  }
});

test("one account gets one login even under concurrent user requests", async () => {
  const ctx = fakeContext(); const id = await account(ctx); const results = await Promise.allSettled([createUser(ctx,id,{email:"qa@example.test"}),createUser({...ctx,operationId:"other"},id,{email:"qa@example.test"})]); assert.equal(results.filter(result=>result.status==="fulfilled").length,1); assert.equal(ctx.auth.calls.filter((call:string)=>call==="createUser").length,1); assert.equal(ctx.auth.calls.filter((call:string)=>call==="setCustomUserClaims").length,1); assert.equal(ctx.auth.calls.filter((call:string)=>call==="generatePasswordResetLink").length,1);
});

test("same email across independent accounts never resets the winning identity", async () => {
  const ctx = fakeContext(); const first = await account(ctx,1),second = await account(ctx,2); const results = await Promise.allSettled([createUser(ctx,first,{email:"qa@example.test"}),createUser({...ctx,operationId:"other"},second,{email:"qa@example.test"})]); assert.equal(results.filter(result=>result.status==="fulfilled").length,1); assert.equal(ctx.auth.users.size,1); assert.equal(ctx.auth.calls.filter((call:string)=>call==="setCustomUserClaims").length,1); assert.equal(ctx.auth.calls.filter((call:string)=>call==="generatePasswordResetLink").length,1);
});

for (const stage of ["createUser", "setCustomUserClaims", "generatePasswordResetLink"]) test("Auth failure at "+stage+" locks recovery and never retries automatically",async()=>{
  const ctx=fakeContext(); const id=await account(ctx); const previous=structuredClone(ctx.db.rows.get("clients/"+id)); ctx.auth.failAt=stage;
  await reject(()=>createUser(ctx,id,{email:"qa@example.test"}),503,"identity_recovery_required",true); assert.equal(ctx.db.rows.get("bubble_identity_locks/"+id).state,"RECOVERY_REQUIRED"); assert.deepEqual(ctx.db.rows.get("clients/"+id),previous); const calls=ctx.auth.calls.length;ctx.auth.failAt="";await reject(()=>createUser({...ctx,operationId:"retry"},id,{email:"qa@example.test"}),409,"identity_locked",true);assert.equal(ctx.auth.calls.length,calls);
});

test("an uncertain Auth create does not grant claims, delete or recreate the resulting user",async()=>{
  const ctx=fakeContext();const id=await account(ctx);const original=ctx.auth.createUser.bind(ctx.auth);ctx.auth.createUser=async(data:any)=>{await original(data);throw new Error("Provider timeout fixture-provider-secret");};
  await reject(()=>createUser(ctx,id,{email:"qa@example.test"}),503,"identity_recovery_required",true);assert.ok(ctx.auth.users.has(id));assert.ok(!ctx.auth.calls.includes("setCustomUserClaims"));assert.ok(!ctx.auth.calls.includes("generatePasswordResetLink"));const size=ctx.auth.users.size;await reject(()=>createUser({...ctx,operationId:"retry"},id,{email:"qa@example.test"}),409,"identity_locked",true);assert.equal(ctx.auth.users.size,size);
});

test("Firestore failure after Auth creation cannot leak a success or mutate other client fields",async()=>{
  const ctx=fakeContext();const id=await account(ctx);const original=ctx.db.runTransaction.bind(ctx.db);const before=structuredClone(ctx.db.rows.get("clients/"+id));ctx.db.runTransaction=(callback:any)=>original((transaction:any)=>callback(new Proxy(transaction,{get(target,key){if(key!=="set")return target[key];return(ref:any,data:any,options:any)=>{if(ref.path==="clients/"+id&&data.email)throw new Error("Provider failure qa@example.test fixture-provider-secret");return target.set(ref,data,options);};}})));
  await reject(()=>createUser(ctx,id,{email:"qa@example.test"}),503,"identity_recovery_required",true);assert.deepEqual(ctx.db.rows.get("clients/"+id),before);assert.equal(ctx.db.rows.get("bubble_identity_locks/"+id).state,"RECOVERY_REQUIRED");assert.equal(ctx.auth.users.size,1);assert.equal(ctx.auth.calls.filter((call:string)=>call==="createUser").length,1);
});

test("legacy allowlisted account updates only its existing storage email after NEW identity",async()=>{
  const ctx=fakeContext({db:new MemoryFirestore({"partners/legacy-account":{accountId:"legacy-account",email:"old@example.test",name:"LEGACY EXEMPLO",custom:["preserve"]}})});ctx.principal.accountIds=["legacy-account"];const previous=structuredClone(ctx.db.rows.get("partners/legacy-account"));await createUser(ctx,"legacy-account",{email:"new@example.test"});assert.deepEqual(ctx.db.rows.get("partners/legacy-account"),{...previous,email:"new@example.test"});assert.ok(!ctx.db.rows.has("clients/legacy-account"));
});

test("provider diagnostics and invalid portal configuration stay private and cause no identity write",async()=>{
  const ctx=fakeContext();const id=await account(ctx);ctx.portalBaseUrl="http://insecure.example.test";await reject(()=>createUser(ctx,id,{email:"qa@example.test"}),503,"portal_not_configured");assert.ok(!ctx.db.rows.has("bubble_identity_locks/"+id));assert.equal(ctx.auth.users.size,0);
  const other=fakeContext();other.auth.getUser=async()=>{throw new Error("PII example1@example.test fixture-provider-secret");};await reject(()=>createClient(other,body()),503,"client_service_unavailable");assert.equal(other.db.rows.size,0);
});
