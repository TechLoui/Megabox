import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { BubbleError } from "../src/integrations/bubble/contracts";
import { object, text, identifier, cnpj, email, date, pdf } from "../src/integrations/bubble/validation";

const denied = (operation: () => unknown, status?: number) => assert.throws(operation, error => error instanceof BubbleError && (status === undefined || error.status === status));
const fixture = (body = "BT (Documento fictício — sem validade fiscal.) Tj ET"): Buffer => {
  const raw = Buffer.from(body, "utf8");
  return Buffer.concat([Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n2 0 obj\n<< /Length ${raw.length} >>\nstream\n`), raw, Buffer.from("\nendstream\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n")]);
};
const objectStream = (content: string, compression = true): Buffer => {
  const raw = compression ? deflateSync(Buffer.from(content, "latin1")) : Buffer.from(content, "latin1");
  return Buffer.concat([Buffer.from(`%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n2 0 obj\n<< /Type /ObjStm /N 1 /First 4 ${compression ? "/Filter /FlateDecode " : ""}/Length ${raw.length} >>\nstream\n`), raw, Buffer.from("\nendstream\nendobj\n%%EOF\n")]);
};

test("only bounded plain JSON and allowed top-level fields", () => {
  const body = { external_id: "bubble-1", rows: [{ value: "ação", amount: 1, active: true, absent: null }] };
  assert.equal(object(body, ["external_id", "rows"]), body);
  assert.deepEqual(object(Object.assign(Object.create(null), { id: "x" }), ["id"]), Object.assign(Object.create(null), { id: "x" }));
  for (const value of [null, [], "{}", new Date(), new Map(), Object.create({ inherited: true })]) denied(() => object(value, []));
  denied(() => object({ unexpected: 1 }, []));
  for (const key of ["__proto__", "constructor", "prototype"]) {
    denied(() => object(JSON.parse(`{"${key}":{}}`), [key]));
    denied(() => object({ nested: JSON.parse(`{"${key}":{}}`) }, ["nested"]));
  }
  let getterCalls = 0;
  const accessor = Object.defineProperty({}, "id", { enumerable: true, get() { getterCalls++; return "x"; } });
  denied(() => object(accessor, ["id"])); assert.equal(getterCalls, 0);
  denied(() => object({ [Symbol("hidden")]: "x" }, []));
  denied(() => object(Object.defineProperty({}, "id", { value: "x", enumerable: false }), ["id"]));
  for (const value of [undefined, () => "x", BigInt(1), Infinity, NaN, Symbol("x")]) denied(() => object({ value }, ["value"]));
  const cyclic: any = {}; cyclic.self = cyclic; denied(() => object({ cyclic }, ["cyclic"]));
  denied(() => object({ rows: new Array(2) }, ["rows"]));
  const extra: any = [1]; extra.extra = 2; denied(() => object({ rows: extra }, ["rows"]));
  let deep: any = {}; for (let i = 0; i < 35; i++) deep = { value: deep }; denied(() => object({ deep }, ["deep"]));
  denied(() => object({ rows: Array.from({ length: 20001 }, () => null) }, ["rows"]));
  denied(() => object({ value: "x".repeat(10 * 1024 * 1024 + 1) }, ["value"]));
});

test("text validates UTF-8 semantics and byte limits without coercing values", () => {
  assert.equal(text("  João & ação  ", "nome", 20, true), "João & ação");
  assert.equal(text("áá", "nome", 4), "áá");
  assert.equal(text("😀", "nome", 4), "😀");
  assert.equal(text(undefined, "opcional"), ""); assert.equal(text(null, "opcional"), "");
  for (const value of ["ááá", "😀a"]) denied(() => text(value, "nome", 4));
  for (const value of [false, 123, [], {}, "\ud800", "\udc00", "x\r\ny", "\t", "x\u202ey", "\u0000"]) denied(() => text(value, "nome"));
  denied(() => text(" ", "nome", 10, true));
  denied(() => object({ value: "\ud800" }, ["value"]));
});

test("IDs remain exact and cannot become paths, URLs or decoded path segments", () => {
  for (const id of ["branch-1", "account_2", "1730000000000x123456", "a.b", "a".repeat(180)]) assert.equal(identifier(id), id);
  for (const id of [undefined, 1, "", ".", "..", "../x", "/id", "id/child", "id\\child", "https://host/id", "x%2fy", "x%252fy", " id", "id ", "x\n", "á", "a".repeat(181)]) denied(() => identifier(id));
});

test("Receita numeric and official ASCII-48 alphanumeric vectors", () => {
  assert.equal(cnpj("12.ABC.345/01DE-35"), "12ABC34501DE35");
  assert.equal(cnpj("12.abc.345/01de-35"), "12ABC34501DE35");
  assert.equal(cnpj("12ABC34501DE35"), "12ABC34501DE35");
  assert.equal(cnpj("12.345.678/0001-95"), "12345678000195");
  assert.equal(cnpj("04.252.011/0001-10"), "04252011000110");
  for (const invalid of ["12ABC34501DE34", "12ABC34501DE3A", "12ABC34501DÉ35", "12Aß34501DE35", "１２ABC34501DE35", "12.ABC345/01DE-35", "12 ABC 345 01DE35", "12ABC34501DE35/", "12ABC34501DE35\n", 12345678000195, null]) denied(() => cnpj(invalid));
  for (let digit = 0; digit <= 9; digit++) denied(() => cnpj(String(digit).repeat(14)));
});

test("email preserves local identity and canonicalizes DNS domain only", () => {
  assert.equal(email("First.Last+tag@EXAMPLE.TEST"), "First.Last+tag@example.test");
  assert.equal(email("user@xn--bcher-kva.example"), "user@xn--bcher-kva.example");
  for (const value of [" user@example.test", "user@example.test ", "a..b@example.test", ".a@example.test", "a.@example.test", "a@localhost", "a@127.0.0.1", "a@[::1]", "a@-example.test", "a@example-.test", "a@exa_mple.test", "a@@example.test", "a@éxample.test", "á@example.test", "a\r\n@example.test", "a".repeat(65) + "@example.test", "a@" + "b".repeat(64) + ".test", "a@" + "b.".repeat(125) + "test", 42, null]) denied(() => email(value));
});

test("dates reject calendar normalization and datetime/timezone ambiguity", () => {
  for (const value of ["2024-02-29", "2000-02-29", "2026-11-27", "0001-01-01", "9999-12-31"]) assert.equal(date(value, "data"), value);
  for (const value of ["0000-01-01", "1900-02-29", "2026-02-29", "2026-04-31", "2026-13-01", "2026-00-01", "2026-11-00", "2026-1-01", "2026-01-01Z", "2026-01-01T00:00:00Z", "2026-01-01 ", null, 20260101]) denied(() => date(value, "data"));
});

test("PDF metadata is calculated from unchanged bytes and a safe basename", () => {
  const bytes = fixture(); const original = Buffer.from(bytes); const metadata = pdf(bytes, "NF João (exemplo).pdf");
  assert.deepEqual(metadata, { name: "NF João (exemplo).pdf", content_type: "application/pdf", size_bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") });
  assert.deepEqual(bytes, original);
  assert.equal(pdf(fixture("BT (A palavra javascript e o texto /JS não são ações.) Tj ET"), "texto.PDF").name, "texto.PDF");
  assert.equal(pdf(fixture(), "a".repeat(116) + ".pdf").name.length, 120);
  for (const name of ["../nota.pdf", "folder/nota.pdf", "folder\\nota.pdf", "https://host/nota.pdf", "nota%2fpdf.pdf", "nota.pdf.exe", "nota.exe.pdf", "nota.html.pdf", "nota.pdf\r\n", " nota.pdf", "a".repeat(117) + ".pdf", "á".repeat(59) + ".pdf", "CON.pdf", "nota..pdf"]) denied(() => pdf(bytes, name));
  denied(() => pdf(Buffer.alloc(5 * 1024 * 1024 + 1), "large.pdf"), 413);
});

test("known non-PDF, appended polyglots and active dictionaries are rejected", () => {
  for (const bytes of [Buffer.from("<html>not pdf</html>"), Buffer.from("MZ executable"), Buffer.from("PK\x03\x04 archive"), Buffer.from("\ufeff%PDF-1.4\n%%EOF"), Buffer.from("%PDF-1.4\nmissing end"), Buffer.concat([fixture(), Buffer.from("PK\x03\x04 appended archive")]), Buffer.from("%PDF-1.4\n<html><script>bad</script></html>\n%%EOF")]) denied(() => pdf(bytes, "file.pdf"));
  for (const action of ["/S /JavaScript /JS (app.alert\(1\))", "/S /Java#53cript /J#53 (active)", "/OpenAction 2 0 R", "/AA << /O 2 0 R >>", "/S /Launch", "/EmbeddedFiles 2 0 R", "/RichMedia 2 0 R", "/Encrypt 2 0 R"]) {
    denied(() => pdf(Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Type /Catalog ${action} >>\nendobj\n%%EOF\n`), "file.pdf"));
  }
});

test("PDF object streams are bounded and inspected without decoding visible prose as actions", () => {
  assert.equal(pdf(objectStream("1 0 << /Type /Catalog /Title (literal /JS and javascript) >>"), "compressed.pdf").content_type, "application/pdf");
  assert.equal(pdf(objectStream("1 0 << /Type /Catalog >>", false), "plain-objects.pdf").content_type, "application/pdf");
  denied(() => pdf(objectStream("1 0 << /S /JavaScript /JS (active) >>"), "compressed.pdf"));
  denied(() => pdf(objectStream("1 0 << /S /Java#53cript >>"), "compressed.pdf"));
  const twice = deflateSync(deflateSync(Buffer.from("1 0 << /S /JavaScript >>")));
  const chained = Buffer.concat([Buffer.from(`%PDF-1.7\n2 0 obj\n<< /Type /ObjStm /Filter [/FlateDecode /FlateDecode] /Length ${twice.length} >>\nstream\n`), twice, Buffer.from("\nendstream\nendobj\n%%EOF\n")]);
  denied(() => pdf(chained, "chain.pdf"));
  const predictor = objectStream("1 0 << /Type /Catalog >>").toString("latin1").replace("/N 1", "/DecodeParms << /Predictor 12 >> /N 1");
  denied(() => pdf(Buffer.from(predictor, "latin1"), "predictor.pdf"));
  denied(() => pdf(objectStream("x".repeat(8 * 1024 * 1024 + 1)), "expansion.pdf"));
  const truncated = fixture().toString("latin1").replace(/\/Length \d+/, "/Length 999999"); denied(() => pdf(Buffer.from(truncated, "latin1"), "length.pdf"));
});

test("initial local page/zoom destinations are allowed while indirect or actionable values fail closed", () => {
  const withAction = (action: string) => Buffer.from(`%PDF-1.7\n1 0 obj\n<< /Type /Catalog /OpenAction ${action} >>\nendobj\n%%EOF\n`);
  for (const action of ["[3 0 R /Fit]", "[0 /FitB]", "[3 0 R /XYZ null null 1.25]", "[3 0 R /FitH null]", "[3 0 R /FitV 100]", "[3 0 R /FitR 0 0 600 800]", "[3 0 R /F#69t]", "<< /S /GoTo /D [3 0 R /Fit] >>", "<< /D [3 0 R /XYZ null 700 0] /S /GoTo /Type /Action >>", "<</S/GoTo/D[3 0 R/Fit]>>", "<</D[3 0 R/XYZ null 700 0]/S/GoTo/Type/Action>>", "[3 0 R % local page\n /Fit]"]) {
    assert.equal(pdf(withAction(action), "normal.pdf").content_type, "application/pdf");
  }
  for (const action of ["2 0 R", "/NamedDestination", "(NamedDestination)", "[3 0 R /JS]", "[3 0 R /Fit /Launch]", "[3 0 R /XYZ null null -1]", "[3 0 R /FitR 0 null 1 2]", "[3 0 R /FitH Infinity]", "<< /S /URI /URI (https://example.test) >>", "<< /S /JavaScript /JS (active) >>", "<< /S /GoTo /D [3 0 R /Fit] /Next 2 0 R >>", "<< /S /GoTo /D [3 0 R /Fit] /D [4 0 R /Fit] >>", "<</D[3 0 R/Fit/Type/Action]/S/GoTo>>"]) denied(() => pdf(withAction(action), "action.pdf"));
  const unresolved = Buffer.concat([withAction("2 0 R").subarray(0, -6), Buffer.from("2 0 obj\n<< /S /GoTo /D [3 0 R /Fit] >>\nendobj\n%%EOF\n")]);
  denied(() => pdf(unresolved, "indirect.pdf"));
  assert.equal(pdf(objectStream("1 0 << /Type /Catalog /OpenAction [3 0 R /Fit] >>"), "compressed-local.pdf").content_type, "application/pdf");
  denied(() => pdf(objectStream("1 0 << /Type /Catalog /OpenAction 2 0 R >>"), "compressed-indirect.pdf"));
});
