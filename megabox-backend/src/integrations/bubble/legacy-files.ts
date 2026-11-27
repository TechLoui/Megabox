import { BubbleError, digest } from "./contracts";

type Dependencies = { db: any };
type User = { uid: string; role: string; bubbleManaged?: boolean };
type Row = Record<string, any>;
const PREFIX = "integrations/bubble/";
const LIMIT = 1000;
const missing = () => new BubbleError("file_not_found", "Arquivo não encontrado neste escopo.", 404);
const denied = () => new BubbleError("file_forbidden", "Esta operação de arquivo não é permitida.", 403);
const safeId = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}$/.test(value);
const production = (record: Row) => record.integrationSource?.system !== "bubble" || record.integrationSource.environment === "production";

function canonical(path: string): boolean {
  return path.length <= 1024 && !/[\\\x00-\x1f\x7f]/.test(path) && !path.includes("://") && path.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}
async function read(deps: Dependencies, path: string): Promise<Row | null> {
  try { const snapshot = await deps.db.doc(path).get(); return snapshot.exists ? { ...snapshot.data(), id: snapshot.id } : null; }
  catch { throw new BubbleError("file_access_unavailable", "Não foi possível conferir a autorização do arquivo.", 503); }
}
async function client(deps: Dependencies, id: string): Promise<Row | null> {
  if (!safeId(id)) return null;
  const [legacy, current] = await Promise.all([read(deps, "partners/" + id), read(deps, "clients/" + id)]);
  return legacy || current ? { ...(legacy || {}), ...(current || {}), id } : null;
}
async function parent(deps: Dependencies, shipment: Row): Promise<{ branch: Row; accountId: string; branchId: string } | null> {
  if (!production(shipment)) return null;
  const branchId = shipment.clientBranchId || shipment.clientId;
  if (!safeId(branchId)) return null;
  const branch = await client(deps, branchId); if (!branch || !production(branch)) return null;
  const accountId = branch.accountId || branch.uid || branch.id;
  if (!safeId(accountId) || shipment.clientAccountId && shipment.clientAccountId !== accountId) return null;
  return { branch, branchId, accountId };
}
function exactReference(value: unknown, path: string): boolean {
  if (typeof value === "string") return value === path;
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return ["path", "storagePath", "url", "downloadUrl"].some((field) => (value as Row)[field] === path);
}
function references(value: unknown, path: string): boolean {
  return Array.isArray(value) && value.length <= 2000 && value.some((item) => exactReference(item, path));
}
function issueNamespace(path: string, shipmentId: string): boolean {
  const prefix = "shipments/" + shipmentId + "/issues/", leaf = path.startsWith(prefix) ? path.slice(prefix.length) : "";
  return canonical(path) && leaf !== "" && !leaf.includes("/") && !leaf.includes("..") && Buffer.byteLength(leaf, "utf8") <= 255 && /^[\p{L}\p{N}][\p{L}\p{M}\p{N}_. ()-]*$/u.test(leaf);
}
async function query(deps: Dependencies, collection: string, field: string, uid: string): Promise<Row[]> {
  try {
    const result = await deps.db.collection(collection).where(field, "==", uid).limit(LIMIT + 1).get();
    if (result.docs.length > LIMIT) throw missing();
    return result.docs.map((snapshot: any) => ({ ...snapshot.data(), id: snapshot.id }));
  } catch (error) { if (error instanceof BubbleError) throw error; throw new BubbleError("file_access_unavailable", "Não foi possível conferir a autorização do arquivo.", 503); }
}
async function managedLegacyRead(deps: Dependencies, user: User, path: string): Promise<void> {
  const shipments = await query(deps, "shipments", "clientAccountId", user.uid);
  for (const shipment of shipments) {
    const staffReference = references(shipment.documents, path) || references(shipment.photos, path);
    // Issue photo references are client-editable in the legacy API. They cannot
    // turn an arbitrary foreign object into an authorized download.
    const issueReference = issueNamespace(path, shipment.id) && (references(shipment.issuePhotos, path) || Array.isArray(shipment.issueReports) && shipment.issueReports.length <= 2000 && shipment.issueReports.some((issue: Row) => issue && references(issue.photos, path)));
    if (!staffReference && !issueReference) continue;
    const current = await parent(deps, shipment); if (current?.accountId === user.uid) return;
  }
  const documents = new Map<string, Row>();
  for (const field of ["clientId", "accountId"]) for (const document of await query(deps, "documents", field, user.uid)) documents.set(document.id, document);
  if (documents.size > LIMIT) throw missing();
  for (const document of documents.values()) {
    if (!production(document) || !exactReference(document, path)) continue;
    const ownerId = document.clientId || document.accountId;
    const branch = safeId(ownerId) ? await client(deps, ownerId) : null;
    const actualAccount = branch?.accountId || branch?.uid || branch?.id;
    if (branch && production(branch) && actualAccount === user.uid && (!document.accountId || document.accountId === actualAccount)) return;
  }
  throw missing();
}

/** Guard only the generated namespace and newly managed customer accounts.
 * Existing users on all other legacy paths retain their prior behavior. */
export async function assertLegacyBubbleFileAccess(deps: Dependencies, user: User, rawPath: unknown, action: "read" | "write"): Promise<void> {
  const integrated = typeof rawPath === "string" && rawPath.startsWith(PREFIX);
  const managed = user?.role === "client" && user.bubbleManaged === true;
  if (!integrated && !managed) return;
  if (!user || !["admin", "seller", "client"].includes(user.role) || typeof user.uid !== "string" || !user.uid || !["read", "write"].includes(action)) throw denied();
  if (integrated) {
    if (action === "write") throw denied();
    const match = /^integrations\/bubble\/(production|test)\/([a-f0-9]{24})\/([a-f0-9]{24})\/(mbx_shipment_document_[a-f0-9]{40})\.pdf$/.exec(rawPath as string);
    if (!match || match[0] !== rawPath) throw missing();
    if (match[1] !== "production") throw denied();
    const [path, , integrationHash, shipmentHash, documentId] = match;
    const reservation = await read(deps, "bubble_document_uploads/" + documentId);
    if (!reservation || reservation.state !== "LINKED" || !safeId(reservation.shipmentId) || !safeId(reservation.externalId) || reservation.integrationSource?.system !== "bubble" || reservation.integrationSource.environment !== "production" || typeof reservation.integrationSource.integrationId !== "string" || !reservation.integrationSource.integrationId || reservation.document?.id !== documentId || reservation.document.path !== path || reservation.document.externalId !== reservation.externalId || reservation.document.contentType !== "application/pdf" || !Number.isSafeInteger(reservation.document.size) || reservation.document.size < 1 || reservation.document.size > 5 * 1024 * 1024 || !/^[a-f0-9]{64}$/.test(reservation.document.sha256) || !["nf", "boleto"].includes(reservation.document.documentType)) throw missing();
    const integrationId = reservation.integrationSource.integrationId;
    const expectedId = "mbx_shipment_document_" + digest(JSON.stringify(["production", integrationId, JSON.stringify([reservation.shipmentId, reservation.externalId])])).slice(0, 40);
    if (digest(integrationId).slice(0, 24) !== integrationHash || digest(reservation.shipmentId).slice(0, 24) !== shipmentHash || expectedId !== documentId) throw missing();
    const shipment = await read(deps, "shipments/" + reservation.shipmentId); if (!shipment || !Array.isArray(shipment.documents)) throw missing();
    const matches = shipment.documents.filter((document: any) => document && typeof document === "object" && document.id === documentId && document.path === path);
    const fields = ["id", "path", "name", "contentType", "size", "sha256", "documentType", "externalId"];
    if (matches.length !== 1 || fields.some((field) => matches[0][field] !== reservation.document[field])) throw missing();
    const current = await parent(deps, shipment); if (!current) throw missing();
    if (user.role === "admin" || user.role === "seller" && current.branch.sellerId === user.uid || user.role === "client" && current.accountId === user.uid) return;
    throw missing();
  }
  if (typeof rawPath !== "string" || !canonical(rawPath) || !safeId(user.uid)) throw denied();
  if (["client/" + user.uid + "/", "clients/" + user.uid + "/"].some((prefix) => rawPath.startsWith(prefix))) return;
  if (action === "write") {
    const issue = /^shipments\/([^/]+)\/issues\/([^/]+)$/.exec(rawPath);
    if (!issue || !safeId(issue[1]) || !issueNamespace(rawPath, issue[1])) throw denied();
    const shipment = await read(deps, "shipments/" + issue[1]), current = shipment ? await parent(deps, shipment) : null;
    if (current?.accountId !== user.uid || shipment?.clientAccountId !== user.uid) throw denied(); return;
  }
  await managedLegacyRead(deps, user, rawPath);
}
