import express, { NextFunction, Request, Response, Router } from "express";
import { BubbleContext, BubbleError, BubblePrincipal, BubbleResult, capability, digest } from "./contracts";
import { assertTransportSecurity, authenticate, BubbleSettings, providerConfigured, readSettings, requireWrite } from "./security";
import { runtimeContext } from "./runtime";
import { inspectOperation, performOperation } from "./operations";
import { createBranch, createClient, createUser, getClientByCnpj } from "./clients";
import { addShipmentDocument, createShipment, getShipment, listStatuses, updateShipment } from "./shipments";
import { object, pdf, text } from "./validation";

type Options = { settings?: () => BubbleSettings; context?: (principal: BubblePrincipal, settings: BubbleSettings) => BubbleContext; now?: () => number };
const send = (res: Response, result: BubbleResult) => res.status(result.status).json(result.data);
const maxPdf = 5 * 1024 * 1024;
const head = (req: Request, name: string) => typeof req.headers[name] === "string" ? req.headers[name] as string : "";
async function boundedBody(req: Request, limit: number): Promise<Buffer> {
  const chunks: Buffer[] = []; let length = 0;
  const declared = Number(req.headers["content-length"]); if (Number.isFinite(declared) && declared > limit) throw new BubbleError("payload_too_large", "O arquivo excede o limite.", 413);
  for await (const part of req) { const chunk = Buffer.from(part); length += chunk.length; if (length > limit) throw new BubbleError("payload_too_large", "O arquivo excede o limite.", 413); chunks.push(chunk); }
  return Buffer.concat(chunks);
}
async function documentBody(req: Request): Promise<{ external_id: string; name: string; kind: string; bytes: Buffer }> {
  let input: any, bytes: Buffer;
  if (req.is("application/json")) {
    input = object(req.body, ["external_id", "name", "kind", "pdf_base64", "sha256"]);
    const encoded = input.pdf_base64;
    // Avoid a repeated-group regex: a valid 5 MiB PDF can overflow V8's regex
    // backtracking stack. A linear character scan plus canonical roundtrip suffices.
    if (typeof encoded !== "string" || encoded.length > Math.ceil(maxPdf / 3) * 4 || encoded.length % 4 !== 0 || /[^A-Za-z0-9+/=]/.test(encoded) || (encoded.includes("=") && !/^={1,2}$/.test(encoded.slice(encoded.indexOf("="))))) throw new BubbleError("invalid_pdf", "Envie o PDF em Base64 válido, com até 5 MiB.", 422);
    bytes = Buffer.from(encoded, "base64"); if (bytes.toString("base64") !== encoded) throw new BubbleError("invalid_pdf", "Base64 inválido.", 422);
  } else if (req.is("multipart/form-data")) {
    const raw = await boundedBody(req, maxPdf + 65536); let form: FormData;
    try { form = await new globalThis.Response(raw, { headers: { "content-type": req.headers["content-type"] || "" } }).formData(); }
    catch { throw new BubbleError("invalid_multipart", "Revise o envio multipart do arquivo.", 400); }
    if ([...form.keys()].some(key => !["external_id", "name", "kind", "file", "sha256"].includes(key)) || [...new Set(form.keys())].some(key => form.getAll(key).length !== 1)) throw new BubbleError("invalid_multipart", "Envie somente um PDF e os campos documentados.", 422);
    const file: any = form.get("file"); if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") throw new BubbleError("invalid_pdf", "Envie o PDF no campo file.", 422);
    input = Object.fromEntries(["external_id", "name", "kind", "sha256"].map(key => [key, form.get(key) || ""])); input.name ||= file.name;
    bytes = Buffer.from(await file.arrayBuffer());
  } else if (req.is("application/pdf")) {
    bytes = await boundedBody(req, maxPdf); input = { external_id: head(req, "x-external-id"), name: head(req, "x-file-name"), kind: head(req, "x-document-kind"), sha256: head(req, "x-content-sha256") };
  } else throw new BubbleError("unsupported_content_type", "Use multipart/form-data, application/pdf ou JSON Base64.", 415);
  const name = text(input.name, "name", 120, true); pdf(bytes, name);
  if (input.sha256 && (typeof input.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(input.sha256) || input.sha256 !== digest(bytes))) throw new BubbleError("pdf_hash_mismatch", "O hash informado não corresponde ao PDF.", 422);
  return { external_id: text(input.external_id, "external_id", 180, true), name, kind: text(input.kind, "kind", 20, true), bytes };
}

export function createBubbleRouter(options: Options = {}): Router {
  const router = Router(), settingsFactory = options.settings || readSettings, factory = options.context || runtimeContext;
  const access = new Map<string, { minute: number; count: number }>();
  const wrap = (handler: (req: Request, res: Response) => Promise<any>) => (req: Request, res: Response, next: NextFunction) => { Promise.resolve(handler(req, res)).catch(next); };
  const context = (res: Response) => factory(res.locals.bubblePrincipal, res.locals.bubbleSettings);
  router.use((req, res, next) => {
    res.set({ "Cache-Control": "no-store", "Pragma": "no-cache", "Vary": "Authorization", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow" });
    try {
      if (req.headers.origin) throw new BubbleError("server_side_required", "Use esta integração nos workflows de servidor.", 403);
      const settings = settingsFactory(); assertTransportSecurity(settings, { remoteAddress: req.socket.remoteAddress || "", secure: req.secure, forwardedProto: head(req, "x-forwarded-proto") });
      const principal = authenticate(settings, req.headers.authorization, options.now?.());
      if (!["GET", "HEAD", "POST", "PATCH"].includes(req.method)) throw new BubbleError("method_not_allowed", "Método não permitido na integração.", 405);
      const minute = Math.floor((options.now?.() || Date.now()) / 60000), entry = access.get(principal.keyId);
      const count = entry?.minute === minute ? entry.count + 1 : 1; access.set(principal.keyId, { minute, count });
      if (count > 120) throw new BubbleError("rate_limited", "Limite de requisições atingido. Aguarde um minuto.", 429);
      res.locals.bubbleSettings = settings; res.locals.bubblePrincipal = principal;
      if (!["GET", "HEAD"].includes(req.method)) requireWrite(settings, principal);
      next();
    } catch (error) { next(error); }
  });
  router.use(express.json({ limit: "8mb", strict: true }));
  router.get("/status", (_req, res) => {
    const settings: BubbleSettings = res.locals.bubbleSettings, principal: BubblePrincipal = res.locals.bubblePrincipal;
    res.json({ ok: true, version: "2", environment: principal.environment, configured: providerConfigured(settings, principal.environment), connection_verified: false, write_enabled: !settings.readOnly && settings.writes[principal.environment] && settings.responseKey.length === 32 && providerConfigured(settings, principal.environment), capabilities: principal.capabilities, server_time: new Date(options.now?.() || Date.now()).toISOString() });
  });
  const write = (cap: string, category: string, daily: number, action: (ctx: BubbleContext, req: Request) => Promise<BubbleResult>) => wrap(async (req, res) => {
    if (!req.is("application/json")) throw new BubbleError("unsupported_content_type", "Envie os dados em JSON.", 415);
    const ctx = context(res); capability(ctx, cap);
    const result = await performOperation(ctx, req.method, req.path, req.body, head(req, "idempotency-key"), category, 0, res.locals.bubbleSettings.responseKey, { perMinute: 60, daily, dailyBytes: 512 * 1024 * 1024 }, next => action(next, req));
    send(res, result);
  });
  router.post("/clients", write("clients:create", "clients", 200, (ctx, req) => createClient(ctx, req.body)));
  router.post("/clients/:accountId/branches", write("branches:create", "branches", 1000, (ctx, req) => createBranch(ctx, req.params.accountId!, req.body)));
  router.post("/clients/:accountId/users", write("users:create", "users", 200, (ctx, req) => createUser(ctx, req.params.accountId!, req.body)));
  router.get("/clients/lookup", wrap(async (req, res) => { if (Object.keys(req.query).some(key => key !== "cnpj") || typeof req.query.cnpj !== "string") throw new BubbleError("invalid_query", "Informe somente cnpj na consulta.", 422); send(res, await getClientByCnpj(context(res), req.query.cnpj)); }));
  router.get("/statuses", wrap(async (_req, res) => send(res, await listStatuses(context(res)))));
  router.post("/shipments", write("shipments:write", "shipments", 5000, (ctx, req) => createShipment(ctx, req.body)));
  router.get("/shipments/:shipmentId", wrap(async (req, res) => send(res, await getShipment(context(res), req.params.shipmentId!))));
  router.patch("/shipments/:shipmentId", write("shipments:write", "shipments", 5000, (ctx, req) => updateShipment(ctx, req.params.shipmentId!, req.body)));
  router.post("/shipments/:shipmentId/documents", wrap(async (req, res) => {
    const ctx = context(res); capability(ctx, "documents:write"); const body = await documentBody(req);
    const signature = { external_id: body.external_id, name: body.name, kind: body.kind, size: body.bytes.length, sha256: digest(body.bytes) };
    send(res, await performOperation(ctx, req.method, req.path, signature, head(req, "idempotency-key"), "documents", body.bytes.length, res.locals.bubbleSettings.responseKey, { perMinute: 60, daily: 1000, dailyBytes: 512 * 1024 * 1024 }, next => addShipmentDocument(next, req.params.shipmentId!, body)));
  }));
  router.get("/operations/:operationId", wrap(async (req, res) => send(res, await inspectOperation(context(res), req.params.operationId!))));
  router.all("*", (_req, _res, next) => next(new BubbleError("not_found", "Rota da integração não encontrada.", 404)));
  router.use((error: any, _req: Request, res: Response, _next: NextFunction) => {
    const safe = error instanceof BubbleError ? error : error?.type === "entity.too.large" ? new BubbleError("payload_too_large", "O envio excede o limite da integração.", 413) : error instanceof SyntaxError ? new BubbleError("invalid_json", "Envie JSON válido.", 400) : new BubbleError("service_unavailable", "Não foi possível concluir a operação. Consulte seu identificador antes de tentar novamente.", 503);
    if (safe.status === 429) res.set("Retry-After", "60");
    if (safe.status === 405) res.set("Allow", "GET, HEAD, POST, PATCH");
    res.status(safe.status).json({ error: safe.code, message: safe.message, ...(error?.operationId ? { operation_id: error.operationId } : {}), ...(safe.recoveryRequired ? { recovery_required: true } : {}) });
  });
  return router;
}
