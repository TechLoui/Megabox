import { Router } from "express";
import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";
import { AnalyticsInputError, analyticsRevision, loadAnalyticsInsights, normalizeLeadRecord, recordAnalyticsV2 } from "../analytics/v2";
import { createLocationHandler, verifyLocationToken } from "../analytics/location";
import { recordLeadOnly } from "../analytics/lead-only";

const router = Router();
router.get("/analytics/location", createLocationHandler());

const eventsCollection = firestore.collection("analytics_events");
const totalsCollection = firestore.collection("analytics_item_totals");
const leadsCollection = firestore.collection("analytics_leads");
const heatmapCollection = firestore.collection("analytics_heatmap_bins");

const GRID_W = 60;
const GRID_H = 40;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const safeString = (value: unknown, maxLen: number) => {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
};

const safeNumber = (value: unknown) => {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : undefined;
};

const toDayStamp = (ts: number) => new Date(ts).toISOString().slice(0, 10);

const safeLeadPayload = (body: any) => {
  const lead = body?.lead ?? {};
  const name = safeString(lead.name ?? body.leadName ?? body.name, 120);
  const company = safeString(lead.company ?? body.leadCompany ?? body.company, 160);
  const phone = safeString(lead.phone ?? body.leadPhone ?? body.phone, 40);
  const email = safeString(lead.email ?? body.leadEmail ?? body.email, 200);
  const cnpj = safeString(lead.cnpj ?? body.leadCnpj ?? body.cnpj, 32);
  const state = safeString(lead.state ?? body.leadState ?? body.state, 64);
  const city = safeString(lead.city ?? body.leadCity ?? body.city, 80);
  const message = safeString(lead.message ?? body.leadMessage ?? body.message, 1200);
  const attachmentsCountRaw = safeNumber(
    lead.attachmentsCount ?? body.leadAttachmentsCount ?? body.attachmentsCount
  );
  const attachmentsCount =
    typeof attachmentsCountRaw === "number"
      ? Math.min(Math.max(Math.round(attachmentsCountRaw), 0), 20)
      : undefined;

  const payload: Record<string, unknown> = {};
  if (name) payload.leadName = name;
  if (company) payload.leadCompany = company;
  if (phone) payload.leadPhone = phone;
  if (email) payload.leadEmail = email;
  if (cnpj) payload.leadCnpj = cnpj;
  if (state) payload.leadState = state;
  if (city) payload.leadCity = city;
  if (message) payload.leadMessage = message;
  if (typeof attachmentsCount === "number") payload.leadAttachmentsCount = attachmentsCount;
  return payload;
};

const pageKeyFor = (page: string) => {
  if (page === "/") return "home";
  const trimmed = page.replace(/^\//, "").replace(/\/$/, "");
  const key = trimmed.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase();
  return key || "page";
};

const deviceFor = (device: string, viewportW?: number) => {
  const normalized = device.trim().toLowerCase();
  if (normalized === "desktop" || normalized === "mobile") return normalized;
  if (typeof viewportW === "number") {
    return viewportW >= 1024 ? "desktop" : "mobile";
  }
  return "mobile";
};

const itemCounters: Record<string, keyof ItemTotals> = {
  catalog_details_open: "detailsOpens",
  catalog_photo_view: "photoViews",
  catalog_whatsapp_click: "whatsappClicks",
};

// Leads should represent a deliberate form submission (quote form), not generic
// WhatsApp clicks around the site.
const leadEventTypes = new Set(["quote_form_submit"]);

type ItemTotals = {
  itemId: string;
  itemType?: string;
  itemName?: string;
  detailsOpens?: number;
  photoViews?: number;
  whatsappClicks?: number;
  updatedAt?: string;
  createdAt?: string;
};

router.post("/analytics/events", async (req, res) => {
  const now = Date.now();
  const day = toDayStamp(now);
  const body = req.body ?? {};

  if(body.privacyMode!==undefined){
    try{return res.status(202).json(await recordLeadOnly(firestore,body,safeLeadPayload(body),now));}
    catch(error){if(error instanceof AnalyticsInputError)return res.status(error.status).json({error:error.code});throw error;}
  }

  if (body.trackingVersion !== undefined) {
    try {
      return res.status(202).json(await recordAnalyticsV2(firestore, body, safeLeadPayload(body), now, verifyLocationToken(body.geoToken,now)));
    } catch (error) {
      if (error instanceof AnalyticsInputError) return res.status(error.status).json({ error: error.code });
      throw error;
    }
  }

  const type = safeString(body.type, 64);
  const page = safeString(body.page, 200);

  if (!type || !page) {
    return res.status(400).json({ message: "type and page are required" });
  }

  const itemId = safeString(body.itemId, 200);
  const itemType = safeString(body.itemType, 32);
  const itemName = safeString(body.itemName, 140);

  const anonId = safeString(body.anonId, 80);
  const sessionId = safeString(body.sessionId, 80);

  const viewportW = safeNumber(body.viewportW);
  const viewportH = safeNumber(body.viewportH);
  const clientX = safeNumber(body.clientX);
  const clientY = safeNumber(body.clientY);
  const scrollY = safeNumber(body.scrollY);
  const docH = safeNumber(body.docH);
  const durationMs = safeNumber(body.durationMs);
  const photoIndex = safeNumber(body.photoIndex);

  const device = deviceFor(safeString(body.device, 16), viewportW);

  const normX =
    typeof clientX === "number" && typeof viewportW === "number" && viewportW > 0
      ? clamp(clientX / viewportW, 0, 1)
      : undefined;
  const normY =
    typeof clientY === "number" &&
    typeof scrollY === "number" &&
    typeof docH === "number" &&
    docH > 0
      ? clamp((clientY + scrollY) / docH, 0, 1)
      : undefined;

  // Heatmap clicks are aggregated into bins to avoid 1 doc per click in production.
  if (type === "heat_click" && typeof normX === "number" && typeof normY === "number") {
    const pageKey = pageKeyFor(page);
    const binX = clamp(Math.floor(normX * GRID_W), 0, GRID_W - 1);
    const binY = clamp(Math.floor(normY * GRID_H), 0, GRID_H - 1);
    const key = `${binX}_${binY}`;

    await heatmapCollection.doc(`${pageKey}_${device}_${day}`).set(
      {
        page,
        pageKey,
        device,
        day,
        gridW: GRID_W,
        gridH: GRID_H,
        hits: FieldValue.increment(1),
        updatedAt: new Date(now).toISOString(),
        counts: {
          [key]: FieldValue.increment(1),
        },
      },
      { merge: true }
    );

    return res.status(202).json({ ok: true });
  }

  const eventDoc: Record<string, unknown> = {
    type,
    page,
    ts: now,
    day,
    device,
    ...(anonId && { anonId }),
    ...(sessionId && { sessionId }),
    ...(itemId && { itemId }),
    ...(itemType && { itemType }),
    ...(itemName && { itemName }),
  };

  if (typeof durationMs === "number") eventDoc.durationMs = durationMs;
  if (typeof photoIndex === "number") eventDoc.photoIndex = photoIndex;

  if (typeof normX === "number" && typeof normY === "number") {
    eventDoc.normX = normX;
    eventDoc.normY = normY;
    if (typeof viewportW === "number") eventDoc.viewportW = viewportW;
    if (typeof viewportH === "number") eventDoc.viewportH = viewportH;
  }

  await eventsCollection.add(eventDoc);

  const counterField = itemCounters[type];
  if (counterField && itemId) {
    const ref = totalsCollection.doc(itemId);
    const base: Record<string, unknown> = {
      itemId,
      updatedAt: new Date(now).toISOString(),
    };
    if (itemType) base.itemType = itemType;
    if (itemName) base.itemName = itemName;
    base[counterField] = FieldValue.increment(1);

    await ref.set(
      {
        createdAt: new Date(now).toISOString(),
        ...base,
      },
      { merge: true }
    );
  }

  if (leadEventTypes.has(type)) {
    const leadRef=leadsCollection.doc();
    const batch=firestore.batch();
    batch.create(leadRef, {
      leadType: type,
      ...(itemId && { itemId }),
      ...(itemType && { itemType }),
      ...(itemName && { itemName }),
      page,
      device,
      ts: now,
      day,
      ...(anonId && { anonId }),
      ...(sessionId && { sessionId }),
      ...safeLeadPayload(body),
    });
    batch.set(firestore.collection("analytics_meta").doc("site"), {leadRevision:FieldValue.increment(1),lastLeadAt:now,updatedAt:new Date(now).toISOString()}, {merge:true});
    await batch.commit();
  }

  return res.status(202).json({ ok: true });
});

router.get("/analytics/insights", requireAuth, requireRole(["admin"]), async (req, res) => {
  try {
    res.setHeader("Cache-Control", "no-store");
    return res.json(await loadAnalyticsInsights(firestore, req.query));
  } catch (error) {
    if (error instanceof AnalyticsInputError) return res.status(error.status).json({error:error.code});
    throw error;
  }
});

router.get("/analytics/revision", requireAuth, requireRole(["admin"]), async (_req,res) => {
  res.setHeader("Cache-Control","no-store");
  return res.json(await analyticsRevision(firestore));
});

// Contact details are resolved only on an explicit, authenticated admin request.
// The statistical /insights response never contains these submitted fields.
router.get("/analytics/lead-records/:id",requireAuth,requireRole(["admin"]),async(req,res)=>{
  const id=req.params.id;
  if(typeof id!=="string"||!/^[A-Za-z0-9_-]{1,200}$/.test(id))return res.status(400).json({error:"invalid_lead_id"});
  const record=await leadsCollection.doc(id).get();
  if(!record.exists)return res.status(404).json({error:"lead_not_found"});
  const data=record.data()||{},normalized=normalizeLeadRecord({...data,id});
  if(!normalized)return res.status(404).json({error:"lead_not_found"});
  const contact=safeLeadPayload(data),lead:Record<string,unknown>={id,ts:normalized.ts,page:normalized.page||null,device:normalized.device==="unknown"?null:normalized.device,...contact,historical:normalized.trackingVersion!==2&&normalized.collectionMode!=="lead_only",attributionKnown:normalized.trackingVersion===2&&!!(normalized.quoteSourcePage||normalized.previousPage||normalized.landingPage)};
  if(!lead.leadCity&&normalized.leadCity)lead.leadCity=normalized.leadCity;
  if(!lead.leadState&&normalized.leadState)lead.leadState=normalized.leadState;
  if(normalized.trackingVersion===2)lead.trackingVersion=2;
  if(normalized.collectionMode==="lead_only")lead.collectionMode="lead_only";
  lead.datePrecision=normalized.datePrecision;
  const itemName=safeString(data.itemName,140);if(itemName)lead.itemName=itemName;
  const itemId=safeString(data.itemId,100);if(itemId)lead.itemId=itemId;
  res.setHeader("Cache-Control","no-store, private");return res.json({lead});
});

router.get(
  "/analytics/items",
  requireAuth,
  requireRole(["admin"]),
  async (_req, res) => {
    const snapshot = await totalsCollection.get();
    const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    res.json({ items });
  }
);

router.get(
  "/analytics/leads",
  requireAuth,
  requireRole(["admin"]),
  async (req, res) => {
    const limitRaw = Number((req.query.limit as string) ?? 100);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 500) : 100;
    const snapshot = await leadsCollection.orderBy("ts", "desc").limit(limit).get();
    const leads = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    res.json({ leads });
  }
);

router.get(
  "/analytics/report",
  requireAuth,
  requireRole(["admin"]),
  async (req, res) => {
    const leadLimitRaw = Number((req.query.leadLimit as string) ?? 200);
    const leadLimit = Number.isFinite(leadLimitRaw)
      ? Math.min(Math.max(leadLimitRaw, 0), 1000)
      : 200;

    const now = Date.now();
    const MS_PER_DAY = 24 * 60 * 60 * 1000;
    const MAX_DAYS = 90;

    const parseDayStamp = (value: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
      const ts = Date.parse(`${value}T00:00:00Z`);
      return Number.isFinite(ts) ? ts : null;
    };

    const fromDayParam = safeString(req.query.fromDay, 10);
    const toDayParam = safeString(req.query.toDay, 10);

    let days = 7;
    let fromDay = "";
    let toDay = "";
    let startTs = 0;
    let dayStamps: string[] = [];

    if (fromDayParam && toDayParam) {
      const parsedFrom = parseDayStamp(fromDayParam);
      const parsedTo = parseDayStamp(toDayParam);
      if (parsedFrom === null || parsedTo === null) {
        return res.status(400).json({ error: "invalid_day_range" });
      }

      let start = parsedFrom;
      let end = parsedTo;
      if (start > end) {
        [start, end] = [end, start];
      }

      const computedDays = Math.floor((end - start) / MS_PER_DAY) + 1;
      if (computedDays < 1) {
        return res.status(400).json({ error: "invalid_day_range" });
      }
      if (computedDays > MAX_DAYS) {
        return res.status(400).json({ error: "range_too_long", maxDays: MAX_DAYS });
      }

      days = computedDays;
      startTs = start;
      fromDay = toDayStamp(start);
      toDay = toDayStamp(end);
      dayStamps = Array.from({ length: days }).map((_, index) =>
        toDayStamp(startTs + index * MS_PER_DAY)
      );
    } else {
      const daysRaw = Number((req.query.days as string) ?? 7);
      days = Number.isFinite(daysRaw) ? Math.min(Math.max(daysRaw, 1), MAX_DAYS) : 7;

      startTs = now - (days - 1) * MS_PER_DAY;
      fromDay = toDayStamp(startTs);
      toDay = toDayStamp(now);
      dayStamps = Array.from({ length: days }).map((_, index) =>
        toDayStamp(startTs + index * MS_PER_DAY)
      );
    }

    type SeriesEntry = {
      day: string;
      pageViewsHome: number;
      pageViewsCatalog: number;
      heatClicksHome: number;
      heatClicksCatalog: number;
      siteWhatsappClicks: number;
      catalogWhatsappClicks: number;
      quoteFormSubmits: number;
      detailsOpens: number;
      photoViews: number;
    };

    type LeadEntry = {
      id: string;
      leadType: string;
      page: string;
      device: string;
      ts: number;
      day: string;
      itemId?: string;
      itemType?: string;
      itemName?: string;
      leadName?: string;
      leadCompany?: string;
      leadPhone?: string;
      leadEmail?: string;
      leadCnpj?: string;
      leadState?: string;
      leadCity?: string;
      leadMessage?: string;
      leadAttachmentsCount?: number;
    };

    type ItemEntry = {
      itemId: string;
      itemType?: string;
      itemName?: string;
      detailsOpens: number;
      photoViews: number;
      whatsappClicks: number;
      quoteFormSubmits: number;
    };

    const seriesMap = new Map<string, SeriesEntry>();
    dayStamps.forEach((day) => {
      seriesMap.set(day, {
        day,
        pageViewsHome: 0,
        pageViewsCatalog: 0,
        heatClicksHome: 0,
        heatClicksCatalog: 0,
        siteWhatsappClicks: 0,
        catalogWhatsappClicks: 0,
        quoteFormSubmits: 0,
        detailsOpens: 0,
        photoViews: 0,
      });
    });

    const uniqueVisitors = new Set<string>();
    const uniqueSessions = new Set<string>();
    let detailsCloseCount = 0;
    let detailsCloseDurationTotal = 0;

    const itemMap = new Map<string, ItemEntry>();
    let limitedLeads: LeadEntry[] = [];

    const eventsSnapshot = await eventsCollection
      .where("day", ">=", fromDay)
      .where("day", "<=", toDay)
      .get();

    eventsSnapshot.docs.forEach((doc) => {
      const data = doc.data() as any;
      const type = safeString(data.type, 64);
      const page = safeString(data.page, 200);
      const day = safeString(data.day, 16);
      const device = deviceFor(safeString(data.device, 16), undefined);

      if (!type || !page || !day) return;

      const entry = seriesMap.get(day);
      if (!entry) return;

      const anonId = safeString(data.anonId, 80);
      const sessionId = safeString(data.sessionId, 80);
      const itemId = safeString(data.itemId, 200);
      const itemType = safeString(data.itemType, 32);
      const itemName = safeString(data.itemName, 140);
      const durationMs = safeNumber(data.durationMs);

      if (type === "page_view") {
        if (anonId) uniqueVisitors.add(anonId);
        if (sessionId) uniqueSessions.add(sessionId);
        if (page === "/") entry.pageViewsHome += 1;
        if (page === "/catalogo") entry.pageViewsCatalog += 1;
      }

      if (type === "site_whatsapp_click") {
        entry.siteWhatsappClicks += 1;
      }

      if (type === "catalog_whatsapp_click") {
        entry.catalogWhatsappClicks += 1;
      }

      if (type === "quote_form_submit") {
        entry.quoteFormSubmits += 1;
      }

      if (type === "catalog_details_open") {
        entry.detailsOpens += 1;
      }

      if (type === "catalog_photo_view") {
        entry.photoViews += 1;
      }

      if (type === "catalog_details_close" && typeof durationMs === "number") {
        detailsCloseCount += 1;
        detailsCloseDurationTotal += durationMs;
      }

      if (
        (type === "catalog_details_open" ||
          type === "catalog_photo_view" ||
          type === "catalog_whatsapp_click") &&
        itemId
      ) {
        const existing = itemMap.get(itemId) ?? {
          itemId,
          detailsOpens: 0,
          photoViews: 0,
          whatsappClicks: 0,
          quoteFormSubmits: 0,
        };
        if (itemType) existing.itemType = itemType;
        if (itemName) existing.itemName = itemName;
        if (type === "catalog_details_open") existing.detailsOpens += 1;
        if (type === "catalog_photo_view") existing.photoViews += 1;
        if (type === "catalog_whatsapp_click") existing.whatsappClicks += 1;
        itemMap.set(itemId, existing);
      }

    });

    // Add heat click totals from aggregated bins.
    const homeKey = pageKeyFor("/");
    const catalogKey = pageKeyFor("/catalogo");
    const heatRefs = dayStamps.flatMap((day) => [
      heatmapCollection.doc(`${homeKey}_desktop_${day}`),
      heatmapCollection.doc(`${homeKey}_mobile_${day}`),
      heatmapCollection.doc(`${catalogKey}_desktop_${day}`),
      heatmapCollection.doc(`${catalogKey}_mobile_${day}`),
    ]);

    const heatSnapshots = await firestore.getAll(...heatRefs);
    heatSnapshots.forEach((snap) => {
      if (!snap.exists) return;
      const data = snap.data() as any;
      const day = safeString(data.day, 16);
      const page = safeString(data.page, 200);
      const hitsValue = typeof data.hits === "number" ? data.hits : Number(data.hits);
      const hits = Number.isFinite(hitsValue) ? hitsValue : 0;
      if (!day || !hits) return;

      const entry = seriesMap.get(day);
      if (!entry) return;
      if (page === "/") entry.heatClicksHome += hits;
      if (page === "/catalogo") entry.heatClicksCatalog += hits;
    });

    if (leadLimit) {
      const startRangeTs = Date.parse(`${fromDay}T00:00:00Z`);
      const endRangeTs = Date.parse(`${toDay}T00:00:00Z`) + MS_PER_DAY - 1;

      if (Number.isFinite(startRangeTs) && Number.isFinite(endRangeTs)) {
        const leadsSnapshot = await leadsCollection
          .where("ts", ">=", startRangeTs)
          .where("ts", "<=", endRangeTs)
          .orderBy("ts", "desc")
          .limit(leadLimit)
          .get();

        limitedLeads = leadsSnapshot.docs
          .map((doc) => {
            const data = doc.data() as any;
            const leadType = safeString(data.leadType, 64);
            const page = safeString(data.page, 200);
            const day = safeString(data.day, 16);
            const device = deviceFor(safeString(data.device, 16), undefined);
            const ts = typeof data.ts === "number" ? data.ts : safeNumber(data.ts) ?? now;
            const itemId = safeString(data.itemId, 200);
            const itemType = safeString(data.itemType, 32);
            const itemName = safeString(data.itemName, 140);

            const leadName = safeString(data.leadName, 120);
            const leadCompany = safeString(data.leadCompany, 160);
            const leadPhone = safeString(data.leadPhone, 40);
            const leadEmail = safeString(data.leadEmail, 200);
            const leadCnpj = safeString(data.leadCnpj, 32);
            const leadState = safeString(data.leadState, 64);
            const leadCity = safeString(data.leadCity, 80);
            const leadMessage = safeString(data.leadMessage, 1200);
            const leadAttachmentsCount = safeNumber(data.leadAttachmentsCount);

            if (!leadType) return null;

            const entry: LeadEntry = {
              id: doc.id,
              leadType,
              page,
              device,
              ts,
              day: day || toDayStamp(ts),
              ...(itemId && { itemId }),
              ...(itemType && { itemType }),
              ...(itemName && { itemName }),
              ...(leadName && { leadName }),
              ...(leadCompany && { leadCompany }),
              ...(leadPhone && { leadPhone }),
              ...(leadEmail && { leadEmail }),
              ...(leadCnpj && { leadCnpj }),
              ...(leadState && { leadState }),
              ...(leadCity && { leadCity }),
              ...(leadMessage && { leadMessage }),
              ...(typeof leadAttachmentsCount === "number" && {
                leadAttachmentsCount,
              }),
            };

            return entry;
          })
          .filter(Boolean) as LeadEntry[];
      }
    }

    const series = dayStamps.map((day) => seriesMap.get(day)!);

    const totals = series.reduce(
      (acc, day) => {
        acc.pageViewsHome += day.pageViewsHome;
        acc.pageViewsCatalog += day.pageViewsCatalog;
        acc.heatClicksHome += day.heatClicksHome;
        acc.heatClicksCatalog += day.heatClicksCatalog;
        acc.siteWhatsappClicks += day.siteWhatsappClicks;
        acc.catalogWhatsappClicks += day.catalogWhatsappClicks;
        acc.quoteFormSubmits += day.quoteFormSubmits;
        acc.detailsOpens += day.detailsOpens;
        acc.photoViews += day.photoViews;
        return acc;
      },
      {
        pageViewsHome: 0,
        pageViewsCatalog: 0,
        heatClicksHome: 0,
        heatClicksCatalog: 0,
        siteWhatsappClicks: 0,
        catalogWhatsappClicks: 0,
        quoteFormSubmits: 0,
        detailsOpens: 0,
        photoViews: 0,
      }
    );

    const avgDetailsDurationMs =
      detailsCloseCount > 0
        ? Math.round(detailsCloseDurationTotal / detailsCloseCount)
        : 0;

    const items = Array.from(itemMap.values()).sort((a, b) => {
      if (b.whatsappClicks !== a.whatsappClicks) return b.whatsappClicks - a.whatsappClicks;
      if (b.detailsOpens !== a.detailsOpens) return b.detailsOpens - a.detailsOpens;
      return (a.itemName ?? a.itemId).localeCompare(b.itemName ?? b.itemId);
    });

    return res.json({
      days,
      fromDay,
      toDay,
      totals: {
        ...totals,
        uniqueVisitors: uniqueVisitors.size,
        uniqueSessions: uniqueSessions.size,
        avgDetailsDurationMs,
      },
      series,
      items,
      leads: limitedLeads,
    });
  }
);

router.get(
  "/analytics/heatmap",
  requireAuth,
  requireRole(["admin"]),
  async (req, res) => {
    const page = safeString(req.query.page, 200) || "/";
    const device = deviceFor(safeString(req.query.device, 16), undefined);

    const now = Date.now();
    const MS_PER_DAY = 24 * 60 * 60 * 1000;
    const MAX_DAYS = 90;

    const parseDayStamp = (value: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
      const ts = Date.parse(`${value}T00:00:00Z`);
      return Number.isFinite(ts) ? ts : null;
    };

    const fromDayParam = safeString(req.query.fromDay, 10);
    const toDayParam = safeString(req.query.toDay, 10);

    let days = 7;
    let fromDay = "";
    let toDay = "";
    let dayStamps: string[] = [];

    if (fromDayParam && toDayParam) {
      const parsedFrom = parseDayStamp(fromDayParam);
      const parsedTo = parseDayStamp(toDayParam);
      if (parsedFrom === null || parsedTo === null) {
        return res.status(400).json({ error: "invalid_day_range" });
      }

      let start = parsedFrom;
      let end = parsedTo;
      if (start > end) {
        [start, end] = [end, start];
      }

      const computedDays = Math.floor((end - start) / MS_PER_DAY) + 1;
      if (computedDays < 1) {
        return res.status(400).json({ error: "invalid_day_range" });
      }
      if (computedDays > MAX_DAYS) {
        return res.status(400).json({ error: "range_too_long", maxDays: MAX_DAYS });
      }

      days = computedDays;
      fromDay = toDayStamp(start);
      toDay = toDayStamp(end);
      dayStamps = Array.from({ length: days }).map((_, index) =>
        toDayStamp(start + index * MS_PER_DAY)
      );
    } else {
      const daysRaw = Number((req.query.days as string) ?? 7);
      days = Number.isFinite(daysRaw) ? Math.min(Math.max(daysRaw, 1), MAX_DAYS) : 7;

      const startTs = now - (days - 1) * MS_PER_DAY;
      fromDay = toDayStamp(startTs);
      toDay = toDayStamp(now);
      dayStamps = Array.from({ length: days }).map((_, index) =>
        toDayStamp(startTs + index * MS_PER_DAY)
      );
    }

    const pageKey = pageKeyFor(page);
    const refs = dayStamps.map((day) => heatmapCollection.doc(`${pageKey}_${device}_${day}`));
    const snapshots = await firestore.getAll(...refs);

    const totals: Record<string, number> = {};
    let hits = 0;
    snapshots.forEach((snap) => {
      if (!snap.exists) return;
      const data = snap.data() ?? {};
      const counts = data.counts as Record<string, number> | undefined;
      if (typeof data.hits === "number") hits += data.hits;
      if (!counts) return;
      Object.entries(counts).forEach(([key, value]) => {
        const count = typeof value === "number" ? value : Number(value);
        if (!Number.isFinite(count)) return;
        totals[key] = (totals[key] ?? 0) + count;
      });
    });

    const max = Object.values(totals).reduce((acc, value) => Math.max(acc, value), 0);

    res.json({
      page,
      device,
      days,
      fromDay,
      toDay,
      gridW: GRID_W,
      gridH: GRID_H,
      hits,
      max,
      counts: totals,
    });
  }
);

export default router;
