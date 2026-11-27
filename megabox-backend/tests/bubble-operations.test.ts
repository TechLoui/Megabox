import test from "node:test";
import assert from "node:assert/strict";
import { performOperation, inspectOperation } from "../src/integrations/bubble/operations";
import { BubbleError } from "../src/integrations/bubble/contracts";
import { fakeContext } from "./helpers/memory";

const secret = Buffer.alloc(32, 7), limits = { perMinute: 60, daily: 200, dailyBytes: 1000 };
test("durable replay freezes exact result, hides secrets at rest and never re-executes", async () => {
  const ctx = fakeContext(); let calls = 0;
  const action = async () => { calls++; return { status: 201, data: { uid: "fictional", initial_password: "sensitive-fictional-password", password_setup_link: "https://auth.example.test/private-code" } }; };
  const first = await performOperation(ctx, "POST", "/clients/fictional/users", { email: "qa@example.test" }, "operation-key-001", "users", 0, secret, limits, action);
  const replay = await performOperation(ctx, "POST", "/clients/fictional/users", { email: "qa@example.test" }, "operation-key-001", "users", 0, secret, limits, action);
  assert.equal(calls, 1); assert.equal(first.data.initial_password, replay.data.initial_password); assert.equal(replay.data.idempotency_replayed, true);
  const stored = JSON.stringify([...ctx.db.rows]); assert.ok(!stored.includes("sensitive-fictional-password") && !stored.includes("private-code"));
  const inspected = await inspectOperation(ctx, first.data.operation_id); assert.equal(inspected.data.result.initial_password, null); assert.equal(inspected.data.result.password_setup_link, null);
  const late = { ...ctx, now: () => "2026-11-27T12:16:00.000Z" };
  const expired = await performOperation(late, "POST", "/clients/fictional/users", { email: "qa@example.test" }, "operation-key-001", "users", 0, secret, limits, action);
  assert.equal(expired.data.initial_password, null); assert.equal(expired.data.credentials_replay_expired, true); assert.equal(calls, 1);
});
test("same idempotency key with different body or route is a conflict", async () => {
  const ctx = fakeContext(), action = async () => ({ status: 201, data: { id: "fixture" } });
  await performOperation(ctx, "POST", "/clients", { a: 1, b: 2 }, "operation-key-002", "clients", 0, secret, limits, action);
  const reorder = await performOperation(ctx, "POST", "/clients", { b: 2, a: 1 }, "operation-key-002", "clients", 0, secret, limits, action); assert.equal(reorder.data.idempotency_replayed, true);
  for (const [route, body] of [["/clients", { a: 2, b: 2 }], ["/other", { a: 1, b: 2 }]] as const) await assert.rejects(performOperation(ctx, "POST", route, body, "operation-key-002", "clients", 0, secret, limits, action), (error: any) => error.code === "idempotency_conflict");
});
test("concurrent duplicate can execute only one external operation", async () => {
  const ctx = fakeContext(); let release!: () => void, entered!: () => void, calls = 0;
  const started = new Promise<void>(resolve => entered = resolve), held = new Promise<void>(resolve => release = resolve);
  const action = async () => { calls++; entered(); await held; return { status: 201, data: { id: "one" } }; };
  const first = performOperation(ctx, "POST", "/users", {}, "operation-key-003", "users", 0, secret, limits, action); await started;
  await assert.rejects(performOperation(ctx, "POST", "/users", {}, "operation-key-003", "users", 0, secret, limits, action), (error: any) => error.code === "operation_in_progress");
  release(); await first; assert.equal(calls, 1);
});
test("uncertain provider failures stay quarantined and never auto-retry", async () => {
  const ctx = fakeContext(); let calls = 0;
  const action = async () => { calls++; throw new Error("provider secret token=DO_NOT_EXPOSE"); };
  await assert.rejects(performOperation(ctx, "POST", "/users", {}, "operation-key-004", "users", 0, secret, limits, action), (error: any) => error.recoveryRequired && !error.message.includes("DO_NOT_EXPOSE"));
  await assert.rejects(performOperation(ctx, "POST", "/users", {}, "operation-key-004", "users", 0, secret, limits, action), (error: any) => error.code === "operation_recovery_required"); assert.equal(calls, 1);
});
test("known validation failure is stored and replays without invoking handler", async () => {
  const ctx = fakeContext(); let calls = 0; const action = async () => { calls++; throw new BubbleError("invalid_field", "Revise os dados."); };
  for (let i = 0; i < 2; i++) await assert.rejects(performOperation(ctx, "POST", "/clients", {}, "operation-key-005", "clients", 0, secret, limits, action), (error: any) => error.code === "invalid_field"); assert.equal(calls, 1);
});
test("daily count and byte reservations are atomic across concurrent requests", async () => {
  const ctx = fakeContext(), action = async () => ({ status: 201, data: { ok: true } });
  const results = await Promise.allSettled([1, 2].map(index => performOperation(ctx, "POST", "/documents", { index }, "operation-key-00" + index, "documents", 6, secret, { ...limits, dailyBytes: 10 }, action)));
  assert.equal(results.filter(result => result.status === "fulfilled").length, 1); assert.equal(results.filter(result => result.status === "rejected" && result.reason.status === 429).length, 1);
  assert.equal([...ctx.db.rows.values()].filter((value: any) => value.category === "documents").length, 1);
});
test("records and ciphertext cannot be read across environment, namespace or capability", async () => {
  const ctx = fakeContext(), result = await performOperation(ctx, "POST", "/users", {}, "operation-key-007", "users", 0, secret, limits, async () => ({ status: 201, data: { initial_password: "test-only" } }));
  const other = { ...ctx, principal: { ...ctx.principal, environment: "production" as const } };
  await assert.rejects(inspectOperation(other, result.data.operation_id), (error: any) => error.status === 404);
  await assert.rejects(inspectOperation({ ...ctx, principal: { ...ctx.principal, capabilities: ["shipments:read"] } }, result.data.operation_id), (error: any) => error.status === 403);
  const ref = ctx.db.doc("bubble_operations/" + result.data.operation_id), row = (await ref.get()).data(); row.result.tag = Buffer.alloc(16).toString("base64"); await ref.set(row);
  await assert.rejects(performOperation(ctx, "POST", "/users", {}, "operation-key-007", "users", 0, secret, limits, async () => ({ status: 201, data: {} })), (error: any) => error.code === "operation_recovery_required");
});
test("removing an existing account grant revokes cached credentials and journal data", async () => {
  const ctx = fakeContext(); ctx.principal.accountIds = ["legacy-approved"];
  await ctx.db.doc("clients/legacy-approved").set({ accountId: "legacy-approved", company: "Fictional approved account" });
  const action = async () => ({ status: 201, data: { account_id: "legacy-approved", login_email: "fixture@example.test", initial_password: "fixture-password" } });
  const completed = await performOperation(ctx, "POST", "/clients/legacy-approved/users", {}, "operation-key-revoked", "users", 0, secret, limits, action);
  const revoked = { ...ctx, principal: { ...ctx.principal, accountIds: [] } };
  await assert.rejects(inspectOperation(revoked, completed.data.operation_id), (error: any) => error.status === 404);
  await assert.rejects(performOperation(revoked, "POST", "/clients/legacy-approved/users", {}, "operation-key-revoked", "users", 0, secret, limits, action), (error: any) => error.status === 404);
});
