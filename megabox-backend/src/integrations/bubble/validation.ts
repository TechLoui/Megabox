import { createHash } from "node:crypto";
import { inflateSync } from "node:zlib";
import { BubbleError } from "./contracts";

function invalid(field: string, message = "possui formato inválido"): never {
  throw new BubbleError("invalid_input", `${field} ${message}.`);
}
const controls = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/u;
function unicode(value: string, field: string): void {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(++i);
      if (!(next >= 0xdc00 && next <= 0xdfff)) invalid(field);
    } else if (code >= 0xdc00 && code <= 0xdfff) invalid(field);
  }
}

/** JSON trees only: no getters, classes, prototype keys, cycles or coercion. */
export function object(body: unknown, allowed: string[]): Record<string, unknown> {
  const forbidden = new Set(["__proto__", "prototype", "constructor"]);
  const plain = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value));
  if (!plain(body)) invalid("Corpo", "deve ser um objeto JSON");
  for (const key of Reflect.ownKeys(body)) if (typeof key !== "string" || forbidden.has(key) || !allowed.includes(key)) invalid("Campo", "não é permitido");
  const seen = new Set<object>(); let nodes = 0, bytes = 0;
  const visit = (value: unknown, depth: number): void => {
    if (++nodes > 20000 || depth > 32) invalid("Corpo", "excede o limite de complexidade");
    if (value === null || typeof value === "boolean") return;
    if (typeof value === "number") { if (!Number.isFinite(value)) invalid("Corpo"); return; }
    if (typeof value === "string") { unicode(value, "Texto"); bytes += Buffer.byteLength(value, "utf8"); if (bytes > 10 * 1024 * 1024) invalid("Corpo", "excede o limite de tamanho"); return; }
    if (!Array.isArray(value) && !plain(value)) invalid("Corpo", "deve conter apenas valores JSON");
    const container = value as object;
    if (seen.has(container)) invalid("Corpo", "não permite referências circulares");
    seen.add(container);
    if (Array.isArray(value)) {
      if (Object.getPrototypeOf(value) !== Array.prototype || Reflect.ownKeys(value).length !== value.length + 1) invalid("Lista");
      for (let i = 0; i < value.length; i++) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
        if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) invalid("Lista");
        visit(descriptor.value, depth + 1);
      }
    } else {
      for (const key of Reflect.ownKeys(container)) {
        if (typeof key !== "string" || forbidden.has(key)) invalid("Campo", "não é permitido");
        unicode(key, "Campo"); if (controls.test(key)) invalid("Campo");
        bytes += Buffer.byteLength(key, "utf8"); if (bytes > 10 * 1024 * 1024) invalid("Corpo", "excede o limite de tamanho");
        const descriptor = Object.getOwnPropertyDescriptor(container, key)!;
        if (!("value" in descriptor) || !descriptor.enumerable) invalid("Campo", "deve ser JSON simples");
        visit(descriptor.value, depth + 1);
      }
    }
    seen.delete(container);
  };
  visit(body, 0);
  return body;
}

export function text(value: unknown, field: string, max = 200, required = false): string {
  if ((value === undefined || value === null) && !required) return "";
  if (typeof value !== "string") invalid(field, "deve ser texto");
  unicode(value, field);
  if (controls.test(value)) invalid(field);
  const result = value.trim();
  if (!Number.isSafeInteger(max) || max < 1 || Buffer.byteLength(result, "utf8") > max || (required && !result)) invalid(field, "está ausente ou excede o tamanho permitido");
  return result;
}

export function identifier(value: unknown, field = "identificador"): string {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}$/.test(value)) invalid(field);
  return value;
}

/** Receita Federal: 12 ASCII alphanumerics, numeric DVs, ASCII minus 48. */
export function cnpj(value: unknown): string {
  const input = text(value, "CNPJ", 18, true);
  if (!/^[A-Za-z0-9./-]+$/.test(input)) invalid("CNPJ");
  const upper = input.toUpperCase();
  const masked = /^([A-Z0-9]{2})\.([A-Z0-9]{3})\.([A-Z0-9]{3})\/([A-Z0-9]{4})-(\d{2})$/.exec(upper);
  const canonical = masked ? masked.slice(1).join("") : upper;
  if (!/^[A-Z0-9]{12}\d{2}$/.test(canonical) || /^(\d)\1{13}$/.test(canonical)) invalid("CNPJ");
  const digit = (base: string): string => {
    let sum = 0, weight = 2;
    for (let i = base.length - 1; i >= 0; i--) { sum += (base.charCodeAt(i) - 48) * weight; weight = weight === 9 ? 2 : weight + 1; }
    const remainder = sum % 11; return String(remainder < 2 ? 0 : 11 - remainder);
  };
  const first = digit(canonical.slice(0, 12));
  if (canonical.slice(12) !== first + digit(canonical.slice(0, 12) + first)) invalid("CNPJ", "possui dígitos verificadores inválidos");
  return canonical;
}

export function email(value: unknown): string {
  if (typeof value !== "string" || value.length > 254 || !/^[\x21-\x7e]+$/.test(value)) invalid("E-mail");
  const parts = value.split("@");
  if (parts.length !== 2) invalid("E-mail");
  const [local, domain] = parts;
  if (!local || local.length > 64 || !/^[A-Za-z0-9!#$%&'*+/=?^_`{|}~.-]+$/.test(local) || local.startsWith(".") || local.endsWith(".") || local.includes("..")) invalid("E-mail");
  const labels = domain.split(".");
  if (labels.length < 2 || /^\d+$/.test(labels[labels.length - 1]) || labels.some(label => !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label))) invalid("E-mail");
  return local + "@" + domain.toLowerCase();
}

export function date(value: unknown, field: string): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) invalid(field);
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) invalid(field);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day < 1 || day > days[month - 1]) invalid(field);
  return value;
}

const activePdfNames = new Set(["JavaScript", "JS", "Launch", "RichMedia", "EmbeddedFile", "EmbeddedFiles", "AA", "SubmitForm", "ImportData", "GoToR", "GoToE", "Encrypt"]);
const pdfDelimiter = (character: string): boolean => !character || /[\x00\t\n\f\r ()<>\[\]{}\/%]/.test(character);
const pdfName = (name: string): string => name.replace(/#([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
const withoutPdfComments = (value: string): string => value.replace(/%[^\r\n]*/g, " ");

/** A provable direct local view destination only; never resolve an ambiguous ref. */
function localPdfDestination(array: string): boolean {
  if (array.length > 512 || !array.startsWith("[") || !array.endsWith("]")) return false;
  const raw = withoutPdfComments(array.slice(1, -1)).trim();
  if (/[\[\]()<>]/.test(raw)) return false;
  const parts = raw.replace(/\/[^\x00\t\n\f\r ()<>\[\]{}\/%]+/g, value => " " + value + " ").trim().split(/[\x00\t\n\f\r ]+/);
  const integer = (value: string): boolean => /^\d{1,9}$/.test(value);
  if (!integer(parts[0])) return false;
  let modeIndex = 1;
  if (integer(parts[1]) && parts[2] === "R") { if (Number(parts[0]) === 0 || Number(parts[1]) > 65535) return false; modeIndex = 3; }
  const mode = pdfName(parts[modeIndex] || "");
  const arguments_ = parts.slice(modeIndex + 1);
  const number = (value: string): boolean => /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) && Math.abs(Number(value)) <= 1e9;
  if (["/Fit", "/FitB"].includes(mode)) return arguments_.length === 0;
  if (["/FitH", "/FitV", "/FitBH", "/FitBV"].includes(mode)) return arguments_.length === 1 && (arguments_[0] === "null" || number(arguments_[0]));
  if (mode === "/XYZ") return arguments_.length === 3 && arguments_.every(value => value === "null" || number(value)) && (arguments_[2] === "null" || Number(arguments_[2]) >= 0);
  return mode === "/FitR" && arguments_.length === 4 && arguments_.every(number);
}

function localPdfOpenAction(source: string, position: number): boolean {
  let start = position;
  while (start < source.length) {
    if (/[\x00\t\n\f\r ]/.test(source[start])) { start++; continue; }
    if (source[start] === "%") { while (start < source.length && !/[\r\n]/.test(source[start])) start++; continue; }
    break;
  }
  if (source[start] === "[") {
    const end = source.indexOf("]", start + 1);
    return end >= 0 && end - start <= 512 && localPdfDestination(source.slice(start, end + 1));
  }
  if (!source.startsWith("<<", start)) return false;
  const end = source.indexOf(">>", start + 2);
  if (end < 0 || end - start > 1024) return false;
  let dictionary = withoutPdfComments(source.slice(start + 2, end)).trim();
  if (dictionary.includes("<<")) return false;
  dictionary = dictionary.replace(/\/[^\x00\t\n\f\r ()<>\[\]{}\/%]+/g, value => pdfName(value));
  const types = [...dictionary.matchAll(/\/Type\s*\/Action(?=\s|\/|$)/g)];
  if (types.length > 1) return false;
  if (types.some(match => dictionary.slice(0, match.index).lastIndexOf("[") > dictionary.slice(0, match.index).lastIndexOf("]"))) return false;
  dictionary = dictionary.replace(/\/Type\s*\/Action(?=\s|\/|$)/g, " ").trim();
  const match = /^(?:\/S\s*\/GoTo\s*\/D\s*(\[[\s\S]*\])|\/D\s*(\[[\s\S]*\])\s*\/S\s*\/GoTo)$/.exec(dictionary);
  return !!match && localPdfDestination(match[1] || match[2]);
}

/** Bounded lexical policy, not a complete PDF parser, sanitizer or antivirus. */
function inspectPdf(source: string, budget: { expanded: number; streams: number }, depth = 0): void {
  if (depth > 2) invalid("PDF", "possui uma estrutura não suportada");
  let i = 0, objectStart = 0, names: string[] = [], tokens = 0;
  while (i < source.length) {
    if (++tokens > 500000) invalid("PDF", "excede o limite de complexidade");
    const character = source[i];
    if (/[\x00\t\n\f\r ]/.test(character)) { i++; continue; }
    if (character === "%") { while (i < source.length && !/[\r\n]/.test(source[i])) i++; continue; }
    if (character === "(") {
      let nesting = 1; i++;
      while (i < source.length && nesting) {
        if (source[i] === "\\") { i += 2; continue; }
        if (source[i] === "(") { if (++nesting > 100) invalid("PDF"); }
        else if (source[i] === ")") nesting--;
        i++;
      }
      if (nesting) invalid("PDF", "possui texto malformado");
      continue;
    }
    if (character === "<" && source[i + 1] !== "<") {
      const end = source.indexOf(">", i + 1);
      if (end < 0 || !/^[0-9a-fA-F\x00\t\n\f\r ]*$/.test(source.slice(i + 1, end))) invalid("PDF", "possui conteúdo incompatível");
      i = end + 1; continue;
    }
    if (source.startsWith("<<", i)) { i += 2; continue; }
    if (character === "/") {
      const start = ++i; while (i < source.length && !pdfDelimiter(source[i])) i++;
      const name = pdfName(source.slice(start, i));
      if (activePdfNames.has(name)) invalid("PDF", "contém recursos ativos, anexos embutidos ou criptografia não permitidos");
      if (name === "OpenAction" && !localPdfOpenAction(source, i)) invalid("PDF", "possui uma ação inicial não comprovada como destino local");
      names.push(name); continue;
    }
    if (pdfDelimiter(character)) { i++; continue; }
    const start = i; while (i < source.length && !pdfDelimiter(source[i])) i++;
    const token = source.slice(start, i);
    if (token === "obj") { names = []; objectStart = i; continue; }
    if (token !== "stream") continue;
    let from = i;
    if (source.startsWith("\r\n", from)) from += 2;
    else if (source[from] === "\r" || source[from] === "\n") from++;
    else invalid("PDF", "possui stream malformado");
    const lengths = [...source.slice(objectStart, start).matchAll(/\/Length\s+(\d+)(?=\s*(?:\/|>>))/g)];
    const declaredLength = lengths.length ? Number(lengths[lengths.length - 1][1]) : null;
    let end = declaredLength === null ? source.indexOf("endstream", from) : from + declaredLength;
    if (declaredLength !== null) {
      if (!Number.isSafeInteger(declaredLength) || end > source.length) invalid("PDF", "possui tamanho de stream inválido");
      while (source[end] === "\r" || source[end] === "\n") end++;
      if (!source.startsWith("endstream", end)) invalid("PDF", "possui tamanho de stream divergente");
    }
    if (end < 0) invalid("PDF", "possui stream incompleto");
    if (names.includes("ObjStm")) {
      if (++budget.streams > 100) invalid("PDF", "excede o limite de streams");
      const raw = Buffer.from(declaredLength === null ? source.slice(from, end).replace(/(?:\r\n|\r|\n)$/, "") : source.slice(from, from + declaredLength), "latin1");
      let expanded: Buffer;
      try {
        if (names.includes("Filter")) {
          const filters = names.filter(name => ["FlateDecode", "Fl", "ASCII85Decode", "A85", "ASCIIHexDecode", "AHx", "LZWDecode", "LZW", "Crypt", "RunLengthDecode", "RL", "DCTDecode", "DCT", "JPXDecode", "JBIG2Decode", "CCITTFaxDecode", "CCF"].includes(name));
          if (filters.length !== 1 || filters[0] !== "FlateDecode" || names.includes("DecodeParms")) invalid("PDF", "usa compressão de objetos não suportada");
          expanded = inflateSync(raw, { maxOutputLength: Math.max(1, 8 * 1024 * 1024 - budget.expanded) });
        } else expanded = raw;
      } catch (error) { if (error instanceof BubbleError) throw error; invalid("PDF", "possui objetos comprimidos inválidos ou excede o limite"); }
      budget.expanded += expanded.length;
      if (budget.expanded > 8 * 1024 * 1024) invalid("PDF", "excede o limite expandido");
      inspectPdf(expanded.toString("latin1"), budget, depth + 1);
    }
    i = end + "endstream".length;
  }
}

export function pdf(bytes: Buffer, name: string): { sha256: string; size_bytes: number; content_type: "application/pdf"; name: string } {
  if (!Buffer.isBuffer(bytes)) invalid("PDF", "deve conter bytes binários");
  if (bytes.length > 5 * 1024 * 1024) throw new BubbleError("file_too_large", "O PDF deve ter até 5 MiB.", 413);
  const filename = text(name, "Nome do PDF", 120, true);
  if (name !== filename || !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} _().-]*\.pdf$/iu.test(filename) || filename.includes("..") || /(?:^|\.)(?:exe|dll|html?|svg|js|cmd|bat|ps1|vbs|msi|scr|com)\./i.test(filename) || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(filename)) invalid("Nome do PDF");
  const source = bytes.toString("latin1");
  if (!/^%PDF-(?:1\.[0-7]|2\.0)(?:\r\n|\r|\n)/.test(source) || !/%%EOF[\t\r\n\f ]*$/.test(source)) throw new BubbleError("invalid_pdf", "O arquivo não corresponde ao formato PDF permitido.", 415);
  inspectPdf(source, { expanded: 0, streams: 0 });
  return { sha256: createHash("sha256").update(bytes).digest("hex"), size_bytes: bytes.length, content_type: "application/pdf", name: filename };
}
