import { BubbleContext, BubbleError, BubbleResult, branchRecord, clientRecord, capability, digest, docData, entityId, source, recordRevision } from "./contracts";
import { object, text, identifier, date, pdf } from "./validation";

const MAX_DOCUMENTS = 20;
const MAX_DOCUMENT_BYTES = 50 * 1024 * 1024;
const CREATE_FIELDS = ["external_id", "account_id", "branch_id", "code", "order_number", "invoice_number", "invoice_date", "eta", "status", "description"];
const UPDATE_FIELDS = ["expected_version", "expected_revision", "code", "order_number", "invoice_number", "invoice_date", "eta", "status", "description"];
type Row = Record<string, any>;
type ScopedShipment = { record: Row; accountId: string; branchId: string };

function version(record: Row): number {
  if (record.version === undefined) return 0;
  if (!Number.isSafeInteger(record.version) || record.version < 0 || record.version >= Number.MAX_SAFE_INTEGER) throw new BubbleError("invalid_version", "O registro precisa de revisão de versão.", 409);
  return record.version;
}
const optionalDate = (value: unknown, field: string) => value === undefined || value === "" ? "" : date(value, field);
const legacyEta = (value: string) => value.slice(8, 10) + "/" + value.slice(5, 7) + "/" + value.slice(0, 4);
function machineDate(value: unknown): string {
  if (typeof value !== "string") return "";
  const normalized = /^\d{2}\/\d{2}\/\d{4}$/.test(value) ? value.slice(6) + "-" + value.slice(3, 5) + "-" + value.slice(0, 2) : value;
  try { return date(normalized, "data"); } catch { return ""; }
}
function timestamp(value: unknown): string {
  if (typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString();
  if (value && typeof (value as any).toDate === "function") return (value as any).toDate().toISOString();
  return "";
}
function description(base: string, order: string, invoice: string, invoiceDate: string): string {
  return [base, order ? "Pedido: " + order : "", invoice ? "NF: " + invoice : "", invoiceDate ? "Data da NF: " + legacyEta(invoiceDate) : ""].filter(Boolean).join("\n");
}
function nativeDocuments(record: Row): any[] {
  if (record.documents === undefined) return [];
  if (!Array.isArray(record.documents)) throw new BubbleError("invalid_documents", "Os anexos existentes precisam de revisão.", 409);
  return record.documents;
}
function documentBytes(documents: any[]): number {
  let total = 0;
  for (const item of documents) {
    const raw = item && typeof item === "object" ? item.size ?? item.size_bytes : undefined;
    const size = typeof raw === "number" ? raw : typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isSafeInteger(size) || size <= 0) throw new BubbleError("legacy_document_size_unknown", "Confira o tamanho dos anexos existentes antes de adicionar outro PDF.", 409);
    total += size;
    if (!Number.isSafeInteger(total)) throw new BubbleError("invalid_documents", "Os anexos existentes precisam de revisão.", 409);
  }
  return total;
}
function documentDto(item: any): Row {
  if (!item || typeof item !== "object") return { name: typeof item === "string" ? item.split("/").pop() : "Documento legado", legacy: true };
  return {
    id: typeof item.id === "string" ? item.id : "", external_id: typeof item.externalId === "string" ? item.externalId : "",
    kind: typeof item.documentType === "string" ? item.documentType : "", name: item.name ?? item.filename ?? "Documento",
    content_type: item.contentType ?? "", size_bytes: item.size ?? item.size_bytes ?? null,
    sha256: item.sha256 ?? "", uploaded_at: timestamp(item.uploadedAt),
  };
}
function shipmentDto(id: string, row: Row, accountId: string, branchId: string): Row {
  return {
    id, external_id: typeof row.externalId === "string" ? row.externalId : "", account_id: accountId, branch_id: branchId,
    code: row.code ?? "", order_number: row.orderNumber ?? "", invoice_number: row.invoiceNumber ?? "", invoice_date: machineDate(row.invoiceDate),
    eta: machineDate(row.eta), eta_original: typeof row.eta === "string" ? row.eta : "", status: row.status ?? "", description: row.description ?? "",
    version: version(row), revision: recordRevision({ ...row, id }), documents: nativeDocuments(row).map(documentDto), created_at: timestamp(row.createdAt), updated_at: timestamp(row.updatedAt), confirmed_at: timestamp(row.confirmedAt),
  };
}
async function scopedShipment(ctx: BubbleContext, shipmentId: string, transaction?: any): Promise<ScopedShipment> {
  const ref = ctx.db.doc("shipments/" + shipmentId);
  const record = docData(await (transaction ? transaction.get(ref) : ref.get()));
  if (!record) throw new BubbleError("not_found", "Envio não encontrado neste escopo.", 404);
  const branchId = typeof record.clientBranchId === "string" && record.clientBranchId ? record.clientBranchId : record.clientId;
  if (typeof branchId !== "string" || !branchId) throw new BubbleError("not_found", "O vínculo deste envio precisa ser conferido.", 404);
  identifier(branchId, "filial");
  const branch = await clientRecord(ctx, branchId, transaction);
  const actualAccount = branch ? branch.accountId || branch.uid || branch.id : branchId;
  const accountId = typeof record.clientAccountId === "string" && record.clientAccountId ? record.clientAccountId : actualAccount;
  if (typeof accountId !== "string" || actualAccount !== accountId || record.integrationSource?.system === "bubble" && record.integrationSource.environment !== ctx.principal.environment || branch?.integrationSource?.system === "bubble" && branch.integrationSource.environment !== ctx.principal.environment) throw new BubbleError("not_found", "Envio não encontrado neste escopo.", 404);
  // A child marker cannot retain access after an administrator transfers its
  // account/branch. Authorize the current parent, not only the child's origin.
  await branchRecord(ctx, accountId, branchId, transaction);
  return { record, branchId, accountId };
}
async function configuredStatus(ctx: BubbleContext, name: string, transaction?: any): Promise<void> {
  const query = ctx.db.collection("shipment_statuses").where("name", "==", name).limit(1);
  const result = await (transaction ? transaction.get(query) : query.get());
  if (result.empty || !result.docs?.length) throw new BubbleError("invalid_status", "Use o nome exato de um status cadastrado de envio.", 422);
}

export async function createShipment(ctx: BubbleContext, input: unknown): Promise<BubbleResult> {
  capability(ctx, "shipments:write"); const body = object(input, CREATE_FIELDS);
  const normalized = {
    external_id: identifier(body.external_id, "external_id"), account_id: identifier(body.account_id, "account_id"), branch_id: identifier(body.branch_id, "branch_id"),
    code: text(body.code, "code", 120, true), order_number: text(body.order_number, "order_number", 120), invoice_number: text(body.invoice_number, "invoice_number", 120),
    invoice_date: optionalDate(body.invoice_date, "invoice_date"), eta: date(body.eta, "eta"), status: text(body.status, "status", 120, true), description: text(body.description, "description", 4000),
  };
  const id = entityId(ctx, "shipment", normalized.external_id), ref = ctx.db.doc("shipments/" + id), fingerprint = digest(JSON.stringify(normalized));
  const outcome = await ctx.db.runTransaction(async (transaction: any) => {
    const branch = await branchRecord(ctx, normalized.account_id, normalized.branch_id, transaction);
    const existing = docData(await transaction.get(ref));
    if (existing) {
      const marker = existing.integrationSource;
      if (existing.externalId !== normalized.external_id || marker?.integrationId !== ctx.principal.integrationId || marker?.environment !== ctx.principal.environment || marker?.system !== "bubble" || existing.integrationCreateFingerprint !== fingerprint) throw new BubbleError("external_id_conflict", "external_id já identifica outro conteúdo de envio.", 409);
      return { row: existing, replayed: true };
    }
    await configuredStatus(ctx, normalized.status, transaction);
    const now = ctx.now(); const row: Row = {
      clientId: normalized.branch_id, clientBranchId: normalized.branch_id, clientAccountId: normalized.account_id,
      clientBranchName: branch.branchName || branch.razaoSocial || branch.company || "Filial", sellerId: typeof branch.sellerId === "string" && branch.sellerId ? branch.sellerId : null,
      code: normalized.code, eta: legacyEta(normalized.eta), status: normalized.status,
      orderNumber: normalized.order_number, invoiceNumber: normalized.invoice_number, invoiceDate: normalized.invoice_date,
      integrationDescription: normalized.description, description: description(normalized.description, normalized.order_number, normalized.invoice_number, normalized.invoice_date),
      photos: [], documents: [], issueReports: [], issueDescription: "", issuePhotos: [], createdAt: now, updatedAt: now,
      externalId: normalized.external_id, version: 1, integrationSource: source(ctx), integrationCreateFingerprint: fingerprint,
    };
    transaction.create(ref, row); return { row, replayed: false };
  });
  return { status: outcome.replayed ? 200 : 201, data: { ...shipmentDto(id, outcome.row, normalized.account_id, normalized.branch_id), replayed: outcome.replayed } };
}

export async function getShipment(ctx: BubbleContext, rawId: string): Promise<BubbleResult> {
  capability(ctx, "shipments:read"); const id = identifier(rawId, "shipment_id"), value = await scopedShipment(ctx, id);
  return { status: 200, data: shipmentDto(id, value.record, value.accountId, value.branchId) };
}
export async function listStatuses(ctx: BubbleContext): Promise<BubbleResult> {
  capability(ctx, "shipments:read"); const result = await ctx.db.collection("shipment_statuses").get();
  const items = result.docs.map((snapshot: any) => ({ ...snapshot.data(), id: snapshot.id })).filter((row: Row) => typeof row.name === "string" && row.name.trim() !== "").map((row: Row) => ({ id: row.id, name: row.name, is_initial: row.isInitial === true, is_final: row.isFinal === true, color: typeof row.color === "string" ? row.color : "" }));
  items.sort((a: Row, b: Row) => a.name.localeCompare(b.name, "pt-BR")); return { status: 200, data: { items } };
}
export async function updateShipment(ctx: BubbleContext, rawId: string, input: unknown): Promise<BubbleResult> {
  capability(ctx, "shipments:write"); const id = identifier(rawId, "shipment_id"), body = object(input, UPDATE_FIELDS);
  if (!Number.isSafeInteger(body.expected_version) || (body.expected_version as number) < 0) throw new BubbleError("expected_version_required", "Informe expected_version como inteiro não negativo.", 422);
  if (typeof body.expected_revision !== "string" || !/^[a-f0-9]{64}$/.test(body.expected_revision)) throw new BubbleError("expected_revision_required", "Informe expected_revision retornada pela consulta do envio.", 422);
  if (Object.keys(body).length < 3) throw new BubbleError("empty_update", "Informe ao menos um campo para atualizar.", 422);
  const patch: Row = {};
  for (const [external, native] of [["code", "code"], ["order_number", "orderNumber"], ["invoice_number", "invoiceNumber"], ["description", "integrationDescription"]]) if (Object.prototype.hasOwnProperty.call(body, external)) patch[native] = text(body[external], external, external === "description" ? 4000 : 120, external === "code");
  if (Object.prototype.hasOwnProperty.call(body, "invoice_date")) patch.invoiceDate = optionalDate(body.invoice_date, "invoice_date");
  if (Object.prototype.hasOwnProperty.call(body, "eta")) patch.eta = legacyEta(date(body.eta, "eta"));
  if (Object.prototype.hasOwnProperty.call(body, "status")) patch.status = text(body.status, "status", 120, true);
  const outcome = await ctx.db.runTransaction(async (transaction: any) => {
    const current = await scopedShipment(ctx, id, transaction);
    if (version(current.record) !== body.expected_version) throw new BubbleError("version_conflict", "O envio mudou. Consulte-o antes de atualizar.", 409);
    if (recordRevision(current.record) !== body.expected_revision) throw new BubbleError("revision_conflict", "O envio mudou em outro painel. Consulte-o antes de atualizar.", 409);
    if (patch.status !== undefined) await configuredStatus(ctx, patch.status, transaction);
    if (["integrationDescription", "orderNumber", "invoiceNumber", "invoiceDate"].some((name) => Object.prototype.hasOwnProperty.call(patch, name))) {
      patch.description = description(patch.integrationDescription ?? current.record.integrationDescription ?? current.record.description ?? "", patch.orderNumber ?? current.record.orderNumber ?? "", patch.invoiceNumber ?? current.record.invoiceNumber ?? "", patch.invoiceDate ?? current.record.invoiceDate ?? "");
    }
    const next = { ...patch, version: version(current.record) + 1, updatedAt: ctx.now() };
    transaction.update(ctx.db.doc("shipments/" + id), next);
    return { ...current, record: { ...current.record, ...next } };
  });
  return { status: 200, data: shipmentDto(id, outcome.record, outcome.accountId, outcome.branchId) };
}

function pendingBudget(snapshot: any): Row {
  const value = snapshot.exists ? snapshot.data()?.pending ?? {} : {};
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new BubbleError("document_recovery_required", "As reservas de anexos precisam de revisão.", 503, true);
  for (const reservation of Object.values(value) as Row[]) if (!reservation || !Number.isSafeInteger(reservation.size) || reservation.size <= 0) throw new BubbleError("document_recovery_required", "As reservas de anexos precisam de revisão.", 503, true);
  return value;
}
function ensureBudget(documents: any[], pending: Row, additionalSize = 0): void {
  const entries = Object.values(pending) as Row[];
  const count = documents.length + entries.length + (additionalSize > 0 ? 1 : 0), bytes = documentBytes(documents) + entries.reduce((sum, row) => sum + row.size, 0) + additionalSize;
  if (count > MAX_DOCUMENTS || bytes > MAX_DOCUMENT_BYTES) throw new BubbleError("document_limit", "Use até 20 anexos e 50 MiB por envio, incluindo reservas pendentes.", 409);
}
function sameDocument(value: Row, expected: Row): boolean {
  return value.id === expected.id && value.externalId === expected.externalId && value.documentType === expected.documentType && value.name === expected.name && value.path === expected.path && value.sha256 === expected.sha256 && value.size === expected.size && value.contentType === expected.contentType;
}
async function markRecovery(ctx: BubbleContext, ref: any, operationId: string, phase: string): Promise<void> {
  try { await ctx.db.runTransaction(async (transaction: any) => {
    const snapshot = await transaction.get(ref), value = snapshot.exists ? snapshot.data() : null;
    if (value && value.operationId === operationId && value.state !== "LINKED") transaction.update(ref, { state: "RECOVERY_REQUIRED", recoveryPhase: phase, updatedAt: ctx.now() });
  }); } catch { /* Original RESERVED is itself a durable non-retryable recovery signal. */ }
}
async function storageMetadata(file: any, expected: Row): Promise<Row> {
  let value: Row;
  try { [value] = await file.getMetadata(); } catch { throw new BubbleError("storage_unconfirmed", "Não foi possível confirmar o arquivo privado. A operação requer revisão.", 503, true); }
  if (!value || Number(value.size) !== expected.size || !Number.isSafeInteger(Number(value.size)) || value.contentType !== expected.contentType || value.metadata?.sha256 !== expected.sha256) throw new BubbleError("document_storage_conflict", "Já existe um objeto diferente para este documento. Nenhum arquivo foi substituído.", 409, true);
  return value;
}
function documentInput(input: unknown): Row {
  // The router supplies binary bytes separately from JSON metadata. Never invoke getters.
  if (!input || typeof input !== "object" || Array.isArray(input) || ![Object.prototype, null].includes(Object.getPrototypeOf(input))) throw new BubbleError("invalid_input", "Informe os metadados e bytes do PDF.");
  const descriptors = Object.getOwnPropertyDescriptors(input), metadata = Object.create(null);
  for (const key of Reflect.ownKeys(descriptors)) {
    if (typeof key !== "string" || !["external_id", "kind", "name", "bytes"].includes(key) || !("value" in descriptors[key]) || !descriptors[key].enumerable) throw new BubbleError("invalid_input", "O envelope do documento possui campos inválidos.");
    if (key !== "bytes") metadata[key] = descriptors[key].value;
  }
  const checked = object(metadata, ["external_id", "kind", "name"]);
  return { ...checked, bytes: descriptors.bytes?.value };
}

export async function addShipmentDocument(ctx: BubbleContext, rawId: string, input: unknown): Promise<BubbleResult> {
  capability(ctx, "documents:write"); const id = identifier(rawId, "shipment_id"), body = documentInput(input);
  const externalId = identifier(body.external_id, "external_id"); if (body.kind !== "nf" && body.kind !== "boleto") throw new BubbleError("invalid_document_kind", "Use kind nf ou boleto.", 422);
  // Freeze the bounded request bytes before the first await; the persisted hash must
  // describe exactly what is passed to Storage, even if a caller reuses its Buffer.
  const content = Buffer.isBuffer(body.bytes) && body.bytes.length <= 5 * 1024 * 1024 ? Buffer.from(body.bytes) : body.bytes;
  const checked = pdf(content as Buffer, body.name as string), documentId = entityId(ctx, "shipment_document", JSON.stringify([id, externalId]));
  const path = "integrations/bubble/" + ctx.principal.environment + "/" + digest(ctx.principal.integrationId).slice(0, 24) + "/" + digest(id).slice(0, 24) + "/" + documentId + ".pdf";
  const metadata: Row = { id: documentId, externalId, documentType: body.kind, name: checked.name, path, contentType: checked.content_type, size: checked.size_bytes, sha256: checked.sha256 };
  const fingerprint = digest(JSON.stringify(metadata)), reservationRef = ctx.db.doc("bubble_document_uploads/" + documentId), budgetRef = ctx.db.doc("bubble_shipment_document_budgets/" + digest(id));
  const reservation = await ctx.db.runTransaction(async (transaction: any) => {
    const current = await scopedShipment(ctx, id, transaction);
    const reserved = await transaction.get(reservationRef), budget = await transaction.get(budgetRef), pending = pendingBudget(budget), documents = nativeDocuments(current.record);
    const matches = documents.filter((item: any) => item && typeof item === "object" && item.id === documentId);
    if (matches.length > 1) throw new BubbleError("document_conflict", "O vínculo deste documento precisa de revisão.", 409);
    if (reserved.exists) {
      const previous = reserved.data();
      if (previous.fingerprint !== fingerprint || previous.shipmentId !== id) throw new BubbleError("external_id_conflict", "external_id já identifica outro conteúdo de documento.", 409);
      if (previous.state === "LINKED" && matches.length === 1 && sameDocument(matches[0], metadata)) return { current, document: matches[0], replayed: true };
      throw new BubbleError("document_recovery_required", "Uma operação anterior deste documento aguarda revisão; não repita o upload.", 503, true);
    }
    if (matches.length) throw new BubbleError("document_conflict", "O vínculo deste documento precisa de revisão antes de reutilizar external_id.", 409);
    ensureBudget(documents, pending, checked.size_bytes);
    const now = ctx.now(); const nextPending = { ...pending, [documentId]: { size: checked.size_bytes, operationId: ctx.operationId } };
    transaction.create(reservationRef, { state: "RESERVED", operationId: ctx.operationId, shipmentId: id, accountId: current.accountId, branchId: current.branchId, externalId, fingerprint, document: { ...metadata, uploadedAt: now }, integrationSource: source(ctx), createdAt: now, updatedAt: now });
    transaction.set(budgetRef, { shipmentId: id, pending: nextPending, updatedAt: now });
    return { current, document: { ...metadata, uploadedAt: now }, replayed: false };
  });
  if (reservation.replayed) return { status: 200, data: { shipment_id: id, version: version(reservation.current.record), document: documentDto(reservation.document), replayed: true } };
  let stored: Row;
  try {
    const file = ctx.bucket.file(path);
    try { await file.save(content, { resumable: false, validation: "crc32c", preconditionOpts: { ifGenerationMatch: 0 }, metadata: { contentType: checked.content_type, metadata: { sha256: checked.sha256, documentId } } }); }
    catch (error) { if (Number((error as any)?.code) !== 412) throw new BubbleError("storage_unconfirmed", "O resultado do armazenamento é incerto. A operação precisa de revisão.", 503, true); }
    stored = await storageMetadata(file, metadata);
  } catch (error) {
    await markRecovery(ctx, reservationRef, ctx.operationId, "STORAGE_UNCONFIRMED");
    if (error instanceof BubbleError) throw error;
    throw new BubbleError("storage_unconfirmed", "O resultado do armazenamento é incerto. A operação precisa de revisão.", 503, true);
  }
  try {
    const linked = await ctx.db.runTransaction(async (transaction: any) => {
      const current = await scopedShipment(ctx, id, transaction), saved = await transaction.get(reservationRef), budget = await transaction.get(budgetRef);
      const previous = saved.exists ? saved.data() : null, pending = pendingBudget(budget), documents = nativeDocuments(current.record);
      if (!previous || previous.operationId !== ctx.operationId || previous.fingerprint !== fingerprint || previous.state !== "RESERVED" || pending[documentId]?.operationId !== ctx.operationId) throw new BubbleError("document_recovery_required", "A reserva do documento precisa de revisão.", 503, true);
      if (documents.some((item: any) => item && typeof item === "object" && item.id === documentId)) throw new BubbleError("document_conflict", "O vínculo do documento mudou durante a operação.", 409, true);
      const nextPending = { ...pending }; delete nextPending[documentId]; ensureBudget(documents, nextPending, checked.size_bytes);
      const now = ctx.now(), nextVersion = version(current.record) + 1, document = previous.document;
      transaction.update(ctx.db.doc("shipments/" + id), { documents: [...documents, document], version: nextVersion, updatedAt: now });
      transaction.update(reservationRef, { state: "LINKED", storageGeneration: String(stored.generation ?? ""), linkedAt: now, updatedAt: now });
      transaction.set(budgetRef, { shipmentId: id, pending: nextPending, updatedAt: now });
      return { version: nextVersion, document };
    });
    return { status: 201, data: { shipment_id: id, version: linked.version, document: documentDto(linked.document), replayed: false } };
  } catch {
    await markRecovery(ctx, reservationRef, ctx.operationId, "UPLOADED_NOT_LINKED");
    throw new BubbleError("document_finalize_pending", "O arquivo foi armazenado; o vínculo exige revisão antes de repetir a operação.", 503, true);
  }
}
