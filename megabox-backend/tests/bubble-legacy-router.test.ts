import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import express from "express";
import ts from "typescript";
import { assertLegacyBubbleFileAccess } from "../src/integrations/bubble/legacy-files";
import { BubbleError } from "../src/integrations/bubble/contracts";
import { MemoryFirestore } from "./helpers/memory";

test("actual legacy upload router invokes scope guards before signing or writing", async () => {
  const db = new MemoryFirestore(); let signs = 0, saves = 0;
  const storage = { file: (_path: string) => ({ save: async () => { saves++; }, getSignedUrl: async () => { signs++; return ["https://storage.example.test/fixture"]; } }) };
  const module = { exports: {} as any }, source = fs.readFileSync(path.join(__dirname, "../src/routes/uploads.ts"), "utf8");
  const transpiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  const middleware = { requireAuth: (req: any, _res: any, next: any) => { req.user = { uid: "client-fixture", role: "client", bubbleManaged: req.headers["x-managed"] === "1" }; next(); }, requireRole: () => (_req: any, _res: any, next: any) => next() };
  vm.runInNewContext(transpiled, { module, exports: module.exports, Buffer, Date, require: (name: string) => {
    if (name === "express") return express;
    if (name === "../config/firebase") return { storage, firestore: db };
    if (name === "../middleware/auth") return middleware;
    if (name === "../integrations/bubble/legacy-files") return { assertLegacyBubbleFileAccess };
    if (name === "../integrations/bubble/contracts") return { BubbleError };
    throw new Error("Unexpected fixture import " + name);
  } });
  const app = express(); app.use(express.json()); app.use("/api", module.exports.default);
  const server = app.listen(0, "127.0.0.1"); await new Promise<void>(resolve => server.once("listening", resolve));
  const address = server.address(); assert.ok(address && typeof address !== "string"); const base = `http://127.0.0.1:${address.port}/api`;
  const call = (route: string, body: any, managed = false) => fetch(base + route, { method: "POST", headers: { "content-type": "application/json", "x-managed": managed ? "1" : "0" }, body: JSON.stringify(body) });
  try {
    assert.equal((await call("/uploads/signed-url", { action: "write", path: "integrations/bubble/production/anything.pdf" })).status, 403); assert.equal(signs, 0);
    assert.equal((await call("/uploads/direct", { filename: "invoice.pdf", data: "JVBERi0xLjQKJSVFT0Y=", path: "integrations/bubble/production/anything.pdf" })).status, 403); assert.equal(saves, 0);
    assert.equal((await call("/uploads/signed-url", { action: "read", path: "foreign/private.pdf" }, true)).status, 404); assert.equal(signs, 0);
    assert.equal((await call("/uploads/direct", { filename: "photo.jpg", data: "dGVzdA==", path: "foreign/private.jpg" }, true)).status, 403); assert.equal(saves, 0);
    assert.equal((await call("/uploads/direct", { filename: "photo.jpg", data: "dGVzdA==" }, true)).status, 200); assert.equal(saves, 1);
    assert.equal((await call("/uploads/signed-url", { action: "read", path: "client/client-fixture/fixture.jpg" }, true)).status, 200); assert.equal(signs, 1);
    assert.equal((await call("/uploads/signed-url", { action: "read", path: "old/unmanaged/fixture.pdf" })).status, 200); assert.equal(signs, 2);
    assert.equal((await call("/uploads/direct", { filename: "old.pdf", data: "dGVzdA==", path: "old/unmanaged/fixture.pdf" })).status, 200); assert.equal(saves, 2);
  } finally { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); }
});
