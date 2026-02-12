"use client";

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8080";

const ANON_KEY = "megabox_anon_id";

const randomId = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Math.random().toString(16).slice(2)}${Date.now().toString(16)}`;
};

const getStorage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

let sessionId: string | null = null;

export type AnalyticsEventInput = {
  type: string;
  page: string;
  device?: "desktop" | "mobile";
  itemId?: string;
  itemType?: string;
  itemName?: string;
  lead?: {
    name?: string;
    company?: string;
    phone?: string;
    email?: string;
    cnpj?: string;
    state?: string;
    city?: string;
    message?: string;
    attachmentsCount?: number;
  };
  durationMs?: number;
  photoIndex?: number;
  clientX?: number;
  clientY?: number;
  viewportW?: number;
  viewportH?: number;
  scrollY?: number;
  docH?: number;
};

export const getAnonId = () => {
  const storage = getStorage();
  const existing = storage?.getItem(ANON_KEY);
  if (existing) return existing;
  const next = randomId();
  storage?.setItem(ANON_KEY, next);
  return next;
};

export const getSessionId = () => {
  if (sessionId) return sessionId;
  sessionId = randomId();
  return sessionId;
};

export const trackEvent = (input: AnalyticsEventInput) => {
  if (typeof window === "undefined") return;
  if (!input?.type || !input?.page) return;

  const device =
    input.device ?? (window.innerWidth >= 1024 ? "desktop" : "mobile");

  const payload = {
    ...input,
    device,
    anonId: getAnonId(),
    sessionId: getSessionId(),
  };

  const url = `${apiBase}/api/analytics/events`;

  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([JSON.stringify(payload)], {
        type: "application/json",
      });
      navigator.sendBeacon(url, blob);
      return;
    }
  } catch {
    // ignore
  }

  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    // ignore
  });
};
