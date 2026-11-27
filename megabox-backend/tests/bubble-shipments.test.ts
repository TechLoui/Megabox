import test from "node:test";
import assert from "node:assert/strict";
import { addShipmentDocument, createShipment, getShipment, listStatuses, updateShipment } from "../src/integrations/bubble/shipments";
import { BubbleContext, BubbleError, source } from "../src/integrations/bubble/contracts";
import { fakeContext, MemoryBucket, MemoryFirestore } from "./helpers/memory";

const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n");
const PDF_TWO = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Title (Outro documento ficticio) >>\nendobj\n%%EOF\n");
const payload = () => ({ external_id: "delivery-source-001", account_id: "account-demo", branch_id: "branch-demo", code: "ENV-001", order_number: "PED-001", invoice_number: "NF-001", invoice_date: "2026-11-25", eta: "2026-12-01", status: "Em trânsito", description: "Paletes de exemplo" });
async function context(): Promise<BubbleContext> {
  const ctx = fakeContext(); ctx.principal.accountIds = ["account-demo"];
  await ctx.db.doc("clients/account-demo").set({ accountId: "account-demo", isMainBranch: true, sellerId: "seller-main", name: "Conta fictícia" });
  await ctx.db.doc("clients/branch-demo").set({ accountId: "account-demo", isMainBranch: false, sellerId: "seller-branch", branchName: "Filial fictícia", cnpj: "11111111000111" });
  await ctx.db.doc("shipment_statuses/em-transito").set({ name: "Em trânsito", isInitial: true, color: "#730790" });
  await ctx.db.doc("shipment_statuses/entregue").set({ name: "Entregue", isFinal: true }); return ctx;
}
async function shipment(ctx: BubbleContext): Promise<string> { return (await createShipment(ctx, payload())).data.id; }
const bytes = (external_id = "document-001", kind = "nf", content = PDF, name = "Nota fiscal.pdf") => ({ external_id, kind, name, bytes: content });
function error(code: string, status?: number, recovery?: boolean) {
  return (value: any) => { assert.ok(value instanceof BubbleError); assert.equal(value.code, code); if (status !== undefined) assert.equal(value.status, status); if (recovery !== undefined) assert.equal(value.recoveryRequired, recovery); return true; };
}
function stored(ctx: BubbleContext, id: string) { return (ctx.db as MemoryFirestore).rows.get("shipments/" + id); }
function reservations(ctx: BubbleContext) { return [...(ctx.db as MemoryFirestore).rows.entries()].filter(([path]) => path.startsWith("bubble_document_uploads/")).map(([, row]) => row); }

test("new shipment preserves portal fields, explicit branch seller and structured order/NF dates", async () => {
  const ctx = await context(), result = await createShipment(ctx, payload()), record = stored(ctx, result.data.id);
  assert.equal(result.status, 201); assert.equal(result.data.version, 1); assert.match(result.data.revision, /^[a-f0-9]{64}$/);
  assert.equal(record.clientId, "branch-demo"); assert.equal(record.clientBranchId, "branch-demo"); assert.equal(record.clientAccountId, "account-demo"); assert.equal(record.clientBranchName, "Filial fictícia");
  assert.equal(record.sellerId, "seller-branch"); assert.equal(record.eta, "01/12/2026"); assert.equal(record.orderNumber, "PED-001"); assert.equal(record.invoiceNumber, "NF-001"); assert.equal(record.invoiceDate, "2026-11-25");
  assert.match(record.description, /Pedido: PED-001/); assert.match(record.description, /NF: NF-001/); assert.match(record.description, /25\/11\/2026/);
  assert.deepEqual(record.photos, []); assert.deepEqual(record.documents, []); assert.deepEqual(record.issueReports, []); assert.deepEqual(record.integrationSource, source(ctx));
  const loaded = await getShipment(ctx, result.data.id); assert.equal(loaded.data.eta, "2026-12-01"); assert.equal(loaded.data.revision, result.data.revision); assert.equal(loaded.data.order_number, "PED-001");
});
test("external shipment IDs are deterministic per integration/environment and conflict on different creation content", async () => {
  const ctx = await context(), first = await createShipment(ctx, payload()), replay = await createShipment(ctx, payload());
  assert.equal(replay.status, 200); assert.equal(replay.data.id, first.data.id); assert.equal(replay.data.replayed, true); assert.equal([...ctx.db.rows.keys()].filter((key: string) => key.startsWith("shipments/")).length, 1);
  await assert.rejects(createShipment(ctx, { ...payload(), code: "OTHER" }), error("external_id_conflict", 409));
});
test("scope, account/branch consistency, exact configured status and forbidden ownership fields are enforced before writes", async () => {
  const ctx = await context();
  await assert.rejects(createShipment(ctx, { ...payload(), account_id: "foreign-account" }), error("not_found", 404));
  await assert.rejects(createShipment(ctx, { ...payload(), status: "em transito" }), error("invalid_status", 422));
  await assert.rejects(createShipment(ctx, { ...payload(), sellerId: "forged-seller" }), error("invalid_input"));
  await assert.rejects(createShipment(ctx, { ...payload(), eta: "2026-02-30" }), error("invalid_input"));
  assert.equal([...ctx.db.rows.keys()].filter((key: string) => key.startsWith("shipments/")).length, 0);
});
test("status listing uses native document id and exposes configured initial/final flags", async () => {
  const ctx = await context(); await ctx.db.doc("shipment_statuses/entregue").set({ id: "not-the-document-id", name: "Entregue", isFinal: true });
  const result = await listStatuses(ctx); assert.equal(result.data.items.length, 2); assert.equal(result.data.items.find((item: any) => item.is_final).id, "entregue");
  ctx.principal.capabilities = []; await assert.rejects(listStatuses(ctx), error("forbidden", 403));
});
test("version and full record revision protect updates including legacy admin changes", async () => {
  const ctx = await context(), id = await shipment(ctx), current = (await getShipment(ctx, id)).data;
  const changed = await updateShipment(ctx, id, { expected_version: current.version, expected_revision: current.revision, status: "Entregue", description: "Descrição corrigida" });
  assert.equal(changed.data.version, 2); assert.equal(stored(ctx, id).status, "Entregue"); assert.equal(stored(ctx, id).sellerId, "seller-branch");
  assert.equal(stored(ctx, id).clientBranchId, "branch-demo"); assert.match(stored(ctx, id).description, /Descrição corrigida\nPedido: PED-001/);
  await assert.rejects(updateShipment(ctx, id, { expected_version: 1, expected_revision: current.revision, code: "STALE" }), error("version_conflict", 409));
  const before = (await getShipment(ctx, id)).data; await ctx.db.doc("shipments/" + id).set({ notesFromLegacyAdmin: "Edição concorrente fora da integração" }, { merge: true });
  await assert.rejects(updateShipment(ctx, id, { expected_version: before.version, expected_revision: before.revision, code: "DO-NOT-OVERWRITE" }), error("revision_conflict", 409));
  assert.equal(stored(ctx, id).code, "ENV-001"); assert.equal(stored(ctx, id).notesFromLegacyAdmin, "Edição concorrente fora da integração");
});
test("legacy records read as version0, retain extras, and require both guards to update", async () => {
  const ctx = await context(); await ctx.db.doc("shipments/legacy-doc").set({ clientId: "branch-demo", code: "LEGACY", eta: "25/12/2026", createdAt: new Date("2020-01-01T00:00:00Z"), photos: ["legacy/photo.jpg"], documents: [], customLegacy: { preserved: true } });
  const loaded = await getShipment(ctx, "legacy-doc"); assert.equal(loaded.data.version, 0); assert.equal(loaded.data.eta, "2026-12-25"); assert.equal(loaded.data.created_at, "2020-01-01T00:00:00.000Z");
  await assert.rejects(updateShipment(ctx, "legacy-doc", { expected_version: 0, code: "NO-REVISION" }), error("expected_revision_required", 422));
  await updateShipment(ctx, "legacy-doc", { expected_version: 0, expected_revision: loaded.data.revision, code: "LEGACY-UPDATED" });
  assert.deepEqual(stored(ctx, "legacy-doc").customLegacy, { preserved: true }); assert.deepEqual(stored(ctx, "legacy-doc").photos, ["legacy/photo.jpg"]); assert.equal(stored(ctx, "legacy-doc").version, 1); assert.equal(stored(ctx, "legacy-doc").integrationSource, undefined);
});
test("keys cannot read or update another integration/environment or branch assignment", async () => {
  const ctx = await context(), id = await shipment(ctx), foreign = fakeContext({ db: ctx.db, bucket: ctx.bucket }); foreign.principal.integrationId = "foreign";
  await assert.rejects(getShipment(foreign, id), error("not_found", 404));
  const crossEnvironment = fakeContext({ db: ctx.db, bucket: ctx.bucket }); crossEnvironment.principal.environment = "production"; crossEnvironment.principal.accountIds = ["account-demo"];
  await assert.rejects(getShipment(crossEnvironment, id), error("not_found", 404));
  const revision = (await getShipment(ctx, id)).data.revision;
  await assert.rejects(updateShipment(ctx, id, { expected_version: 1, expected_revision: revision, branch_id: "foreign" }), error("invalid_input"));
  ctx.principal.capabilities = []; await assert.rejects(getShipment(ctx, id), error("forbidden", 403)); await assert.rejects(createShipment(ctx, payload()), error("forbidden", 403));
});
test("a child origin marker cannot retain integration access after an administrator transfers the current parent", async () => {
  const ctx = await context(), id = await shipment(ctx), old = (await getShipment(ctx, id)).data;
  await ctx.db.doc("clients/foreign-account").set({ accountId: "foreign-account", sellerId: "foreign-seller" });
  await ctx.db.doc("clients/foreign-branch").set({ accountId: "foreign-account", sellerId: "foreign-seller" });
  await ctx.db.doc("shipments/" + id).set({ clientId: "foreign-branch", clientBranchId: "foreign-branch", clientAccountId: "foreign-account" }, { merge: true });
  assert.equal(stored(ctx, id).integrationSource.integrationId, ctx.principal.integrationId);
  await assert.rejects(getShipment(ctx, id), error("not_found", 404));
  await assert.rejects(updateShipment(ctx, id, { expected_version: old.version, expected_revision: old.revision, code: "UNAUTHORIZED" }), error("not_found", 404));
  await assert.rejects(addShipmentDocument(ctx, id, bytes()), error("not_found", 404)); assert.equal(ctx.bucket.saves, 0);
});
test("PDF upload reserves, stores immutable exact bytes and appends native portal metadata without losing existing data", async () => {
  const ctx = await context(), id = await shipment(ctx); await ctx.db.doc("shipments/" + id).set({ photos: ["old.jpg"], documents: [{ name: "Anterior.pdf", path: "old/previous.pdf", size: 42, unknownLegacy: true }] }, { merge: true });
  const result = await addShipmentDocument(ctx, id, bytes()), record = stored(ctx, id), bucket = ctx.bucket as MemoryBucket;
  assert.equal(result.status, 201); assert.equal(result.data.version, 2); assert.equal(record.documents.length, 2); assert.equal(record.documents[0].unknownLegacy, true); assert.deepEqual(record.photos, ["old.jpg"]);
  const added = record.documents[1]; assert.equal(added.documentType, "nf"); assert.equal(added.contentType, "application/pdf"); assert.equal(added.size, PDF.length); assert.match(added.sha256, /^[a-f0-9]{64}$/); assert.equal(added.uploadedAt, ctx.now()); assert.match(added.path, /^integrations\/bubble\/test\//);
  assert.deepEqual(bucket.objects.get(added.path)?.bytes, PDF); assert.equal(bucket.saves, 1); assert.equal(reservations(ctx)[0].state, "LINKED");
  const budget = [...ctx.db.rows.entries()].find(([path]: [string, any]) => path.startsWith("bubble_shipment_document_budgets/"))?.[1]; assert.deepEqual(budget.pending, {});
  assert.equal(result.data.document.external_id, "document-001"); assert.equal(result.data.document.kind, "nf"); assert.equal(result.data.document.path, undefined); assert.equal(JSON.stringify(result.data).includes(bucket.name), false);
});
test("same document replay never duplicates, overwrites or increments version; conflicting bytes/name/kind fail", async () => {
  const ctx = await context(), id = await shipment(ctx), first = await addShipmentDocument(ctx, id, bytes()), replay = await addShipmentDocument({ ...ctx, operationId: "different-op" }, id, bytes());
  assert.equal(replay.status, 200); assert.equal(replay.data.replayed, true); assert.equal(replay.data.document.id, first.data.document.id); assert.equal(stored(ctx, id).version, 2); assert.equal(stored(ctx, id).documents.length, 1); assert.equal(ctx.bucket.saves, 1);
  for (const body of [bytes("document-001", "nf", PDF_TWO), bytes("document-001", "boleto"), bytes("document-001", "nf", PDF, "Outro.pdf")]) await assert.rejects(addShipmentDocument(ctx, id, body), error("external_id_conflict", 409));
  const next = await addShipmentDocument({ ...ctx, operationId: "boleto-op" }, id, bytes("boleto-001", "boleto")); assert.equal(next.status, 201); assert.equal(stored(ctx, id).documents.length, 2);
});
test("the server freezes the validated Buffer before asynchronous reservation", async () => {
  const ctx = await context(), id = await shipment(ctx), requestBytes = Buffer.from(PDF), original = ctx.db.runTransaction.bind(ctx.db); let first = true;
  ctx.db.runTransaction = async (callback: any) => { const result = await original(callback); if (first) { first = false; requestBytes.fill(65); } return result; };
  const result = await addShipmentDocument(ctx, id, bytes("frozen-request", "nf", requestBytes));
  assert.equal(result.status, 201); assert.notDeepEqual(requestBytes, PDF); assert.deepEqual([...ctx.bucket.objects.values()][0].bytes, PDF);
});
test("existing identical storage object is reused after precondition412 while conflicting object is never overwritten", async () => {
  for (const conflicting of [false, true]) {
    const ctx = await context(), id = await shipment(ctx), bucket = ctx.bucket as MemoryBucket, baseFile = bucket.file.bind(bucket);
    bucket.file = (path: string) => { const file = baseFile(path); return { ...file, save: async (content: Buffer, options: any) => { bucket.objects.set(path, { bytes: conflicting ? PDF_TWO : Buffer.from(content), metadata: { ...options.metadata, metadata: { sha256: conflicting ? "wrong-hash" : options.metadata.metadata.sha256 }, size: String(conflicting ? PDF_TWO.length : content.length), generation: "existing" } }); return file.save(content, options); } }; };
    if (conflicting) { await assert.rejects(addShipmentDocument(ctx, id, bytes()), error("document_storage_conflict", 409, true)); assert.equal(stored(ctx, id).documents.length, 0); assert.deepEqual([...bucket.objects.values()][0].bytes, PDF_TWO); }
    else { const result = await addShipmentDocument(ctx, id, bytes()); assert.equal(result.status, 201); assert.equal(stored(ctx, id).documents.length, 1); assert.deepEqual([...bucket.objects.values()][0].bytes, PDF); }
  }
});
test("failed or uncertain storage keeps a recovery reservation and never retries blindly", async () => {
  const ctx = await context(), id = await shipment(ctx), bucket = ctx.bucket as MemoryBucket; bucket.failAt = "save";
  await assert.rejects(addShipmentDocument(ctx, id, bytes()), error("storage_unconfirmed", 503, true)); assert.equal(stored(ctx, id).documents.length, 0); assert.equal(stored(ctx, id).version, 1); assert.equal(reservations(ctx)[0].state, "RECOVERY_REQUIRED");
  const attempts = bucket.saves; bucket.failAt = "";
  await assert.rejects(addShipmentDocument({ ...ctx, operationId: "new-op" }, id, bytes()), error("document_recovery_required", 503, true)); assert.equal(bucket.saves, attempts);
});
test("uploaded but unlinked storage is preserved for review on final Firestore failure", async () => {
  const ctx = await context(), id = await shipment(ctx), original = ctx.db.runTransaction.bind(ctx.db); let transactions = 0;
  ctx.db.runTransaction = (callback: any) => { transactions++; if (transactions === 2) return Promise.reject(new Error("Synthetic finalization failure")); return original(callback); };
  await assert.rejects(addShipmentDocument(ctx, id, bytes()), error("document_finalize_pending", 503, true)); assert.equal(ctx.bucket.objects.size, 1); assert.equal(stored(ctx, id).documents.length, 0); assert.equal(reservations(ctx)[0].recoveryPhase, "UPLOADED_NOT_LINKED");
});
test("current ownership is checked again after storage, preventing association to a reassigned branch", async () => {
  const ctx = await context(), id = await shipment(ctx), baseFile = ctx.bucket.file.bind(ctx.bucket);
  ctx.bucket.file = (path: string) => { const file = baseFile(path); return { ...file, save: async (content: Buffer, options: any) => { await file.save(content, options); await ctx.db.doc("clients/branch-demo").set({ accountId: "foreign-account" }, { merge: true }); } }; };
  await assert.rejects(addShipmentDocument(ctx, id, bytes()), error("document_finalize_pending", 503, true)); assert.equal(stored(ctx, id).documents.length, 0); assert.equal(ctx.bucket.objects.size, 1);
});
test("document count/byte budgets include concurrent reservations and preserve all prior documents", async () => {
  const ctx = await context(), id = await shipment(ctx), legacy = Array.from({ length: 19 }, (_, index) => ({ name: `Original-${index}.pdf`, path: `legacy/${index}.pdf`, size: 1 }));
  await ctx.db.doc("shipments/" + id).set({ documents: legacy }, { merge: true });
  const results = await Promise.allSettled([addShipmentDocument({ ...ctx, operationId: "parallel-a" }, id, bytes("parallel-a")), addShipmentDocument({ ...ctx, operationId: "parallel-b" }, id, bytes("parallel-b"))]);
  assert.equal(results.filter((row) => row.status === "fulfilled").length, 1); const failure: any = results.find((row) => row.status === "rejected"); assert.equal(failure.reason.code, "document_limit");
  assert.equal(stored(ctx, id).documents.length, 20); assert.deepEqual(stored(ctx, id).documents.slice(0, 19), legacy); assert.equal(ctx.bucket.saves, 1);
  const other = await context(), otherId = await shipment(other); await other.db.doc("shipments/" + otherId).set({ documents: Array.from({ length: 10 }, () => ({ size: 5 * 1024 * 1024, name: "Existing.pdf" })) }, { merge: true });
  await assert.rejects(addShipmentDocument(other, otherId, bytes()), error("document_limit", 409)); assert.equal(other.bucket.saves, 0);
});
test("legacy attachments without size block additional bytes, but remain fully readable and untouched", async () => {
  const ctx = await context(), id = await shipment(ctx), documents = [{ filename: "Legado.pdf", storagePath: "legacy/file.pdf", extra: "keep" }]; await ctx.db.doc("shipments/" + id).set({ documents }, { merge: true });
  const loaded = await getShipment(ctx, id); assert.equal(loaded.data.documents[0].name, "Legado.pdf"); await assert.rejects(addShipmentDocument(ctx, id, bytes()), error("legacy_document_size_unknown", 409));
  assert.deepEqual(stored(ctx, id).documents, documents); assert.equal(ctx.bucket.saves, 0);
});
test("binary envelope, PDF size/type, capabilities and prototype/getter attacks are rejected before reservation/storage", async () => {
  const ctx = await context(), id = await shipment(ctx);
  for (const [value, expectedStatus] of [[bytes("bad-kind", "invoice"), 422], [bytes("not-pdf", "nf", Buffer.from("<html>not a PDF</html>")), 415], [bytes("too-big", "nf", Buffer.alloc(5 * 1024 * 1024 + 1)), 413], [{ ...bytes(), path: "outside/object.pdf" }, 422]] as const) await assert.rejects(addShipmentDocument(ctx, id, value), (failure: any) => failure instanceof BubbleError && failure.status === expectedStatus);
  let getterCalled = false; const attack = { ...bytes() }; Object.defineProperty(attack, "bytes", { get() { getterCalled = true; return PDF; }, enumerable: true }); await assert.rejects(addShipmentDocument(ctx, id, attack), error("invalid_input")); assert.equal(getterCalled, false);
  assert.equal(ctx.bucket.saves, 0); assert.equal(reservations(ctx).length, 0); ctx.principal.capabilities = ["shipments:write"];
  await assert.rejects(addShipmentDocument(ctx, id, bytes()), error("forbidden", 403));
});
