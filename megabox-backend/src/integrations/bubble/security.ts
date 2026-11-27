import { timingSafeEqual } from "node:crypto";
import { BlockList, isIP } from "node:net";
import { BubbleEnvironment, BubbleError, BubblePrincipal, digest } from "./contracts";

export const capabilities = ["clients:create", "clients:read", "branches:create", "users:create", "shipments:write", "shipments:read", "documents:write"];
type Key = BubblePrincipal & { hash: string; enabled: boolean; expiresAt: string };
export type ProviderConfig = { projectId: string; clientEmail: string; privateKey: string; bucket: string };
export type BubbleSettings = { enabled: boolean; readOnly: boolean; trustedProxy: boolean; allowLocalHttp: boolean; keys: Key[]; portalBaseUrl: string; testPortalBaseUrl: string; responseKey: Buffer; writes: Record<BubbleEnvironment, boolean>; providers: Record<BubbleEnvironment, ProviderConfig> };
const invalid = (): never => { throw new BubbleError("integration_not_configured", "A integração ainda não foi configurada corretamente.", 503); };
const flag = (value: string | undefined) => { if (value && !["0", "1"].includes(value)) invalid(); return value === "1"; };
const safeId = (value: any) => typeof value === "string" && /^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}$/.test(value);
const pem = (value: string) => value.trim().replace(/\\n/g, "\n");
export function readSettings(input: NodeJS.ProcessEnv = process.env): BubbleSettings {
  let entries: any[] = []; try { entries = JSON.parse(input.BUBBLE_INTEGRATION_KEYS_JSON || "[]"); } catch { invalid(); }
  if (!Array.isArray(entries) || entries.length > 20) invalid();
  const seen = new Set<string>(), ids = new Set<string>();
  const keys: Key[] = entries.map(entry => {
    if (!entry || !safeId(entry.key_id) || !safeId(entry.integration_id) || !["test", "production"].includes(entry.environment) || typeof entry.enabled !== "boolean" || !/^[a-f0-9]{64}$/.test(entry.token_sha256) || seen.has(entry.token_sha256) || ids.has(entry.key_id)) invalid();
    if (!Array.isArray(entry.capabilities) || entry.capabilities.length === 0 || entry.capabilities.some((value: any) => !capabilities.includes(value)) || new Set(entry.capabilities).size !== entry.capabilities.length) invalid();
    if (!Array.isArray(entry.account_ids) || entry.account_ids.length > 500 || entry.account_ids.some((value: any) => !safeId(value))) invalid();
    if (entry.seller_id !== null && entry.seller_id !== undefined && !safeId(entry.seller_id)) invalid();
    const expiration = entry.expires_at;
    if (typeof expiration !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(expiration) || !Number.isFinite(Date.parse(expiration)) || new Date(expiration).toISOString().replace(".000Z", "Z") !== expiration) invalid();
    seen.add(entry.token_sha256); ids.add(entry.key_id);
    return { keyId: entry.key_id, integrationId: entry.integration_id, environment: entry.environment, capabilities: [...entry.capabilities], accountIds: [...new Set<string>(entry.account_ids)], sellerId: entry.seller_id || null, hash: entry.token_sha256, enabled: entry.enabled, expiresAt: expiration };
  });
  const portal = input.BUBBLE_PORTAL_BASE_URL || "https://www.grupomegabox.com.br";
  try { const url = new URL(portal); if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.pathname !== "/") invalid(); } catch { invalid(); }
  const testPortal = input.BUBBLE_TEST_PORTAL_BASE_URL || "";
  if (testPortal) { try { const url = new URL(testPortal); if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.pathname !== "/" || url.origin === new URL(portal).origin) invalid(); } catch { invalid(); } }
  const readOnlyValue = (input.MEGABOX_READ_ONLY || "").trim().toLowerCase();
  if (!["", "0", "false", "no", "1", "true", "yes"].includes(readOnlyValue)) invalid();
  const encoded = input.BUBBLE_RESPONSE_KEY_BASE64 || "", responseKey = Buffer.from(encoded, "base64");
  if (encoded && (responseKey.length !== 32 || responseKey.toString("base64") !== encoded)) invalid();
  const provider = (test: boolean): ProviderConfig => {
    const prefix = test ? "BUBBLE_TEST_FIREBASE_" : "FIREBASE_";
    return { projectId: input[prefix + "PROJECT_ID"] || "", clientEmail: input[prefix + "CLIENT_EMAIL"] || "", privateKey: pem(input[prefix + "PRIVATE_KEY"] || ""), bucket: input[prefix + "STORAGE_BUCKET"] || "" };
  };
  return { enabled: flag(input.BUBBLE_INTEGRATION_ENABLED), readOnly: ["1", "true", "yes"].includes(readOnlyValue), trustedProxy: flag(input.BUBBLE_TRUST_PROXY), allowLocalHttp: input.NODE_ENV !== "production", keys, portalBaseUrl: portal.replace(/\/$/, ""), testPortalBaseUrl: testPortal.replace(/\/$/, ""), responseKey, writes: { test: flag(input.BUBBLE_TEST_WRITE_ENABLED), production: flag(input.BUBBLE_PRODUCTION_WRITE_ENABLED) }, providers: { test: provider(true), production: provider(false) } };
}
const peers = new BlockList();
for (const [address, bits] of [["127.0.0.0", 8], ["10.0.0.0", 8], ["172.16.0.0", 12], ["192.168.0.0", 16], ["169.254.0.0", 16], ["100.64.0.0", 10]] as const) peers.addSubnet(address, bits, "ipv4");
peers.addAddress("::1", "ipv6"); peers.addSubnet("fc00::", 7, "ipv6"); peers.addSubnet("fe80::", 10, "ipv6");
export function assertTransportSecurity(settings: BubbleSettings, request: { remoteAddress: string; secure: boolean; forwardedProto: string }): void {
  const address = request.remoteAddress.replace(/^::ffff:/, ""), family = isIP(address);
  const local = address === "127.0.0.1" || address === "::1";
  if (request.secure || (local && settings.allowLocalHttp)) return;
  if (settings.trustedProxy && request.forwardedProto === "https" && family && peers.check(address, family === 4 ? "ipv4" : "ipv6")) return;
  throw new BubbleError("https_required", "Use HTTPS por um proxy autorizado para acessar a integração.", 400);
}
export function authenticate(settings: BubbleSettings, header: unknown, now = Date.now()): BubblePrincipal {
  if (!settings.enabled) throw new BubbleError("integration_disabled", "A integração Bubble está desativada.", 503);
  const match = typeof header === "string" ? /^Bearer (mbx_bubble_(test|production)_[A-Za-z0-9_-]{43})$/.exec(header) : null;
  if (!match) throw new BubbleError("invalid_api_key", "Informe uma chave própria da integração Bubble.", 401);
  const candidate = Buffer.from(digest(match[1]), "hex");
  const selected = settings.keys.find(key => key.enabled && key.environment === match[2] && timingSafeEqual(Buffer.from(key.hash, "hex"), candidate));
  if (!selected) throw new BubbleError("invalid_api_key", "Chave inválida ou revogada.", 401);
  if (Date.parse(selected.expiresAt) <= now) throw new BubbleError("api_key_expired", "A chave da integração expirou.", 403);
  return { keyId: selected.keyId, integrationId: selected.integrationId, environment: selected.environment, capabilities: [...selected.capabilities], accountIds: [...selected.accountIds], sellerId: selected.sellerId };
}
export function providerConfigured(settings: BubbleSettings, environment: BubbleEnvironment): boolean {
  const selected = settings.providers[environment], production = settings.providers.production;
  if (![selected.projectId, selected.clientEmail, selected.privateKey, selected.bucket].every(Boolean)) return false;
  if (!/^[a-z0-9][a-z0-9-]{4,62}$/.test(selected.projectId) || !/^[^\s@]+@[^\s@]+\.gserviceaccount\.com$/.test(selected.clientEmail) || !selected.privateKey.includes("-----BEGIN PRIVATE KEY-----") || !selected.privateKey.includes("-----END PRIVATE KEY-----") || !/^[a-z0-9][a-z0-9._-]{2,221}$/.test(selected.bucket)) return false;
  return environment === "production" || !!(production.projectId && production.bucket && selected.projectId !== production.projectId && selected.bucket !== production.bucket);
}
export function requireWrite(settings: BubbleSettings, principal: BubblePrincipal): void {
  if (settings.readOnly || !settings.writes[principal.environment]) throw new BubbleError("write_disabled", "A escrita está desativada neste ambiente.", 423);
  if (!providerConfigured(settings, principal.environment) || settings.responseKey.length !== 32) invalid();
}
