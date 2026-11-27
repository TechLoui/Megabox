import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import path from "node:path";
import type { Request, RequestHandler } from "express";
import { BRAZIL_STATES } from "./municipalities";

export type CoarseGeo = {
  country: string;
  state: string;
  city: string;
  lat: number | null;
  lon: number | null;
  source: "dbip-city-lite";
  approximate: true;
};
export type GeoLookup = (ip: string) => unknown | Promise<unknown>;
export type LocationResult = { geo: CoarseGeo | null; geoToken: string | null; expiresAt: number | null };
export type LocationService = {
  resolve(ip: string | null): Promise<LocationResult>;
  verify(token: unknown, at?: number): CoarseGeo | null;
};
const MAX_TTL = 86400000;
const PURPOSE = "megabox.analytics.location.v1";
const STATES = new Set("AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" "));
const regionKey = (value: unknown): string => typeof value === "string"
  ? value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/^(?:state of |estado d[eo] )/, "").replace(/[^a-z0-9]/g, "") : "";
const BRAZIL_REGION_CODES = new Map<string, string>();
for (const state of BRAZIL_STATES) {
  BRAZIL_REGION_CODES.set(regionKey(state.code), state.code);
  BRAZIL_REGION_CODES.set(regionKey(state.name), state.code);
}
BRAZIL_REGION_CODES.set("federaldistrict", "DF");
const unknownLocation = (): LocationResult => ({ geo: null, geoToken: null, expiresAt: null });
const text = (value: unknown, limit: number): string => typeof value === "string"
  ? value.normalize("NFC").replace(/[^\p{L}\p{N} .,'’()-]/gu, "").trim().slice(0, limit) : "";

/** Uses exactly the PEM normalization of config/env.ts; no secret is logged. */
export function deriveGeoSecret(privateKey: string): Buffer | null {
  if (typeof privateKey !== "string" || !privateKey.trim()) return null;
  let normalized = privateKey.trim();
  const begin = normalized.indexOf("-----BEGIN PRIVATE KEY-----");
  if (begin >= 0) normalized = normalized.slice(begin);
  const end = normalized.indexOf("-----END PRIVATE KEY-----");
  if (end >= 0) normalized = normalized.slice(0, end + "-----END PRIVATE KEY-----".length);
  normalized = normalized.replace(/\\n/g, "\n").trim() + "\n";
  return createHmac("sha256", normalized).update(PURPOSE).digest();
}

/** Reject local, proxy, documentation and multicast ranges rather than locating a host. */
export function publicAddress(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 80 || value.includes(",") || value.includes("%")) return null;
  let ip = value.trim();
  if (/^::ffff:\d+\.\d+\.\d+\.\d+$/i.test(ip)) ip = ip.slice(7);
  const family = isIP(ip);
  if (family === 4) {
    const [a, b, c] = ip.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127 || a >= 224 || a === 169 && b === 254
      || a === 172 && b >= 16 && b <= 31 || a === 192 && b === 168
      || a === 100 && b >= 64 && b <= 127 || a === 192 && b === 0 && (c === 0 || c === 2)
      || a === 198 && (b === 18 || b === 19 || b === 51 && c === 100)
      || a === 203 && b === 0 && c === 113) return null;
    return ip;
  }
  if (family === 6) {
    const lower = ip.toLowerCase();
    if (!/^[23][0-9a-f]{0,3}:/.test(lower) || lower === "::" || lower === "::1" || lower.startsWith("fc") || lower.startsWith("fd")
      || /^fe[89ab]/.test(lower) || lower.startsWith("ff") || lower.startsWith("2001:db8:")
      || lower.startsWith("2001:2:") || /^2001:(?:10|20):/.test(lower) || /^3fff:/.test(lower)
      || lower.startsWith("::ffff:") || lower.startsWith("::")) return null;
    return lower;
  }
  return null;
}

const header = (req: Pick<Request, "headers">, name: string): string => {
  const value = req.headers[name]; return typeof value === "string" ? value.trim() : "";
};
const hostname = (value: string): string => {
  try { const url = new URL("https://" + value); return !url.username && !url.password && url.pathname === "/" ? url.hostname.toLowerCase() : ""; }
  catch { return ""; }
};
export function requestAddress(req: Pick<Request, "headers" | "socket">, options: { railway: boolean; publicHosts: readonly string[] }): string | null {
  if (options.railway) {
    // Railway's edge overwrites these headers. Only accept that specific edge
    // contract on the service's known public hosts, never X-Forwarded-For.
    const edge = header(req, "x-railway-edge"), host = hostname(header(req, "host"));
    const allowed = new Set(options.publicHosts.map(value => hostname(value)).filter(Boolean));
    if (!edge || edge.length > 200 || !host || !allowed.has(host)) return null;
    return publicAddress(header(req, "x-real-ip"));
  }
  // In local/direct deployments headers are untrusted and ignored completely.
  return publicAddress(req.socket?.remoteAddress);
}

function normalizeGeo(value: unknown): CoarseGeo | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const country = typeof raw.country === "string" ? raw.country.toUpperCase() : "";
  if (!/^[A-Z]{2}$/.test(country) || country === "ZZ" || country === "XX") return null;
  const candidate = typeof raw.state === "string" ? raw.state.toUpperCase() : "";
  const state = country === "BR" ? STATES.has(candidate) ? candidate : "" : /^[A-Z0-9-]{1,12}$/.test(candidate) ? candidate : "";
  const city = text(raw.city, 120);
  const coordinates = typeof raw.lat === "number" && Number.isFinite(raw.lat) && raw.lat >= -90 && raw.lat <= 90
    && typeof raw.lon === "number" && Number.isFinite(raw.lon) && raw.lon >= -180 && raw.lon <= 180;
  // A country-only match is useful, but does not become a precise city point.
  const lat = coordinates && city ? Math.round((raw.lat as number) * 10) / 10 : null;
  const lon = coordinates && city ? Math.round((raw.lon as number) * 10) / 10 : null;
  return { country, state, city, lat, lon, source: "dbip-city-lite", approximate: true };
}

function geoFromDatabase(value: unknown): CoarseGeo | null {
  if (!value || typeof value !== "object") return null;
  const row = value as any;
  const subdivision = Array.isArray(row.subdivisions) ? row.subdivisions[0] : null;
  const region = subdivision?.iso_code || subdivision?.names?.["pt-BR"] || subdivision?.names?.en || "";
  const state = row.country?.iso_code === "BR" ? BRAZIL_REGION_CODES.get(regionKey(region)) || "" : subdivision?.iso_code || "";
  return normalizeGeo({country:row.country?.iso_code, state,
    city:row.city?.names?.["pt-BR"] || row.city?.names?.en || "",lat:row.location?.latitude,lon:row.location?.longitude});
}

export function createLocationService(options: { secret: string | Buffer; lookup: GeoLookup; now?: () => number; ttlMs?: number }): LocationService {
  const key = Buffer.isBuffer(options.secret) ? Buffer.from(options.secret) : Buffer.from(options.secret, "utf8");
  if (key.length < 32) throw new Error("Geo token signing requires a key of at least 32 bytes");
  const clock = options.now || Date.now;
  const ttl = Math.max(1, Math.min(MAX_TTL, options.ttlMs ?? MAX_TTL));
  const sign = (value: string) => createHmac("sha256", key).update(value).digest();
  function verify(token: unknown, at = clock()): CoarseGeo | null {
    if (typeof token !== "string" || token.length > 2048 || !Number.isFinite(at)) return null;
    const parts = token.split(".");
    if (parts.length !== 2 || !/^[A-Za-z0-9_-]+$/.test(parts[0]) || !/^[A-Za-z0-9_-]{43}$/.test(parts[1])) return null;
    try {
      const actual = Buffer.from(parts[1], "base64url"), expected = sign(parts[0]);
      if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
      const claim = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
      if (claim.v !== 1 || !Number.isFinite(claim.iat) || !Number.isFinite(claim.exp)
        || claim.iat > at + 60000 || claim.exp <= at || claim.exp <= claim.iat || claim.exp - claim.iat > MAX_TTL
        || claim.iat < at - MAX_TTL - 60000 || claim.geo?.source !== "dbip-city-lite" || claim.geo?.approximate !== true) return null;
      return normalizeGeo(claim.geo);
    } catch { return null; }
  }
  return {
    verify,
    async resolve(address) {
      const ip = publicAddress(address); if (!ip) return unknownLocation();
      try {
        const geo = geoFromDatabase(await options.lookup(ip)); if (!geo) return unknownLocation();
        const iat = clock(), exp = iat + ttl;
        const encoded = Buffer.from(JSON.stringify({v:1,iat,exp,geo}), "utf8").toString("base64url");
        return {geo,geoToken:encoded + "." + sign(encoded).toString("base64url"),expiresAt:exp};
      } catch { return unknownLocation(); }
    },
  };
}

let readerPromise: Promise<{get(ip: string): unknown} | null> | null = null;
const localLookup: GeoLookup = async ip => {
  if (!readerPromise) {
    const filename = path.resolve(process.cwd(), "data/dbip-city-lite.mmdb");
    readerPromise = import("maxmind").then(module => module.open(filename)).catch(() => null);
  }
  return (await readerPromise)?.get(ip) ?? null;
};
let runtimeService: LocationService | null = null;
function defaultService(): LocationService | null {
  if (!runtimeService) {
    const secret = deriveGeoSecret(process.env.FIREBASE_PRIVATE_KEY || "");
    if (!secret) return null;
    runtimeService = createLocationService({secret,lookup:localLookup});
  }
  return runtimeService;
}
export function verifyLocationToken(token: unknown, at = Date.now()): CoarseGeo | null {
  return defaultService()?.verify(token, at) ?? null;
}

export function createLocationHandler(options: {service?: LocationService; railway?: boolean; publicHosts?: readonly string[]} = {}): RequestHandler {
  return async (req, res) => {
    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const publicHosts = options.publicHosts || [process.env.RAILWAY_PUBLIC_DOMAIN || "", "megabox-production.up.railway.app"];
    const ip = requestAddress(req, {railway:options.railway ?? Boolean(process.env.RAILWAY_ENVIRONMENT_ID),publicHosts});
    const service = options.service || defaultService();
    const result = service && ip ? await service.resolve(ip) : unknownLocation();
    // The raw address is only a local lookup argument; never response, log or DB.
    res.json({available:Boolean(result.geo),...result,provider:"DB-IP City Lite",approximate:true});
  };
}
