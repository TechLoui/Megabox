import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { BubbleContext, BubbleError, BubbleResult, accountRecord, branchRecord, clientRecord, capability, digest } from "./contracts";

const namespace = (ctx: BubbleContext) => JSON.stringify([ctx.principal.environment, ctx.principal.integrationId]);
export function stable(value: any): string {
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  if (value && typeof value === "object" && !Buffer.isBuffer(value)) return "{" + Object.keys(value).sort().map(key => JSON.stringify(key) + ":" + stable(value[key])).join(",") + "}";
  return JSON.stringify(value);
}
function publicResult(value: any): any {
  if (Array.isArray(value)) return value.map(publicResult);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, /^(?:initial_password|password_setup_link|password|access_token|refresh_token)$/i.test(key) ? null : publicResult(item)]));
  return value;
}
async function authorizeResult(ctx: BubbleContext, category: string, result: any): Promise<void> {
  if (typeof result?.account_id === "string") { await accountRecord(ctx, result.account_id); return; }
  const shipmentId = result?.shipment_id || (category === "shipments" ? result?.id : "");
  if (typeof shipmentId !== "string" || !shipmentId) return;
  if (!/^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}$/.test(shipmentId)) throw new BubbleError("not_found", "Recurso não disponível neste escopo.", 404);
  const snapshot = await ctx.db.doc("shipments/" + shipmentId).get(), shipment = snapshot.exists ? snapshot.data() : null;
  if (!shipment) throw new BubbleError("not_found", "Recurso não disponível neste escopo.", 404);
  const branchId = shipment.clientBranchId || shipment.clientId, branch = typeof branchId === "string" ? await clientRecord(ctx, branchId) : null;
  const accountId = branch && (branch.accountId || branch.uid || branch.id);
  if (!accountId || (shipment.clientAccountId && shipment.clientAccountId !== accountId)) throw new BubbleError("not_found", "Recurso não disponível neste escopo.", 404);
  await branchRecord(ctx, accountId, branchId);
}
function encrypt(value: any, key: Buffer, aad: string): any {
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", key, iv); cipher.setAAD(Buffer.from(aad));
  const bytes = Buffer.from(JSON.stringify(value)); if (bytes.length > 256 * 1024) throw new BubbleError("result_too_large", "Resultado excede o limite da integração.", 503, true);
  return { iv: iv.toString("base64"), data: Buffer.concat([cipher.update(bytes), cipher.final()]).toString("base64"), tag: cipher.getAuthTag().toString("base64") };
}
function decrypt(value: any, key: Buffer, aad: string): any {
  try { const cipher = createDecipheriv("aes-256-gcm", key, Buffer.from(value.iv, "base64")); cipher.setAAD(Buffer.from(aad)); cipher.setAuthTag(Buffer.from(value.tag, "base64")); return JSON.parse(Buffer.concat([cipher.update(Buffer.from(value.data, "base64")), cipher.final()]).toString("utf8")); }
  catch { throw new BubbleError("operation_recovery_required", "O resultado privado precisa de conferência pelo responsável.", 503, true); }
}
export type OperationLimits = { perMinute: number; daily: number; dailyBytes: number };
export async function performOperation(ctx: BubbleContext, method: string, route: string, body: any, key: string, category: string, bytes: number, secret: Buffer, limits: OperationLimits, action: (operationContext: BubbleContext) => Promise<BubbleResult>): Promise<BubbleResult> {
  if (!/^[A-Za-z0-9_.:-]{8,128}$/.test(key)) throw new BubbleError("idempotency_key_required", "Envie Idempotency-Key de 8 a 128 caracteres simples.", 400);
  if (secret.length !== 32) throw new BubbleError("integration_not_configured", "A proteção do resultado privado ainda não foi configurada.", 503);
  const scope = namespace(ctx), opId = digest(scope + "\n" + key), fingerprint = digest(stable([method, route, body]));
  const now = ctx.now(), stamp = Date.parse(now), day = now.slice(0, 10), minute = Math.floor(stamp / 60000);
  const ref = ctx.db.doc("bubble_operations/" + opId), quotaRef = ctx.db.doc("bubble_write_quotas/" + digest(scope + ":" + category + ":" + day));
  const rateRef = ctx.db.doc("bubble_request_limits/" + digest(scope + ":" + minute));
  const reserved = await ctx.db.runTransaction(async (transaction: any) => {
    const existing = await transaction.get(ref);
    if (existing.exists) { const operation = existing.data(); if (operation.fingerprint !== fingerprint) throw new BubbleError("idempotency_conflict", "Esta chave já identifica outro conteúdo ou rota.", 409); return operation; }
    const [quotaSnapshot, rateSnapshot] = await Promise.all([transaction.get(quotaRef), transaction.get(rateRef)]);
    const quota = quotaSnapshot.exists ? quotaSnapshot.data() : {}, rate = rateSnapshot.exists ? rateSnapshot.data() : {};
    if ((rate.count || 0) >= limits.perMinute || (quota.count || 0) >= limits.daily || (quota.bytes || 0) + bytes > limits.dailyBytes) throw new BubbleError("rate_limited", "A integração atingiu seu limite. Preserve a chave e tente depois.", 429);
    const operation = { id: opId, environment: ctx.principal.environment, integrationId: ctx.principal.integrationId, fingerprint, state: "RUNNING", category, createdAt: now, updatedAt: now };
    transaction.create(ref, operation);
    transaction.set(quotaRef, { count: (quota.count || 0) + 1, bytes: (quota.bytes || 0) + bytes, day, updatedAt: now });
    transaction.set(rateRef, { count: (rate.count || 0) + 1, minute, updatedAt: now });
    return { ...operation, newlyReserved: true };
  });
  if (!reserved.newlyReserved) {
    if (reserved.state === "COMPLETED") {
      await authorizeResult(ctx, reserved.category, reserved.publicResult);
      const fresh = Date.parse(reserved.secretExpiresAt) > stamp;
      const data = fresh ? decrypt(reserved.result, secret, scope + ":" + opId) : { ...reserved.publicResult, credentials_replay_expired: true };
      return { status: reserved.httpStatus, data: { ...data, operation_id: opId, idempotency_replayed: true } };
    }
    if (reserved.state === "FAILED") throw new BubbleError(reserved.error.code, reserved.error.message, reserved.httpStatus);
    throw new BubbleError(reserved.state === "RECOVERY_REQUIRED" ? "operation_recovery_required" : "operation_in_progress", "A operação anterior precisa ser consultada; não crie outra tentativa com uma chave diferente.", reserved.state === "RECOVERY_REQUIRED" ? 503 : 409, true);
  }
  try {
    const result = await action({ ...ctx, operationId: opId });
    const saved = { state: "COMPLETED", httpStatus: result.status, result: encrypt(result.data, secret, scope + ":" + opId), publicResult: publicResult(result.data), secretExpiresAt: new Date(stamp + 15 * 60000).toISOString(), updatedAt: ctx.now() };
    try { await ref.set(saved, { merge: true }); } catch { throw new BubbleError("operation_recovery_required", "A gravação do resultado precisa ser conferida; não repita a criação.", 503, true); }
    return { status: result.status, data: { ...result.data, operation_id: opId, idempotency_replayed: false } };
  } catch (error) {
    const safe = error instanceof BubbleError ? error : new BubbleError("operation_recovery_required", "A operação precisa de conferência pelo responsável.", 503, true);
    try { await ref.set({ state: safe.recoveryRequired ? "RECOVERY_REQUIRED" : "FAILED", httpStatus: safe.status, error: { code: safe.code, message: safe.message }, updatedAt: ctx.now() }, { merge: true }); } catch { /* Leave RUNNING rather than authorize an uncertain replay. */ }
    throw Object.assign(safe, { operationId: opId });
  }
}
export async function inspectOperation(ctx: BubbleContext, id: string): Promise<BubbleResult> {
  if (!/^[a-f0-9]{64}$/.test(id)) throw new BubbleError("not_found", "Operação não encontrada.", 404);
  const snapshot = await ctx.db.doc("bubble_operations/" + id).get(), item = snapshot.exists ? snapshot.data() : null;
  if (!item || item.integrationId !== ctx.principal.integrationId || item.environment !== ctx.principal.environment) throw new BubbleError("not_found", "Operação não encontrada.", 404);
  const required: Record<string, string> = { users: "users:create", clients: "clients:read", branches: "clients:read", shipments: "shipments:read", documents: "shipments:read" };
  capability(ctx, required[item.category] || "denied");
  await authorizeResult(ctx, item.category, item.publicResult);
  return { status: 200, data: { id, environment: item.environment, state: item.state, created_at: item.createdAt, updated_at: item.updatedAt, result: item.publicResult || null, error: item.error || null, recovery_required: ["RUNNING", "RECOVERY_REQUIRED"].includes(item.state), credentials_included: false } };
}
