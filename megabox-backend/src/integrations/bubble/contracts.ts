import { createHash } from "node:crypto";

export type BubbleEnvironment = "test" | "production";
export type BubblePrincipal = {
  keyId: string; integrationId: string; environment: BubbleEnvironment;
  capabilities: string[]; accountIds: string[]; sellerId: string | null;
};
/** SDK interfaces are injected. Importing a service never initializes Firebase. */
export type BubbleContext = {
  db: any; auth: any; bucket: any; principal: BubblePrincipal;
  portalBaseUrl: string; operationId: string; now: () => string;
};
export type BubbleResult = { status: number; data: Record<string, any> };
export class BubbleError extends Error {
  constructor(public code: string, message: string, public status = 422, public recoveryRequired = false) { super(message); }
}
export const digest = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
export const source = (ctx: BubbleContext) => ({ system: "bubble", integrationId: ctx.principal.integrationId, environment: ctx.principal.environment });
export function capability(ctx: BubbleContext, name: string): void {
  if (!ctx.principal.capabilities.includes(name)) throw new BubbleError("forbidden", "Esta chave não permite a operação.", 403);
}
export function owns(ctx: BubbleContext, record: Record<string, any>, accountId: string): boolean {
  const marker = record.integrationSource;
  if (marker?.system === "bubble" && marker.environment !== ctx.principal.environment) return false;
  return ctx.principal.accountIds.includes(accountId) || !!(marker && marker.system === "bubble" && marker.integrationId === ctx.principal.integrationId && marker.environment === ctx.principal.environment);
}
/** Detect changes made by legacy handlers which do not maintain version. */
export function recordRevision(record: Record<string, any>): string {
  const canonical = (value: any): any => {
    if (value instanceof Date) return { timestamp: value.toISOString() };
    if (value && typeof value.toDate === "function" && typeof value.seconds === "number") return { seconds: value.seconds, nanoseconds: value.nanoseconds || 0 };
    if (Array.isArray(value)) return value.map(canonical);
    if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
    return value;
  };
  const { id: _documentId, ...data } = record;
  return digest(JSON.stringify(canonical(data)));
}
export const docData = (snapshot: any): Record<string, any> | null => snapshot?.exists ? { ...snapshot.data(), id: snapshot.id } : null;
export async function clientRecord(ctx: BubbleContext, id: string, transaction?: any): Promise<Record<string, any> | null> {
  const read = (path: string) => transaction ? transaction.get(ctx.db.doc(path)) : ctx.db.doc(path).get();
  const [legacy, current] = await Promise.all([read("partners/" + id), read("clients/" + id)]);
  if (!legacy.exists && !current.exists) return null;
  return { ...(legacy.exists ? legacy.data() : {}), ...(current.exists ? current.data() : {}), id };
}
export async function accountRecord(ctx: BubbleContext, id: string, transaction?: any): Promise<Record<string, any>> {
  const record = await clientRecord(ctx, id, transaction);
  if (!record || (record.accountId || record.uid || record.id) !== id || !owns(ctx, record, id)) throw new BubbleError("not_found", "Conta não encontrada neste escopo.", 404);
  return record;
}
export async function branchRecord(ctx: BubbleContext, accountId: string, branchId: string, transaction?: any): Promise<Record<string, any>> {
  await accountRecord(ctx, accountId, transaction);
  const record = await clientRecord(ctx, branchId, transaction);
  if (!record || (record.accountId || record.uid || record.id) !== accountId) throw new BubbleError("not_found", "Filial não encontrada nesta conta.", 404);
  return record;
}
export function entityId(ctx: BubbleContext, kind: string, externalId: string): string {
  return "mbx_" + kind + "_" + digest(JSON.stringify([ctx.principal.environment, ctx.principal.integrationId, externalId])).slice(0, 40);
}
