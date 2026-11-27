import { randomBytes } from "node:crypto";
import {
  accountRecord, BubbleContext, BubbleError, BubbleResult, capability, clientRecord,
  digest, entityId, owns, source,
} from "./contracts";
import { object, text, cnpj, identifier, email } from "./validation";

const LOOKUP_LIMIT = 1000;
const cnpjKey = (value: unknown): string => {
  if (typeof value === "string") return value.replace(/[^a-z0-9]/gi, "").toUpperCase();
  // Historical Firestore numbers may have lost leading zeroes; conservatively
  // treat their exact safe integer as a possible match, never rewrite them.
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value < 100000000000000 ? String(value).padStart(14, "0") : "";
};
const markerMatches = (ctx: BubbleContext, record: Record<string, any>): boolean => {
  const marker = record.integrationSource;
  return !!marker && marker.system === "bubble" && marker.integrationId === ctx.principal.integrationId && marker.environment === ctx.principal.environment;
};
const fingerprint = (value: unknown): string => digest(JSON.stringify(value));
const conflict = (): never => { throw new BubbleError("client_conflict", "O cadastro conflita com um vínculo existente. Nenhum vínculo foi alterado.", 409); };
const partial = (): BubbleError => new BubbleError("identity_recovery_required", "A criação do acesso precisa de revisão antes de outra tentativa.", 503, true);
async function safeBackend<T>(operation: () => Promise<T>, writing = false): Promise<T> {
  try { return await operation(); } catch (error) {
    if (error instanceof BubbleError) throw error;
    throw new BubbleError(writing ? "client_recovery_required" : "client_service_unavailable", writing ? "A operação cadastral precisa ser conferida antes de outra tentativa." : "Não foi possível conferir o cadastro neste momento.", 503, writing);
  }
}

async function validateSeller(ctx: BubbleContext, sellerId: string | null): Promise<void> {
  if (sellerId === null) return;
  try {
    const seller = await ctx.auth.getUser(sellerId);
    if (seller.disabled || seller.customClaims?.role !== "seller") throw new Error("Invalid configured seller");
  } catch { throw new BubbleError("seller_not_configured", "O responsável comercial configurado precisa ser conferido no servidor.", 503); }
}

/** Current documents take precedence over their legacy counterparts; no migration writes. */
async function scanClients(ctx: BubbleContext, transaction?: any): Promise<Record<string, any>[]> {
  const queries = ["partners", "clients"].map(name => ctx.db.collection(name).limit(LOOKUP_LIMIT + 1));
  const snapshots = await Promise.all(queries.map(query => transaction ? transaction.get(query) : query.get()));
  const records = new Map<string, Record<string, any>>();
  for (const snapshot of snapshots) {
    if (!Array.isArray(snapshot.docs) || snapshot.docs.length > LOOKUP_LIMIT) {
      throw new BubbleError("client_lookup_incomplete", "A consulta cadastral exige conciliação antes de gravar.", 503);
    }
    for (const document of snapshot.docs) records.set(document.id, { ...(records.get(document.id) ?? {}), ...document.data(), id: document.id });
  }
  return [...records.values()];
}

function region(value: unknown): string {
  const result = text(value, "state", 2, true).toUpperCase();
  if (!["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"].includes(result)) throw new BubbleError("invalid_state", "Informe uma UF válida.");
  return result;
}

function nativeFields(fields: Record<string, string>, id: string, accountId: string, ctx: BubbleContext, isMain: boolean): Record<string, any> {
  return {
    id, uid: accountId, accountId, branchName: fields.branch_name, isMainBranch: isMain,
    responsavel: fields.contact_name, name: fields.contact_name,
    razaoSocial: fields.legal_name, company: fields.legal_name,
    cnpj: fields.cnpj, email: fields.email, telefone: fields.phone, phone: fields.phone,
    endereco: fields.address, city: fields.city, state: fields.state, uf: fields.state,
    sellerId: ctx.principal.sellerId, status: "Ativo", notes: "",
    externalId: fields.external_id, integrationSource: source(ctx),
    createdAt: ctx.now(), updatedAt: ctx.now(),
  };
}

function clientResult(record: Record<string, any>, created: boolean): BubbleResult {
  const accountId = record.accountId || record.uid || record.id;
  return { status: created ? 201 : 200, data: { account_id: accountId, client_id: record.id, branch_id: record.id, external_id: record.externalId ?? "", cnpj: record.cnpj ?? "", created } };
}

export async function createClient(ctx: BubbleContext, input: unknown): Promise<BubbleResult> {
  capability(ctx, "clients:create");
  const body = object(input, ["external_id", "cnpj", "legal_name", "contact_name", "email", "phone", "address", "city", "state", "branch_name"]);
  const fields = {
    external_id: identifier(body.external_id, "external_id"), cnpj: cnpj(body.cnpj),
    legal_name: text(body.legal_name, "legal_name", 200, true), contact_name: text(body.contact_name, "contact_name", 200, true),
    email: email(body.email), phone: text(body.phone, "phone", 60, true), address: text(body.address, "address", 500, true),
    city: text(body.city, "city", 150, true), state: region(body.state), branch_name: text(body.branch_name, "branch_name", 200) || "Matriz",
  };
  const id = entityId(ctx, "client", fields.external_id);
  const requestHash = fingerprint(fields);
  await validateSeller(ctx, ctx.principal.sellerId);
  if (!(await safeBackend(() => clientRecord(ctx, id)))) {
    if (!(await safeBackend(() => absentIdentity(() => ctx.auth.getUser(id)))) && !(await safeBackend(() => clientRecord(ctx, id)))) conflict();
  }
  return safeBackend(() => ctx.db.runTransaction(async (transaction: any): Promise<BubbleResult> => {
    const existing = await clientRecord(ctx, id, transaction);
    if (existing) {
      if (!markerMatches(ctx, existing) || existing.externalId !== fields.external_id || existing.integrationFingerprint !== requestHash || (existing.accountId || existing.uid || id) !== id) conflict();
      return clientResult(existing, false);
    }
    const reservation = ctx.db.doc("bubble_client_cnpj_reservations/" + digest(fields.cnpj));
    const branchIndex = ctx.db.doc("client_branch_cnpj_index/" + id + "__" + fields.cnpj);
    const [reserved, indexed, records] = await Promise.all([transaction.get(reservation), transaction.get(branchIndex), scanClients(ctx, transaction)]);
    if (records.some(record => cnpjKey(record.cnpj) === fields.cnpj) || reserved.exists || indexed.exists) conflict();
    const record = { ...nativeFields(fields, id, id, ctx, true), integrationFingerprint: requestHash };
    transaction.create(ctx.db.doc("clients/" + id), record);
    transaction.create(reservation, { accountId: id, branchId: id, integrationSource: source(ctx), externalId: fields.external_id, createdAt: ctx.now() });
    transaction.create(branchIndex, { accountId: id, branchId: id, cnpjDigits: fields.cnpj, createdAt: ctx.now(), updatedAt: ctx.now() });
    return clientResult(record, true);
  }), true);
}

export async function createBranch(ctx: BubbleContext, rawAccountId: string, input: unknown): Promise<BubbleResult> {
  capability(ctx, "branches:create");
  const accountId = identifier(rawAccountId, "account_id");
  const body = object(input, ["external_id", "cnpj", "legal_name", "contact_name", "email", "phone", "address", "city", "state", "branch_name"]);
  const externalId = identifier(body.external_id, "external_id");
  const branchCnpj = cnpj(body.cnpj); const branchName = text(body.branch_name, "branch_name", 200, true);
  const address = text(body.address, "address", 500, true), city = text(body.city, "city", 150, true), state = region(body.state);
  const optional = { legal_name: text(body.legal_name, "legal_name", 200), contact_name: text(body.contact_name, "contact_name", 200), email: body.email === undefined ? "" : email(body.email), phone: text(body.phone, "phone", 60) };
  const id = entityId(ctx, "branch", accountId + ":" + externalId);
  const initialAccount = await safeBackend(() => accountRecord(ctx, accountId));
  const sellerId = typeof initialAccount.sellerId === "string" && initialAccount.sellerId ? initialAccount.sellerId : null;
  if (ctx.principal.sellerId !== null && ctx.principal.sellerId !== sellerId) conflict();
  await validateSeller(ctx, sellerId);
  const requestHash = fingerprint({ accountId, external_id: externalId, cnpj: branchCnpj, branch_name: branchName, address, city, state, ...optional });
  return safeBackend(() => ctx.db.runTransaction(async (transaction: any): Promise<BubbleResult> => {
    const account = await accountRecord(ctx, accountId, transaction);
    if ((account.sellerId || null) !== sellerId) conflict();
    const fields = { external_id: externalId, cnpj: branchCnpj, branch_name: branchName, address, city, state,
      legal_name: optional.legal_name || account.razaoSocial || account.company || "", contact_name: optional.contact_name || account.responsavel || account.name || "",
      email: optional.email || account.email || "", phone: optional.phone || account.telefone || account.phone || "" };
    const existing = await clientRecord(ctx, id, transaction);
    if (existing) {
      if (!markerMatches(ctx, existing) || existing.accountId !== accountId || existing.externalId !== externalId || existing.integrationFingerprint !== requestHash) conflict();
      return clientResult(existing, false);
    }
    const reservation = ctx.db.doc("bubble_client_cnpj_reservations/" + digest(branchCnpj));
    const branchIndex = ctx.db.doc("client_branch_cnpj_index/" + accountId + "__" + branchCnpj);
    const [reserved, indexed, records] = await Promise.all([transaction.get(reservation), transaction.get(branchIndex), scanClients(ctx, transaction)]);
    if (reserved.exists || indexed.exists || records.some(record => cnpjKey(record.cnpj) === branchCnpj)) conflict();
    const record = { ...nativeFields(fields, id, accountId, ctx, false), sellerId, integrationFingerprint: requestHash };
    transaction.create(ctx.db.doc("clients/" + id), record);
    transaction.create(reservation, { accountId, branchId: id, integrationSource: source(ctx), externalId, createdAt: ctx.now() });
    transaction.create(branchIndex, { accountId, branchId: id, cnpjDigits: branchCnpj, createdAt: ctx.now(), updatedAt: ctx.now() });
    return clientResult(record, true);
  }), true);
}

export async function getClientByCnpj(ctx: BubbleContext, value: string): Promise<BubbleResult> {
  capability(ctx, "clients:read"); const canonical = cnpj(value); const matches = (await safeBackend(() => scanClients(ctx))).filter(record => cnpjKey(record.cnpj) === canonical);
  const scoped = matches.filter(record => owns(ctx, record, record.accountId || record.uid || record.id));
  if (scoped.length && matches.length > 1) throw new BubbleError("cnpj_ambiguous", "O documento cadastral exige conciliação antes de escolher um vínculo.", 409);
  const found = scoped[0]; const accountId = found && (found.accountId || found.uid || found.id);
  if (!found || !owns(ctx, found, accountId)) throw new BubbleError("not_found", "Cadastro não encontrado neste escopo.", 404);
  return { status: 200, data: { account_id: accountId, client_id: found.id, branch_id: found.id, external_id: found.externalId ?? "", cnpj: canonical, is_main_branch: found.isMainBranch ?? found.id === accountId } };
}

async function absentIdentity(lookup: () => Promise<any>): Promise<boolean> {
  try { await lookup(); return false; } catch (error: any) { if (error?.code === "auth/user-not-found") return true; throw error; }
}

async function identityLock(ctx: BubbleContext, accountId: string, state: string, code?: string): Promise<void> {
  const reference = ctx.db.doc("bubble_identity_locks/" + accountId);
  await ctx.db.runTransaction(async (transaction: any) => {
    const snapshot = await transaction.get(reference); const lock = snapshot.exists ? snapshot.data() : null;
    if (!lock || lock.operationId !== ctx.operationId || !markerMatches(ctx, lock)) throw partial();
    transaction.set(reference, { state, updatedAt: ctx.now(), ...(code ? { errorCode: code } : {}) }, { merge: true });
  });
}

/** Only creates a NEW Firebase identity. Existing users are never reset or reclassified. */
export async function createUser(ctx: BubbleContext, rawAccountId: string, input: unknown): Promise<BubbleResult> {
  capability(ctx, "users:create"); const accountId = identifier(rawAccountId, "account_id");
  const body = object(input, ["email", "display_name"]); const loginEmail = email(body.email); const displayName = text(body.display_name, "display_name", 200);
  let portal: URL; try { portal = new URL(ctx.portalBaseUrl); } catch { throw new BubbleError("portal_not_configured", "O endereço de acesso precisa ser configurado no servidor.", 503); }
  if (portal.protocol !== "https:" || portal.username || portal.password || portal.search || portal.hash) throw new BubbleError("portal_not_configured", "O endereço de acesso precisa ser configurado no servidor.", 503);
  const loginUrl = ctx.portalBaseUrl.replace(/\/$/, "") + "/login/cliente";
  const reference = ctx.db.doc("bubble_identity_locks/" + accountId);
  const account: Record<string, any> = await safeBackend(() => ctx.db.runTransaction(async (transaction: any) => {
    const current = await accountRecord(ctx, accountId, transaction); const lock = await transaction.get(reference);
    if (lock.exists) throw new BubbleError("identity_locked", "Este acesso já possui uma operação registrada; nenhuma nova identidade foi criada.", 409, lock.data().state !== "COMPLETED" && lock.data().state !== "CONFLICT");
    transaction.create(reference, { accountId, operationId: ctx.operationId, integrationSource: source(ctx), emailHash: digest(loginEmail), state: "RESERVED", createdAt: ctx.now(), updatedAt: ctx.now() });
    return current;
  }), true);
  let createAttempted = false;
  try {
    const [uidAbsent, emailAbsent] = await Promise.all([absentIdentity(() => ctx.auth.getUser(accountId)), absentIdentity(() => ctx.auth.getUserByEmail(loginEmail))]);
    if (!uidAbsent || !emailAbsent) {
      await identityLock(ctx, accountId, "CONFLICT", "identity_already_exists");
      throw new BubbleError("identity_already_exists", "Já existe uma identidade relacionada. Nenhuma senha ou permissão foi alterada.", 409);
    }
    const password = randomBytes(16).toString("hex"); createAttempted = true;
    const user = await ctx.auth.createUser({ uid: accountId, email: loginEmail, password, displayName: displayName || account.responsavel || account.name || "" });
    if (!user || user.uid !== accountId) throw partial();
    await identityLock(ctx, accountId, "AUTH_CREATED");
    await ctx.auth.setCustomUserClaims(accountId, { role: "client", bubbleManaged: true });
    await identityLock(ctx, accountId, "CLAIMS_ASSIGNED");
    const setupLink = await ctx.auth.generatePasswordResetLink(loginEmail, { url: loginUrl });
    if (typeof setupLink !== "string" || !setupLink.startsWith("https://")) throw partial();
    await ctx.db.runTransaction(async (transaction: any) => {
      await accountRecord(ctx, accountId, transaction); const lock = await transaction.get(reference);
      const [modern, legacy] = await Promise.all([transaction.get(ctx.db.doc("clients/" + accountId)), transaction.get(ctx.db.doc("partners/" + accountId))]);
      if (!lock.exists || lock.data().operationId !== ctx.operationId || !markerMatches(ctx, lock.data()) || (!modern.exists && !legacy.exists)) throw partial();
      // Contact/login alignment changes only the owned account email, never other customer fields.
      transaction.set(ctx.db.doc((modern.exists ? "clients/" : "partners/") + accountId), { email: loginEmail }, { merge: true });
      transaction.set(reference, { state: "COMPLETED", uid: accountId, updatedAt: ctx.now() }, { merge: true });
    });
    return { status: 201, data: { account_id: accountId, uid: accountId, login_email: loginEmail, initial_password: password, login_url: loginUrl, password_setup_link: setupLink, created: true } };
  } catch (error: any) {
    if (!createAttempted && error instanceof BubbleError && error.code === "identity_already_exists") throw error;
    const knownConflict = createAttempted && ["auth/email-already-exists", "auth/uid-already-exists"].includes(error?.code);
    try { await identityLock(ctx, accountId, knownConflict ? "CONFLICT" : "RECOVERY_REQUIRED", knownConflict ? "identity_already_exists" : "identity_operation_incomplete"); } catch { throw partial(); }
    if (knownConflict) throw new BubbleError("identity_already_exists", "Já existe uma identidade relacionada. Nenhuma senha ou permissão foi alterada.", 409);
    throw partial();
  }
}
