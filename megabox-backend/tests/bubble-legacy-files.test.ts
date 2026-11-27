import test from "node:test";
import assert from "node:assert/strict";
import { assertLegacyBubbleFileAccess as access } from "../src/integrations/bubble/legacy-files";
import { addShipmentDocument, createShipment } from "../src/integrations/bubble/shipments";
import { BubbleError } from "../src/integrations/bubble/contracts";
import { fakeContext } from "./helpers/memory";

const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n");
const client = { uid: "account-demo", role: "client" }, seller = { uid: "seller-current", role: "seller" }, admin = { uid: "admin-demo", role: "admin" };
const managed = { ...client, bubbleManaged: true };
function fail(status: number) { return (error: any) => error instanceof BubbleError && error.status === status && !error.message.includes("integrations/") && !error.message.includes("account-demo"); }
async function fixture(environment: "test" | "production" = "production") {
  const ctx = fakeContext(); ctx.principal.environment = environment; ctx.principal.accountIds = [client.uid];
  await ctx.db.doc("clients/" + client.uid).set({ accountId: client.uid });
  await ctx.db.doc("clients/branch-demo").set({ accountId: client.uid, sellerId: seller.uid, branchName: "Filial fictícia" });
  await ctx.db.doc("shipment_statuses/transito").set({ name: "Em trânsito" });
  const result = await createShipment(ctx, { external_id: "delivery-001", account_id: client.uid, branch_id: "branch-demo", code: "ENV-001", eta: "2026-12-01", status: "Em trânsito" });
  await addShipmentDocument(ctx, result.data.id, { external_id: "NF-001", kind: "nf", name: "Nota fictícia.pdf", bytes: PDF });
  const shipment = (await ctx.db.doc("shipments/" + result.data.id).get()).data(), document = shipment.documents[0];
  return { ctx, shipmentId: result.data.id, path: document.path, document };
}

test("the actual production PDF service path is readable by current client, branch seller and admin", async () => {
  const { ctx, path } = await fixture();
  for (const user of [client, managed, seller, admin]) await access({ db: ctx.db }, user, path, "read");
});
test("all legacy roles are blocked from writing any generated integration object", async () => {
  const { ctx, path } = await fixture();
  for (const role of ["client", "seller", "admin", "unknown"]) await assert.rejects(access({ db: ctx.db }, { uid: "any-user", role }, path, "write"), fail(403));
  await assert.rejects(access({ db: ctx.db }, admin, "integrations/bubble/not-a-canonical-path", "write"), fail(403));
});
test("test-environment objects cannot be signed by production legacy users, including admin", async () => {
  const { ctx, path } = await fixture("test");
  for (const user of [client, seller, admin]) await assert.rejects(access({ db: ctx.db }, user, path, "read"), fail(403));
});
test("unmanaged old paths retain exact prior behavior without any database reads", async () => {
  let reads = 0; const db = { doc() { reads++; throw new Error("Must not read"); }, collection() { reads++; throw new Error("Must not query"); } };
  for (const user of [client, seller, admin, { uid: "unknown", role: "unknown" }]) for (const action of ["read", "write"] as const) for (const path of ["catalog/legacy.pdf", "shipments/old/docs/file.pdf", "client/another/file.png", "", null, { arbitrary: true }]) await access({ db }, user, path, action);
  assert.equal(reads, 0);
});
test("production namespace demands canonical hashes/IDs, linked reservation and exact current attachment", async () => {
  const { ctx, path, shipmentId, document } = await fixture();
  for (const bad of [path + "\n", path.replace("/production/", "/production//"), path.replace(".pdf", ".PDF"), path.replace("/production/", "/production/../"), path.replace(/\/[a-f0-9]{24}\//, "/" + "0".repeat(24) + "/")]) await assert.rejects(access({ db: ctx.db }, admin, bad, "read"), fail(404));
  const reservationPath = "bubble_document_uploads/" + document.id, saved = (await ctx.db.doc(reservationPath).get()).data();
  await ctx.db.doc(reservationPath).set({ state: "RECOVERY_REQUIRED" }, { merge: true }); await assert.rejects(access({ db: ctx.db }, admin, path, "read"), fail(404)); await ctx.db.doc(reservationPath).set(saved);
  await ctx.db.doc("shipments/" + shipmentId).set({ documents: [] }, { merge: true }); await assert.rejects(access({ db: ctx.db }, client, path, "read"), fail(404));
  await ctx.db.doc("shipments/" + shipmentId).set({ documents: [{ ...document, sha256: "0".repeat(64) }] }, { merge: true }); await assert.rejects(access({ db: ctx.db }, admin, path, "read"), fail(404));
  await ctx.db.doc("shipments/" + shipmentId).set({ documents: [document, document] }, { merge: true }); await assert.rejects(access({ db: ctx.db }, admin, path, "read"), fail(404));
});
test("another client/seller cannot use a guessed production path", async () => {
  const { ctx, path } = await fixture();
  await assert.rejects(access({ db: ctx.db }, { uid: "foreign", role: "client" }, path, "read"), fail(404));
  await assert.rejects(access({ db: ctx.db }, { uid: "foreign", role: "seller" }, path, "read"), fail(404));
});
test("changing the current branch seller immediately revokes old seller, independent of shipment/reservation seller", async () => {
  const { ctx, path } = await fixture(); await ctx.db.doc("clients/branch-demo").set({ sellerId: "seller-new" }, { merge: true });
  await assert.rejects(access({ db: ctx.db }, seller, path, "read"), fail(404)); await access({ db: ctx.db }, { uid: "seller-new", role: "seller" }, path, "read");
});
test("a legitimate full transfer revokes old account and authorizes the current parent, without rewriting old reservation", async () => {
  const { ctx, path, shipmentId, document } = await fixture();
  await ctx.db.doc("clients/new-account").set({ accountId: "new-account" }); await ctx.db.doc("clients/new-branch").set({ accountId: "new-account", sellerId: "new-seller" });
  await ctx.db.doc("shipments/" + shipmentId).set({ clientId: "new-branch", clientBranchId: "new-branch", clientAccountId: "new-account" }, { merge: true });
  await assert.rejects(access({ db: ctx.db }, client, path, "read"), fail(404)); await access({ db: ctx.db }, { uid: "new-account", role: "client" }, path, "read"); await access({ db: ctx.db }, admin, path, "read");
  assert.equal((await ctx.db.doc("bubble_document_uploads/" + document.id).get()).data().accountId, client.uid);
});
test("inconsistent parent assignment or a removed branch fails closed for every role", async () => {
  const { ctx, path } = await fixture(); await ctx.db.doc("clients/branch-demo").set({ accountId: "foreign-account" }, { merge: true });
  for (const user of [client, seller, admin]) await assert.rejects(access({ db: ctx.db }, user, path, "read"), fail(404));
  await ctx.db.doc("clients/branch-demo").delete(); await assert.rejects(access({ db: ctx.db }, admin, path, "read"), fail(404));
});
test("managed clients retain only canonical own namespaces without querying legacy data", async () => {
  let reads = 0; const db = { doc() { reads++; throw new Error("Unexpected read"); }, collection() { reads++; throw new Error("Unexpected query"); } };
  for (const path of ["client/account-demo/photo.png", "clients/account-demo/documents/file.pdf"]) for (const action of ["read", "write"] as const) await access({ db }, managed, path, action);
  assert.equal(reads, 0);
  for (const path of ["clients/account-demo/../foreign/file.pdf", "client/account-demo//file.pdf", "client/account-demo/file\\outside.pdf"]) await assert.rejects(access({ db }, managed, path, "write"), fail(403));
});
test("managed clients cannot read/overwrite random legacy data or forge an issue photo reference", async () => {
  const { ctx, shipmentId } = await fixture();
  const foreign = "admin/private-invoice.pdf"; await ctx.db.doc("shipments/" + shipmentId).set({ issuePhotos: [foreign], issueReports: [{ id: "issue", photos: [foreign] }] }, { merge: true });
  await assert.rejects(access({ db: ctx.db }, managed, foreign, "read"), fail(404)); await assert.rejects(access({ db: ctx.db }, managed, foreign, "write"), fail(403));
  await assert.rejects(access({ db: ctx.db }, managed, "catalog/foreign-customer.pdf", "read"), fail(404));
});
test("managed issue uploads preserve the existing portal namespace only for currently owned shipments", async () => {
  const { ctx, shipmentId } = await fixture(), issuePath = `shipments/${shipmentId}/issues/1764241200000-foto.png`;
  await access({ db: ctx.db }, managed, issuePath, "write");
  await assert.rejects(access({ db: ctx.db }, managed, `shipments/${shipmentId}/docs/foreign.pdf`, "write"), fail(403));
  await assert.rejects(access({ db: ctx.db }, managed, `shipments/${shipmentId}/issues/../photo.png`, "write"), fail(403));
  await ctx.db.doc("shipments/" + shipmentId).set({ issueReports: [{ photos: [issuePath] }] }, { merge: true }); await access({ db: ctx.db }, managed, issuePath, "read");
  await ctx.db.doc("clients/branch-demo").set({ accountId: "foreign-account" }, { merge: true }); await assert.rejects(access({ db: ctx.db }, managed, issuePath, "write"), fail(403)); await assert.rejects(access({ db: ctx.db }, managed, issuePath, "read"), fail(404));
});
test("staff-only exact shipment photos/documents and general documents remain readable to their managed owner", async () => {
  const { ctx, shipmentId } = await fixture(), photo = "seller/trusted/photo.jpg", general = "seller/trusted/general.pdf";
  await ctx.db.doc("shipments/" + shipmentId).set({ photos: [photo] }, { merge: true }); await access({ db: ctx.db }, managed, photo, "read");
  await ctx.db.doc("documents/general-one").set({ clientId: client.uid, storagePath: general }); await access({ db: ctx.db }, managed, general, "read");
  await ctx.db.doc("documents/general-two").set({ accountId: client.uid, clientId: "branch-demo", path: "legacy/branch-document.pdf" }); await access({ db: ctx.db }, managed, "legacy/branch-document.pdf", "read");
  await ctx.db.doc("clients/branch-demo").set({ accountId: "foreign-account" }, { merge: true }); await assert.rejects(access({ db: ctx.db }, managed, "legacy/branch-document.pdf", "read"), fail(404));
});
test("managed read scans are bounded and fail closed rather than relying on a partial result", async () => {
  const { ctx } = await fixture(); for (let index = 0; index < 1001; index++) await ctx.db.doc("shipments/bounded-" + index).set({ clientAccountId: client.uid, clientBranchId: "branch-demo", documents: [] });
  await assert.rejects(access({ db: ctx.db }, managed, "legacy/not-found.pdf", "read"), fail(404));
});
