import { FieldValue } from "firebase-admin/firestore";
import { GeoBasis, AnalyticsPlace, matchesPlace, normalizeGeoFilter, pageMetadata, placeFromLead, placeFromPage, placeFromVisitor } from "./geography";
import { normalizeLead, publicAnalyticsId } from "./lead-normalizer";

// No Firebase app is created here: both ingestion and reporting take an injected
// store so the complete flow can be exercised without production credentials.
export const ANALYTICS_LIMIT = 20000;
export const ANALYTICS_VIEW_EVENT_LIMIT = 4000;
export const ANALYTICS_DAY = 86400000;
export const ANALYTICS_IDLE = 30 * 60 * 1000;
const MAX_ACTIVE = 4 * 60 * 60 * 1000;
const TYPES = new Set(["page_view", "page_engagement", "scroll_depth", "heat_click", "quote_cta_click", "quote_form_start", "quote_form_submit", "quote_form_whatsapp_click", "site_whatsapp_click", "catalog_whatsapp_click", "catalog_details_open", "catalog_details_close", "catalog_photo_view"]);
const WHATSAPP = new Set(["quote_form_whatsapp_click", "site_whatsapp_click", "catalog_whatsapp_click"]);
const COMMERCIAL = new Set(["quote_cta_click", "quote_form_start", "quote_form_submit", ...WHATSAPP, "catalog_details_open", "catalog_details_close", "catalog_photo_view"]);
const EPHEMERAL = new Set(["page_engagement", "scroll_depth", "heat_click"]);
const ID = /^[A-Za-z0-9_-]{8,100}$/;
const valueString = (value: unknown, max = 200): string => typeof value === "string" ? value.trim().slice(0, max) : "";
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const positive = (value: unknown): number => finite(value) && value > 0 ? value : 0;
const round = (value: number): number => Math.round(value * 100) / 100;
const day = (ts: number): string => new Date(ts).toISOString().slice(0, 10);

export class AnalyticsInputError extends Error {
  constructor(public code: string, public status = 400) { super(code); }
}

export function analyticsPage(value: unknown): string {
  if (typeof value !== "string" || value.length > 500 || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f]/.test(value)) return "";
  let path = value.split(/[?#]/, 1)[0];
  try { path = decodeURIComponent(path); } catch { return ""; }
  if (/[\\?#\u0000-\u001f]/.test(path) || /(?:^|\/)\.{1,2}(?:\/|$)/.test(path)) return "";
  path = path.replace(/\/{2,}/g, "/").replace(/\/index\.html$/i, "").replace(/\/+$/, "") || "/";
  if (path === "/index.php") path = "/";
  if (path.length > 200 || !/^\/[A-Za-z0-9/_-]*$/.test(path) || /^\/(?:api|_system|_app|_next|login|painel|cadastro|recuperar|404|_not-found)(?:\/|$)/i.test(path)) return "";
  return path;
}

export function analyticsPageKey(page: string): string {
  return page === "/" ? "home" : page.replace(/^\//, "").replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase() || "page";
}

function sourceText(value: unknown): string {
  const candidate = valueString(value, 100);
  return /^[\p{L}\p{M}\p{N}_. ()-]*$/u.test(candidate) ? candidate : "";
}

function referrerHost(value: unknown): string {
  const host = valueString(value, 160).toLowerCase();
  return /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(host) ? host : "";
}

export interface AnalyticsV2Event extends Record<string, any> {
  trackingVersion: 2; type: string; page: string; eventId: string;
  pageViewId: string; anonId: string; sessionId: string; device: string;
  viewStartedAt: number; ts: number; day: string;
}

export function normalizeAnalyticsEvent(body: any, now = Date.now()): AnalyticsV2Event {
  if (!body || typeof body !== "object" || Array.isArray(body) || body.trackingVersion !== 2) throw new AnalyticsInputError("invalid_tracking_version");
  if (Buffer.byteLength(JSON.stringify(body), "utf8") > 16384) throw new AnalyticsInputError("analytics_payload_too_large", 413);
  const type = valueString(body.type, 64), page = analyticsPage(body.page);
  if (!TYPES.has(type)) throw new AnalyticsInputError("invalid_analytics_event_type");
  if (!page) throw new AnalyticsInputError("invalid_analytics_page");
  const ids: Record<string, string> = {};
  for (const key of ["eventId", "pageViewId", "sessionId", "anonId"]) {
    if (typeof body[key] !== "string" || !ID.test(body[key])) throw new AnalyticsInputError("invalid_" + key);
    ids[key] = body[key];
  }
  const started = body.viewStartedAt;
  if (!finite(started) || !Number.isInteger(started) || started < now - ANALYTICS_DAY || started > now + 60000) throw new AnalyticsInputError("invalid_view_started_at");
  const result: AnalyticsV2Event = { trackingVersion: 2, type, page, eventId: ids.eventId, pageViewId: ids.pageViewId, sessionId: ids.sessionId, anonId: ids.anonId, viewStartedAt: started, ts: now, day: day(now), device: body.device === "desktop" || body.device === "mobile" ? body.device : finite(body.viewportW) && body.viewportW >= 1024 ? "desktop" : "mobile" };
  if (body.device !== undefined && body.device !== "desktop" && body.device !== "mobile") throw new AnalyticsInputError("invalid_device");
  for (const key of ["previousPage", "landingPage", "quoteSourcePage"]) result[key] = analyticsPage(body[key]);
  if (!result.landingPage) result.landingPage = page;
  result.referrerHost = referrerHost(body.referrerHost);
  for (const key of ["utmSource", "utmMedium", "utmCampaign"]) result[key] = sourceText(body[key]);
  const activeValue = body.activeDurationMs ?? (type === "page_engagement" ? body.durationMs : undefined);
  if (activeValue !== undefined) {
    if (!finite(activeValue) || activeValue < 0 || activeValue > Math.min(MAX_ACTIVE, Math.max(0, now - started) + 60000)) throw new AnalyticsInputError("invalid_active_duration");
    result.activeDurationMs = Math.round(activeValue);
  }
  if (body.durationMs !== undefined && type !== "page_engagement") {
    if (!finite(body.durationMs) || body.durationMs < 0 || body.durationMs > MAX_ACTIVE) throw new AnalyticsInputError("invalid_duration");
    result.durationMs = Math.round(body.durationMs);
  }
  if (body.scrollPercent !== undefined && ["page_engagement", "scroll_depth"].includes(type)) {
    if (!finite(body.scrollPercent) || body.scrollPercent < 0 || body.scrollPercent > 100) throw new AnalyticsInputError("invalid_scroll_percent");
    result.scrollPercent = round(body.scrollPercent);
  }
  const bounds: Record<string, [number, number]> = { viewportW: [1, 20000], viewportH: [1, 20000], clientX: [0, 20000], clientY: [0, 20000], scrollY: [0, 10000000], docH: [1, 10000000], photoIndex: [0, 1000] };
  for (const [key, [min, max]] of Object.entries(bounds)) if (body[key] !== undefined) {
    if (!finite(body[key]) || body[key] < min || body[key] > max) throw new AnalyticsInputError("invalid_" + key);
    result[key] = body[key];
  }
  if (type === "heat_click") {
    if (!["viewportW", "viewportH", "clientX", "clientY", "scrollY", "docH"].every(key => finite(result[key])) || result.clientX > result.viewportW || result.clientY > result.viewportH || result.scrollY + result.clientY > result.docH + 1) throw new AnalyticsInputError("invalid_heat_coordinates");
    result.normX = Math.min(1, result.clientX / result.viewportW);
    result.normY = Math.min(1, (result.clientY + result.scrollY) / result.docH);
  }
  for (const key of ["itemId", "itemType", "itemName"]) {
    const candidate = valueString(body[key], key === "itemType" ? 32 : key === "itemName" ? 140 : 200);
    if (candidate && key === "itemId" && (!/^[A-Za-z0-9_.-]{1,200}$/.test(candidate)||candidate==="."||candidate==="..")) throw new AnalyticsInputError("invalid_item_id");
    if (candidate) result[key] = candidate;
  }
  if (body.reason !== undefined) {
    if (typeof body.reason !== "string" || !/^[a-zA-Z_-]{0,40}$/.test(body.reason)) throw new AnalyticsInputError("invalid_reason");
    result.reason = body.reason;
  }
  return result;
}

export async function recordAnalyticsV2(db: any, body: any, leadPayload: Record<string, unknown>, now = Date.now(), verifiedGeo?:Record<string,any>|null): Promise<{ok: true; duplicate: boolean}> {
  const event = normalizeAnalyticsEvent(body, now);
  if(verifiedGeo)event.visitorGeo=verifiedGeo;
  const viewRef = db.collection("analytics_pageviews").doc(event.pageViewId);
  const eventRef = !EPHEMERAL.has(event.type) ? db.collection("analytics_events").doc("v2_" + event.eventId) : null;
  return db.runTransaction(async (transaction: any) => {
    const viewSnap = await transaction.get(viewRef);
    const before = viewSnap.exists ? viewSnap.data() : null;
    const eventSnap = eventRef ? await transaction.get(eventRef) : null;
    if (before && ["page", "anonId", "sessionId", "device"].some(key => before[key] !== event[key]) || before && before.ts !== event.viewStartedAt) throw new AnalyticsInputError("page_view_identity_conflict", 409);
    const seen = Array.isArray(before?.seenEvents) ? before.seenEvents : [];
    if (seen.includes(event.eventId)) return { ok: true, duplicate: true };
    if (eventSnap?.exists) {
      if (eventSnap.data().pageViewId !== event.pageViewId) throw new AnalyticsInputError("event_identity_conflict", 409);
      return { ok: true, duplicate: true };
    }
    if (seen.length >= ANALYTICS_VIEW_EVENT_LIMIT) throw new AnalyticsInputError("page_view_event_limit", 429);
    const view: Record<string, any> = before || { trackingVersion: 2, pageViewId: event.pageViewId, page: event.page, device: event.device, anonId: event.anonId, sessionId: event.sessionId, ts: event.viewStartedAt, day: day(event.viewStartedAt), receivedAt: now, durationMs: 0, durationMeasured: false, scrollPercent: 0, scrollMeasured: false, viewSeen: false, final: false, quoteCtaClicks: 0, quoteStarts: 0, quoteSubmits: 0, whatsappClicks: 0, heatClicks: 0 };
    if(!view.visitorGeo&&event.visitorGeo)view.visitorGeo=event.visitorGeo;
    if(!event.visitorGeo&&view.visitorGeo)event.visitorGeo=view.visitorGeo;
    for (const key of ["previousPage", "landingPage", "quoteSourcePage", "referrerHost", "utmSource", "utmMedium", "utmCampaign"]) {
      if (!view[key] && event[key]) view[key] = event[key];
      if (view[key]) event[key] = view[key];
    }
    const firstView = event.type === "page_view" && !view.viewSeen;
    const firstQuoteStart = event.type === "quote_form_start" && !view.quoteStarts;
    if (event.type === "page_view") view.viewSeen = true;
    if (finite(event.activeDurationMs)) { view.durationMs = Math.max(positive(view.durationMs), event.activeDurationMs); view.durationMeasured = true; }
    if (finite(event.scrollPercent)) { view.scrollPercent = Math.max(positive(view.scrollPercent), event.scrollPercent); view.scrollMeasured = true; }
    if (["pagehide", "navigation", "exit"].includes(event.reason)) { view.final = true; view.finalReason = event.reason; }
    const counter = event.type === "quote_cta_click" ? "quoteCtaClicks" : event.type === "quote_form_start" ? "quoteStarts" : event.type === "quote_form_submit" ? "quoteSubmits" : WHATSAPP.has(event.type) ? "whatsappClicks" : event.type === "heat_click" ? "heatClicks" : "";
    if (counter) view[counter] = counter === "quoteStarts" ? 1 : positive(view[counter]) + 1;
    view.seenEvents = [...seen, event.eventId]; view.updatedAt = new Date(now).toISOString(); view.lastActivityAt = now;
    transaction.set(viewRef, view);
    if (eventRef && (event.type !== "page_view" || firstView) && (event.type !== "quote_form_start" || firstQuoteStart)) {
      const persisted = { ...event };
      if (event.type === "page_engagement") delete persisted.durationMs;
      transaction.create(eventRef, persisted);
    }
    if (event.type === "heat_click") {
      const pageKey = analyticsPageKey(event.page);
      const binX = Math.min(59, Math.floor(event.normX * 60)), binY = Math.min(39, Math.floor(event.normY * 40));
      transaction.set(db.collection("analytics_heatmap_bins").doc(`${pageKey}_${event.device}_${event.day}`), {page: event.page, pageKey, device: event.device, day: event.day, gridW: 60, gridH: 40, hits: FieldValue.increment(1), updatedAt: new Date(now).toISOString(), counts: {[`${binX}_${binY}`]: FieldValue.increment(1)}}, {merge:true});
    }
    const itemCounter = ({catalog_details_open:"detailsOpens",catalog_photo_view:"photoViews",catalog_whatsapp_click:"whatsappClicks"} as Record<string,string>)[event.type];
    if (itemCounter && event.itemId) transaction.set(db.collection("analytics_item_totals").doc(event.itemId), {itemId: event.itemId, ...(event.itemType ? {itemType: event.itemType} : {}), ...(event.itemName ? {itemName: event.itemName} : {}), updatedAt: new Date(now).toISOString(), [itemCounter]: FieldValue.increment(1)}, {merge:true});
    if (event.type === "quote_form_submit") {
      transaction.create(db.collection("analytics_leads").doc("v2_" + event.eventId), {leadType:event.type,page:event.page,device:event.device,ts:now,day:event.day,anonId:event.anonId,sessionId:event.sessionId,pageViewId:event.pageViewId,trackingVersion:2,previousPage:event.previousPage,landingPage:event.landingPage,quoteSourcePage:event.quoteSourcePage,...(event.itemId ? {itemId:event.itemId} : {}),...(event.itemType ? {itemType:event.itemType} : {}),...(event.itemName ? {itemName:event.itemName} : {}),...(event.visitorGeo ? {visitorGeo:event.visitorGeo} : {}),...leadPayload});
      transaction.set(db.collection("analytics_meta").doc("site"), {leadRevision:FieldValue.increment(1),lastLeadAt:now,updatedAt:new Date(now).toISOString()}, {merge:true});
    }
    return {ok:true,duplicate:false};
  });
}

export interface InsightsRange { days: number; fromDay: string; toDay: string; stamps: string[]; start: number; end: number; page: string; device: string; geoBasis:GeoBasis;city:string;state:string;period:"all"|"range"; }
export function insightsRange(query: Record<string, any>, now = Date.now()): InsightsRange {
  const calendar = (value: unknown): number | null => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = Date.parse(value + "T00:00:00Z");
    return Number.isFinite(date) && day(date) === value ? date : null;
  };
  const period=query.period===undefined||query.period===""||query.period==="range"?"range":query.period;
  if(period!=="range"&&period!=="all")throw new AnalyticsInputError("invalid_period");
  let start: number, end: number;
  if(period==="all") {
    if(query.fromDay!==undefined||query.toDay!==undefined)throw new AnalyticsInputError("ambiguous_day_range");
    start=0;end=Date.parse(day(now)+"T00:00:00Z")+ANALYTICS_DAY-1;
  }else if (query.fromDay !== undefined || query.toDay !== undefined) {
    const a = calendar(query.fromDay), b = calendar(query.toDay);
    if (a === null || b === null || a > b) throw new AnalyticsInputError("invalid_day_range");
    start = a; end = b + ANALYTICS_DAY - 1;
  } else {
    const days = query.days === undefined ? 7 : typeof query.days === "string" && /^\d+$/.test(query.days) ? Number(query.days) : query.days;
    if (!finite(days) || !Number.isInteger(days) || days < 1 || days > 90) throw new AnalyticsInputError("invalid_days");
    start = Date.parse(day(now) + "T00:00:00Z") - (days - 1) * ANALYTICS_DAY; end = Date.parse(day(now) + "T00:00:00Z") + ANALYTICS_DAY - 1;
  }
  const days = Math.round((end + 1 - start) / ANALYTICS_DAY);
  if (period!=="all"&&days > 90) throw new AnalyticsInputError("range_too_long");
  const page = query.page === undefined || query.page === "" || query.page === "all" ? "" : analyticsPage(query.page);
  if (!page && query.page !== undefined && query.page !== "" && query.page !== "all") throw new AnalyticsInputError("invalid_analytics_page");
  const device = query.device === undefined || query.device === "" ? "all" : query.device;
  if (!["all","desktop","mobile"].includes(device)) throw new AnalyticsInputError("invalid_device");
  const geo=normalizeGeoFilter(query);
  if(!geo)throw new AnalyticsInputError("invalid_geography_filter");
  return {days,fromDay:day(start),toDay:day(end),stamps:period==="all"?[]:Array.from({length:days},(_,i)=>day(start+i*ANALYTICS_DAY)),start,end,page,device,period,...geo};
}

export function normalizeLeadRecord(row:Record<string,any>,now=Date.now()) {return normalizeLead(row,analyticsPage,now);}

type RecordRow = Record<string, any>;
type Bucket = Record<string, any> & { visitorsSet:Set<string>; sessionsSet:Set<string>; conversionsSet:Set<string>; durations:number[]; scrolls:number[]; };
function newBucket(): Bucket { return {pageViews:0,quoteCtaClicks:0,quoteStarts:0,quoteSubmits:0,whatsappClicks:0,heatClicks:0,entries:0,exits:0,visitorsSet:new Set(),sessionsSet:new Set(),conversionsSet:new Set(),durations:[],scrolls:[]}; }
function identify(bucket: Bucket, row: RecordRow) { if(valueString(row.anonId,100)) bucket.visitorsSet.add(row.anonId); if(valueString(row.sessionId,100)) bucket.sessionsSet.add(row.sessionId); }
function metrics(bucket: Bucket, exitKnown:boolean) {
  return {pageViews:bucket.pageViews,views:bucket.pageViews,visitors:bucket.visitorsSet.size,sessions:bucket.sessionsSet.size,measuredViews:bucket.durations.length,avgActiveDurationMs:bucket.durations.length?Math.round(bucket.durations.reduce((a,b)=>a+b,0)/bucket.durations.length):null,avgScrollPercent:bucket.scrolls.length?round(bucket.scrolls.reduce((a,b)=>a+b,0)/bucket.scrolls.length):null,quoteCtaClicks:bucket.quoteCtaClicks,quoteStarts:bucket.quoteStarts,quoteSubmits:bucket.quoteSubmits,convertedSessions:bucket.conversionsSet.size,conversionRate:bucket.sessionsSet.size?round(bucket.conversionsSet.size/bucket.sessionsSet.size*100):null,whatsappClicks:bucket.whatsappClicks,heatClicks:bucket.heatClicks,entries:bucket.entries,exits:exitKnown?bucket.exits:null};
}

const rowDevice = (row: RecordRow): string => row.device === "desktop" || row.device === "mobile" ? row.device : finite(row.viewportW) ? row.viewportW >= 1024 ? "desktop" : "mobile" : "unknown";
const rowTime = (row: RecordRow): number | null => finite(row.ts) && row.ts >= 0 ? row.ts : null;
function rowSource(row: RecordRow, view?: RecordRow) {
  if (row.trackingVersion !== 2 && !view) return {source:"not_recorded",medium:"not_recorded",campaign:""};
  const source = sourceText(row.utmSource) || sourceText(view?.utmSource), medium = sourceText(row.utmMedium) || sourceText(view?.utmMedium), host = referrerHost(row.referrerHost) || referrerHost(view?.referrerHost);
  return {source:source||host||"direct",medium:medium||(host?"referral":source?"(not set)":"(none)"),campaign:sourceText(row.utmCampaign)||sourceText(view?.utmCampaign)};
}

export function buildAnalyticsInsights(input: {views:RecordRow[];events:RecordRow[];bins:RecordRow[];leads?:RecordRow[];truncatedCollections?:string[]}, range:InsightsRange, now=Date.now()) {
  const allViews = input.views.filter(v=>v.trackingVersion===2 && analyticsPage(v.page) && rowTime(v)!==null).map<RecordRow>(v=>({...v,page:analyticsPage(v.page),device:rowDevice(v)}));
  const viewById = new Map(allViews.map(v=>[v.pageViewId,v]));
  const sanitizedEvents = input.events.filter(e=>analyticsPage(e.page)&&rowTime(e)!==null).map<RecordRow>(e=>({...e,page:analyticsPage(e.page),device:rowDevice(e)}));
  const allLeads = (input.leads||[]).map(l=>normalizeLeadRecord(l,now)).filter((l):l is RecordRow=>l!==null);
  // All history remains a bounded read. Its visible start and chart cadence are
  // derived from actual records, never from an invented installation date.
  if(range.period==="all"){
    const times=[...allViews,...sanitizedEvents,...allLeads].map(rowTime).filter((t):t is number=>t!==null&&t<=range.end);
    for(const bin of input.bins){const stamp=valueString(bin.day,10);if(/^\d{4}-\d{2}-\d{2}$/.test(stamp)){const ts=Date.parse(stamp+"T00:00:00Z");if(Number.isFinite(ts)&&ts>=0&&ts<=range.end&&day(ts)===stamp)times.push(ts);}}
    const start=Math.floor((times.length?Math.min(...times):now)/ANALYTICS_DAY)*ANALYTICS_DAY,days=Math.round((range.end+1-start)/ANALYTICS_DAY),stamps:string[]=[];
    if(days>90){const cursor=new Date(start);cursor.setUTCDate(1);while(cursor.getTime()<=range.end){stamps.push(day(cursor.getTime()));cursor.setUTCMonth(cursor.getUTCMonth()+1);}}
    else for(let ts=start;ts<=range.end;ts+=ANALYTICS_DAY)stamps.push(day(ts));
    range={...range,start,days,fromDay:day(start),stamps};
  }
  const seriesGranularity=range.period==="all"&&range.days>90?"month":"day";
  const seriesKey=(ts:number)=>seriesGranularity==="month"?day(ts).slice(0,7)+"-01":day(ts);
  const leadById = new Map(allLeads.map(l=>[l.id,l]));
  const leadTuple = (row:RecordRow)=>[row.ts,valueString(row.sessionId,100),row.page].join("|");
  const legacyLeadIndex = new Map<string,RecordRow[]>();
  for(const lead of allLeads) {
    const tuple=leadTuple(lead);
    if(!legacyLeadIndex.has(tuple))legacyLeadIndex.set(tuple,[]);
    legacyLeadIndex.get(tuple)!.push(lead);
  }
  const quoteEventInput=sanitizedEvents.filter(e=>e.type==="quote_form_submit"),eventTuples=new Map<string,RecordRow[]>(),explicitEventLeads=new Map<string,RecordRow[]>();
  for(const event of quoteEventInput){const tuple=leadTuple(event);if(!eventTuples.has(tuple))eventTuples.set(tuple,[]);eventTuples.get(tuple)!.push(event);}
  for(const lead of allLeads)if(valueString(lead.eventId,100)){if(!explicitEventLeads.has(lead.eventId))explicitEventLeads.set(lead.eventId,[]);explicitEventLeads.get(lead.eventId)!.push(lead);}
  const matchedLeads=new Set<RecordRow>(),eventLead=new Map<RecordRow,RecordRow>();let ambiguousMatches=0;
  for(const event of quoteEventInput){
    const candidates=new Set<RecordRow>();
    for(const key of [event.leadId,event.id,event.eventId?"v2_"+event.eventId:null])if(typeof key==="string"&&leadById.has(key))candidates.add(leadById.get(key)!);
    const explicit=explicitEventLeads.get(event.eventId);if(explicit?.length===1)candidates.add(explicit[0]);else if(explicit&&explicit.length>1)ambiguousMatches++;
    let lead=candidates.size===1?[...candidates][0]:undefined;
    if(candidates.size>1)ambiguousMatches++;
    if(!lead&&candidates.size===0&&event.trackingVersion!==2){const tuple=leadTuple(event),legacy=legacyLeadIndex.get(tuple);if(legacy?.length===1&&eventTuples.get(tuple)?.length===1)lead=legacy[0];else if(legacy?.length)ambiguousMatches++;}
    if(lead&&!matchedLeads.has(lead)){eventLead.set(event,lead);matchedLeads.add(lead);}else if(lead)ambiguousMatches++;
  }
  const leadFor = (row:RecordRow):RecordRow|undefined => {
    if(row.recordOrigin==="lead_record")return typeof row.leadId==="string"?leadById.get(row.leadId)||row:row;
    return eventLead.get(row);
  };
  const quoteOrigin = (row:RecordRow) => {
    const view=viewById.get(row.pageViewId);
    return analyticsPage(row.quoteSourcePage)||analyticsPage(view?.quoteSourcePage)||analyticsPage(row.previousPage)||analyticsPage(view?.previousPage)||analyticsPage(row.landingPage)||analyticsPage(view?.landingPage)||row.page;
  };
  const placeFor = (row:RecordRow,basis:GeoBasis):AnalyticsPlace|null => {
    if(basis==="visitor")return placeFromVisitor(row.visitorGeo)||placeFromVisitor(viewById.get(row.pageViewId)?.visitorGeo);
    if(basis==="lead")return placeFromLead(leadFor(row));
    return placeFromPage(row.type==="quote_form_submit"||row.leadType==="quote_form_submit"?quoteOrigin(row):row.page);
  };
  const inRange = (r:RecordRow) => {const ts=rowTime(r);return ts!==null&&ts>=range.start&&ts<=range.end;};
  const baseMatches = (r:RecordRow) => (!range.page||r.page===range.page)&&(range.device==="all"||rowDevice(r)===range.device);
  const geoMatches = (r:RecordRow) => matchesPlace(placeFor(r,range.geoBasis),range);
  const matches = (r:RecordRow) => baseMatches(r)&&geoMatches(r);
  const views = allViews.filter(v=>v.viewSeen===true&&inRange(v)&&matches(v));
  const legacyViews = sanitizedEvents.filter(e=>e.type==="page_view"&&e.trackingVersion!==2&&inRange(e)&&matches(e));
  const actions = sanitizedEvents.filter(e=>COMMERCIAL.has(e.type)&&inRange(e)&&matches(e));
  // Standalone lead documents are evidence of a stored quotation, not invented
  // page views or navigation. Matched event/lead pairs count exactly once.
  const orphanLeads=allLeads.filter(lead=>!matchedLeads.has(lead));
  for(const lead of orphanLeads)if((inRange(lead)||range.period==="all"&&lead.ts===null)&&matches(lead))actions.push({...lead,id:"lead_"+publicAnalyticsId(lead.id),leadId:lead.id,recordOrigin:"lead_record"});
  const quoteEvents = actions.filter(e=>e.type==="quote_form_submit");
  const totals = newBucket(), pages = new Map<string,Bucket>();
  const sourceBuckets = new Map<string,Bucket & {source:string;medium:string;campaign:string}>();
  const series = new Map(range.stamps.map(stamp=>[stamp,{day:stamp,pageViews:0,quoteSubmits:0}]));
  const pageBucket = (page:string) => {if(!pages.has(page))pages.set(page,newBucket());return pages.get(page)!;};
  const sourceBucket = (r:RecordRow) => {
    const source=rowSource(r,viewById.get(r.pageViewId)),sourceKey=JSON.stringify(source);
    if(!sourceBuckets.has(sourceKey))sourceBuckets.set(sourceKey,{...newBucket(),...source});
    return sourceBuckets.get(sourceKey)!;
  };
  for(const view of [...views,...legacyViews]) {
    const pb=pageBucket(view.page),sb=sourceBucket(view);
    for(const bucket of [totals,pb,sb]){bucket.pageViews++;identify(bucket,view);}
    series.get(seriesKey(view.ts))!.pageViews++;
    if(view.trackingVersion!==2)continue;
    if(view.durationMeasured===true&&finite(view.durationMs)&&view.durationMs>=0&&view.durationMs<=MAX_ACTIVE){totals.durations.push(view.durationMs);pb.durations.push(view.durationMs);}
    if(view.scrollMeasured===true&&finite(view.scrollPercent)&&view.scrollPercent>=0&&view.scrollPercent<=100){totals.scrolls.push(view.scrollPercent);pb.scrolls.push(view.scrollPercent);}
    if(!analyticsPage(view.previousPage)){totals.entries++;pb.entries++;}
  }
  for(const event of actions) {
    const pb=event.page?pageBucket(event.page):null,sb=sourceBucket(event);
    for(const bucket of [totals,...(pb?[pb]:[]),sb]) {
      // A stored lead proves a quotation, not an independently observed visit.
      // It may convert an already observed session, but never creates one.
      if(event.recordOrigin!=="lead_record")identify(bucket,event);
      if(event.type==="quote_cta_click")bucket.quoteCtaClicks++;
      if(event.type==="quote_form_start")bucket.quoteStarts++;
      if(WHATSAPP.has(event.type))bucket.whatsappClicks++;
      if(event.type==="quote_form_submit"){
        bucket.quoteSubmits++;
        if(valueString(event.sessionId,100)&&(event.recordOrigin!=="lead_record"||bucket.sessionsSet.has(event.sessionId)))bucket.conversionsSet.add(event.sessionId);
      }
    }
    if(event.type==="quote_form_submit"&&rowTime(event)!==null)series.get(seriesKey(event.ts))!.quoteSubmits++;
  }
  // Attribution is a separate metric: a city page may send a visitor to the
  // quote form on Home, without the submission having happened on that city URL.
  for(const quote of quoteEvents){const view=viewById.get(quote.pageViewId);if(![quote.quoteSourcePage,view?.quoteSourcePage,quote.previousPage,view?.previousPage,quote.landingPage,view?.landingPage].some(value=>analyticsPage(value)))continue;const origin=quoteOrigin(quote);pageBucket(origin).attributedQuotes=(pageBucket(origin).attributedQuotes||0)+1;}
  const geoFiltered=!!(range.city||range.state);
  for(const bin of input.bins) {
    const path=analyticsPage(bin.page),stamp=valueString(bin.day,10);
    if(!path||stamp<range.fromDay||stamp>range.toDay||!baseMatches({...bin,page:path}))continue;
    // Legacy bins aggregate all visitors. They cannot answer an IP-city query.
    if(geoFiltered&&(range.geoBasis!=="page"||!matchesPlace(placeFromPage(path),range)))continue;
    const count=finite(bin.hits)&&bin.hits>=0?bin.hits:0;
    totals.heatClicks+=count;pageBucket(path).heatClicks+=count;
  }

  const sessions = new Map<string,RecordRow[]>();
  for(const view of allViews.filter(v=>v.viewSeen===true))if(valueString(view.sessionId,100)) {
    if(!sessions.has(view.sessionId))sessions.set(view.sessionId,[]);
    sessions.get(view.sessionId)!.push(view);
  }
  for(const sessionViews of sessions.values())sessionViews.sort((a,b)=>a.ts-b.ts||String(a.pageViewId).localeCompare(String(b.pageViewId)));
  const truncatedCollections=input.truncatedCollections||[];
  const completeSessions=!truncatedCollections.includes("analytics_pageviews")&&!truncatedCollections.includes("analytics_events")&&!truncatedCollections.includes("analytics_leads");
  const lastQuoteTs = new Map<string,number>();
  for(const event of [...sanitizedEvents,...orphanLeads])if(event.type==="quote_form_submit"&&rowTime(event)!==null&&valueString(event.sessionId,100))lastQuoteTs.set(event.sessionId,Math.max(lastQuoteTs.get(event.sessionId)||0,event.ts));
  let endedSessions=0,bouncedSessions=0;
  for(const [sessionId,sessionViews] of sessions) {
    const last=sessionViews[sessionViews.length-1],first=sessionViews[0];
    const activity=finite(last.lastActivityAt)?last.lastActivityAt:typeof last.updatedAt==="string"?Date.parse(last.updatedAt):finite(last.receivedAt)?last.receivedAt:last.ts;
    if(!completeSessions||!inRange(last)||!matches(last)||!Number.isFinite(activity)||now-activity<ANALYTICS_IDLE)continue;
    const knownStart=!analyticsPage(first.previousPage)&&analyticsPage(first.landingPage)===first.page;
    if(!knownStart||sessionViews.length===1&&last.durationMeasured!==true)continue;
    totals.exits++;pageBucket(last.page).exits++;endedSessions++;
    if(sessionViews.length===1&&last.durationMs<10000&&(lastQuoteTs.get(sessionId)||0)<first.ts)bouncedSessions++;
  }
  const transitionMap = new Map<string,{from:string;to:string;count:number;quoteSubmits:number}>();
  const transition = (from:string,to:string) => {
    const transitionKey=from+"\n"+to;
    if(!transitionMap.has(transitionKey))transitionMap.set(transitionKey,{from,to,count:0,quoteSubmits:0});
    return transitionMap.get(transitionKey)!;
  };
  for(const view of views){const prior=analyticsPage(view.previousPage);if(prior&&prior!==view.page)transition(prior,view.page).count++;}
  for(const event of quoteEvents){const view=viewById.get(event.pageViewId),prior=analyticsPage(event.previousPage)||analyticsPage(view?.previousPage);if(event.page&&prior&&prior!==event.page)transition(prior,event.page).quoteSubmits++;}
  const journeys = quoteEvents.filter(event=>event.page&&rowTime(event)!==null).sort((a,b)=>b.ts-a.ts).slice(0,100).map(event=> {
    const view=viewById.get(event.pageViewId);
    const previousPage=analyticsPage(event.previousPage)||analyticsPage(view?.previousPage);
    const landingPage=analyticsPage(event.landingPage)||analyticsPage(view?.landingPage);
    const quoteSourcePage=analyticsPage(event.quoteSourcePage)||analyticsPage(view?.quoteSourcePage);
    const steps=(sessions.get(event.sessionId)||[]).filter(v=>v.ts<=event.ts).map(v=>({page:v.page,ts:v.ts}));
    return {id:publicAnalyticsId(event.id)||publicAnalyticsId(event.eventId),ts:event.ts,page:event.page,previousPage:previousPage||null,landingPage:landingPage||null,quoteSourcePage:quoteSourcePage||null,device:rowDevice(event),source:rowSource(event,view).source,attributionKnown:event.trackingVersion===2&&!!view,steps:steps.slice(-20),truncatedSteps:steps.length>20};
  });
  const scrollDepth = [25,50,75,100].map(percent=>({percent,views:totals.scrolls.filter(value=>value>=percent).length,sampleViews:totals.scrolls.length,rate:totals.scrolls.length?round(totals.scrolls.filter(value=>value>=percent).length/totals.scrolls.length*100):null}));

  const geographyBuckets = new Map<string,{place:AnalyticsPlace;basis:GeoBasis;pageViews:number;quoteSubmits:number;sessions:Set<string>}>();
  const measuredSessions=new Set([...views,...legacyViews,...actions.filter(row=>row.recordOrigin!=="lead_record")].map(row=>valueString(row.sessionId,100)).filter(Boolean));
  const geoQuality = Object.fromEntries((["visitor","page","lead"] as GeoBasis[]).map(basis=>[basis,{locatedViews:0,unlocatedViews:0,foreignViews:0,locatedQuotes:0,unlocatedQuotes:0,foreignQuotes:0}])) as Record<GeoBasis,{locatedViews:number;unlocatedViews:number;foreignViews:number;locatedQuotes:number;unlocatedQuotes:number;foreignQuotes:number}>;
  const geoRecord = (row:RecordRow,basis:GeoBasis,metric:"pageViews"|"quoteSubmits") => {
    const place=placeFor(row,basis),quality=geoQuality[basis],suffix=metric==="pageViews"?"Views":"Quotes";
    if(!place||!place.state&&place.country==="BR"){quality[("unlocated"+suffix) as keyof typeof quality]++;return;}
    if(place.country!=="BR"){quality[("foreign"+suffix) as keyof typeof quality]++;return;}
    quality[("located"+suffix) as keyof typeof quality]++;
    const geoKey=JSON.stringify([basis,place.country,place.state,place.city]);
    if(!geographyBuckets.has(geoKey))geographyBuckets.set(geoKey,{place,basis,pageViews:0,quoteSubmits:0,sessions:new Set()});
    const bucket=geographyBuckets.get(geoKey)!;
    bucket[metric]++;
    if(valueString(row.sessionId,100)&&(row.recordOrigin!=="lead_record"||measuredSessions.has(row.sessionId)))bucket.sessions.add(row.sessionId);
  };
  for(const view of [...views,...legacyViews])for(const basis of ["visitor","page"] as GeoBasis[])geoRecord(view,basis,"pageViews");
  for(const quote of quoteEvents)for(const basis of ["visitor","page"] as GeoBasis[])geoRecord(quote,basis,"quoteSubmits");
  for(const quote of quoteEvents)geoRecord(quote,"lead","quoteSubmits");
  const undated=orphanLeads.filter(lead=>lead.ts===null&&matches(lead));
  const selectedLeads:RecordRow[]=[...quoteEvents,...(range.period==="all"?[]:undated.map<RecordRow>(lead=>({...lead,id:"lead_"+publicAnalyticsId(lead.id),leadId:lead.id,recordOrigin:"lead_record",outsidePeriod:true})))];
  const leadRows=selectedLeads.map(row=>{
    const lead=leadFor(row),place=placeFromLead(lead),view=viewById.get(row.pageViewId),originalId=lead?.id||row.leadId;
    const historical=row.trackingVersion!==2&&row.collectionMode!=="lead_only";
    return {id:publicAnalyticsId(row.id)||publicAnalyticsId(row.eventId),leadId:typeof originalId==="string"&&/^[A-Za-z0-9_-]{1,200}$/.test(originalId)?originalId:null,ts:rowTime(row),page:row.page||null,device:rowDevice(row),city:place?.city||null,state:place?.state||null,provenance:row.recordOrigin==="lead_record"?"lead_record":"tracked_event",eventMatched:eventLead.has(row),trackingKnown:row.trackingVersion===2&&!!view,historical,datePrecision:row.datePrecision||lead?.datePrecision||"millisecond",outsidePeriod:row.outsidePeriod===true};
  }).sort((a,b)=>(b.ts??-1)-(a.ts??-1)||a.id.localeCompare(b.id));
  const selectedTimes=quoteEvents.map(rowTime).filter((time):time is number=>time!==null);
  const observedEventSubmits=quoteEvents.filter(row=>row.recordOrigin!=="lead_record").length;
  const leadSummary={total:quoteEvents.length,matchedEvents:quoteEvents.filter(row=>eventLead.has(row)).length,historicalWithoutEvent:quoteEvents.filter(row=>row.recordOrigin==="lead_record"&&row.trackingVersion!==2&&row.collectionMode!=="lead_only").length,recordOnlySubmits:quoteEvents.length-observedEventSubmits,observedEventSubmits,withoutDate:undated.length,withoutPage:quoteEvents.filter(row=>!row.page).length,withoutDevice:quoteEvents.filter(row=>rowDevice(row)==="unknown").length,withoutLocation:quoteEvents.filter(row=>!placeFromLead(leadFor(row))).length,earliestAt:selectedTimes.length?Math.min(...selectedTimes):null,latestAt:selectedTimes.length?Math.max(...selectedTimes):null,ambiguousMatches};
  const viewPages=new Set(views.map(view=>view.page));
  const totalMetrics={...metrics(totals,completeSessions&&endedSessions>0),bounceRate:endedSessions?round(bouncedSessions/endedSessions*100):null,endedSessions};
  if(geoFiltered&&range.geoBasis!=="page")totalMetrics.heatClicks=null;
  return {
    schemaVersion:2,timezone:"UTC",period:range.period,seriesGranularity,days:range.days,fromDay:range.fromDay,toDay:range.toDay,
    filter:{page:range.page||"all",device:range.device,geoBasis:range.geoBasis,city:range.city,state:range.state},
    totals:totalMetrics,
    pages:[...pages].map(([page,bucket])=>({page,...pageMetadata(page),...metrics(bucket,completeSessions&&endedSessions>0&&viewPages.has(page)),attributedQuotes:bucket.attributedQuotes||0,heatClicks:geoFiltered&&range.geoBasis!=="page"?null:bucket.heatClicks})).sort((a,b)=>b.pageViews-a.pageViews||b.quoteSubmits-a.quoteSubmits||a.page.localeCompare(b.page)),
    series:[...series.values()],
    sources:[...sourceBuckets.values()].map(bucket=>({source:bucket.source,medium:bucket.medium,campaign:bucket.campaign,...metrics(bucket,false)})).sort((a,b)=>b.sessions-a.sessions||b.quoteSubmits-a.quoteSubmits),
    transitions:[...transitionMap.values()].sort((a,b)=>b.count-a.count||b.quoteSubmits-a.quoteSubmits),
    quoteJourneys:journeys,scrollDepth,leads:leadRows,leadSummary,
    geography:[...geographyBuckets.values()].map(bucket=>({...bucket.place,basis:bucket.basis,pageViews:bucket.basis==="lead"?null:bucket.pageViews,quoteSubmits:bucket.quoteSubmits,sessions:bucket.sessions.size})).sort((a,b)=>b.quoteSubmits-a.quoteSubmits||(b.pageViews||0)-(a.pageViews||0)||a.city.localeCompare(b.city)),
    geo:{...geoQuality,lead:{...geoQuality.lead,locatedViews:null,unlocatedViews:null,foreignViews:null}},
    quality:{legacyViews:legacyViews.length,v2Views:views.length,durationSamples:totals.durations.length,scrollSamples:totals.scrolls.length,legacyQuotes:quoteEvents.filter(e=>e.trackingVersion!==2&&e.collectionMode!=="lead_only").length,attributedQuotes:quoteEvents.filter(e=>e.trackingVersion===2&&viewById.has(e.pageViewId)).length,unidentifiedSessions:[...views,...legacyViews,...actions].filter(r=>!valueString(r.sessionId,100)).length,bounceSamples:endedSessions,quoteJourneysTruncated:quoteEvents.length>100,sessionWindowComplete:completeSessions,truncated:truncatedCollections.length>0,truncatedCollections,limit:ANALYTICS_LIMIT},
    definitions:{
      pageViews:"Visualizações registradas, incluindo o histórico compatível. Recarregar a página conta uma nova visualização.",
      sessions:"IDs de sessão observados em visualizações ou ações comerciais no período; a sessão do coletor expira após 30 minutos sem atividade.",
      avgActiveDurationMs:"Média do tempo ativo cumulativo medido por visualização v2. Abas ocultas e tempo sem atividade não são somados. Histórico sem medição fica fora da média.",
      avgScrollPercent:"Média da maior profundidade alcançada por visualização com medição de rolagem.",
      conversionRate:"Sessões com formulário de cotação enviado / sessões observadas, em percentual de 0 a 100. Não representa venda nem confirmação de recebimento no WhatsApp.",
      quoteSubmits:"Cotações registradas: união dos eventos de envio observados e dos documentos de lead sem evento correspondente, com reconciliação por identificadores ou tupla legada única. Não cria visitas, tempo ativo ou vendas.",
      leadSummary:"Total de cotações no recorte e cobertura dos registros de origem. Sem data é identificado separadamente; no histórico completo entra no total, mas nunca ganha uma data artificial na série.",
      attributedQuotes:"Cotações associadas à página de origem: quoteSourcePage, página anterior, página de entrada ou página do formulário, nessa ordem. Separadas de envios que aconteceram literalmente naquela URL.",
      sources:"Origem registrada na sessão; dados antigos sem origem permanecem como not_recorded.",
      exits:"Última página observada de sessões v2 com início conhecido e sem nova atividade há pelo menos 30 minutos. Sem amostra completa ou com dados truncados, o resultado fica indisponível.",
      bounceRate:"Entre sessões v2 encerradas e mensuráveis: uma visualização, menos de 10 segundos ativos e nenhuma cotação enviada. Percentual de 0 a 100.",
      scrollDepth:"Percentual de visualizações com rolagem medida que alcançaram cada profundidade; não mede leitura do conteúdo.",
      journeys:"Passos v2 conhecidos até cada cotação, limitados aos 20 mais recentes. Sem reconstrução inventada do histórico.",
      range:"Dias completos em UTC, inclusive as duas datas. Permanência pertence à data de início da visualização; ações comerciais à data de envio.",
      geography:"visitor: localização aproximada estimada por IP e assinada pelo servidor, sem guardar o IP. page: município da página acessada ou de origem da cotação. lead: cidade/UF declaradas no formulário; não informam a localização dos demais visitantes. Ausência de localização permanece desconhecida.",
      heatClicks:"Cliques agregados existentes não podem ser segmentados por localização do visitante ou da declaração do lead; esse recorte permanece indisponível.",
      truncation:"Quando quality.truncated=true, os resultados descrevem somente os registros carregados, nunca o total completo do período."
    }
  };
}


export async function analyticsRevision(db:any) {
  const snapshot=await db.collection("analytics_meta").doc("site").get();
  const data=snapshot.exists?snapshot.data():{};
  return {leadRevision:finite(data.leadRevision)&&data.leadRevision>=0?data.leadRevision:0,lastLeadAt:finite(data.lastLeadAt)&&data.lastLeadAt>=0?data.lastLeadAt:null};
}

const insightsCaches=new WeakMap<object,Map<string,{expiresAt:number;value:any}>>();
const leadArchiveCaches=new WeakMap<object,{expiresAt:number;revision:number;records:RecordRow[];truncated:boolean}>();
async function loadLeadArchive(db:any,revision:number,now:number){
  const cached=leadArchiveCaches.get(db);if(cached&&cached.expiresAt>now&&cached.revision===revision)return cached;
  // A numeric ts range omits old documents with string/Timestamp dates or no
  // date. Read a bounded, stable document-id window and interpret it in memory.
  let selection=db.collection("analytics_leads").orderBy("__name__","asc").limit(ANALYTICS_LIMIT+1);
  if(typeof selection.select==="function")selection=selection.select("leadType","page","pagePath","pathname","page_url","ts","createdAt","created_at","timestamp","date","day","device","viewportW","sessionId","anonId","pageViewId","eventId","trackingVersion","collectionMode","visitorGeo","quoteSourcePage","previousPage","landingPage","leadCity","leadState","city","state","lead.city","lead.state","cidade","estado","utmSource","utmMedium","utmCampaign","referrerHost");
  const snapshot=await selection.get(),value={expiresAt:now+300000,revision,records:snapshot.docs.slice(0,ANALYTICS_LIMIT).map((doc:any)=>({...doc.data(),id:doc.id})),truncated:snapshot.docs.length>ANALYTICS_LIMIT};
  leadArchiveCaches.set(db,value);return value;
}
export async function loadAnalyticsInsights(db:any, query:Record<string,any>, now=Date.now()) {
  const range=insightsRange(query,now);
  const revision=await analyticsRevision(db);
  if(!insightsCaches.has(db))insightsCaches.set(db,new Map());
  const cache=insightsCaches.get(db)!;
  const cacheKey=JSON.stringify([range.period,range.fromDay,range.toDay,range.page,range.device,range.geoBasis,range.city,range.state,revision.leadRevision]);
  const cached=cache.get(cacheKey);
  if(cached&&cached.expiresAt>now)return cached.value;
  const names=["analytics_pageviews","analytics_events","analytics_heatmap_bins"];
  const snapshots=await Promise.all(names.map(name=>{
    const context=name==="analytics_pageviews"||name==="analytics_events";
    // Numeric timestamps have a single-field index already used by the legacy
    // lead report. Newest-first keeps new conversions in a bounded live window.
    let selection=name==="analytics_heatmap_bins"
      ?db.collection(name).where("day",">=",range.fromDay).where("day","<=",range.toDay).orderBy("day","desc").limit(ANALYTICS_LIMIT+1)
      :db.collection(name).where("ts",">=",context?range.start-ANALYTICS_DAY:range.start).where("ts","<=",context?range.end+ANALYTICS_DAY:range.end).orderBy("ts","desc").limit(ANALYTICS_LIMIT+1);
    return selection.get();
  }));
  const archive=await loadLeadArchive(db,revision.leadRevision,now);
  const records=snapshots.map(snap=>snap.docs.slice(0,ANALYTICS_LIMIT).map((doc:any)=>({...doc.data(),id:doc.id})));
  const truncated=names.filter((_,i)=>snapshots[i].docs.length>ANALYTICS_LIMIT);if(archive.truncated)truncated.push("analytics_leads");
  const value={...buildAnalyticsInsights({views:records[0],events:records[1],bins:records[2],leads:archive.records,truncatedCollections:truncated},range,now),revision,generatedAt:new Date(now).toISOString(),cacheTtlSeconds:300};
  if(cache.size>=50)cache.delete(cache.keys().next().value!);
  cache.set(cacheKey,{expiresAt:now+300000,value});
  return value;
}
