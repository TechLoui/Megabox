"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { trackEvent } from "@/lib/analytics";

const TRACKED_PAGES = new Set([
  "/",
  "/catalogo",
  "/quem-somos",
  "/produtos-e-servicos",
  "/cadastro/cliente",
]);

const shouldTrackPath = (pathname: string) => TRACKED_PAGES.has(pathname);

export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const lastClickSentAt = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isHeatmapPreview =
      new URLSearchParams(window.location.search).get("heatmap") === "1";

    if (isHeatmapPreview) {
      document.documentElement.dataset.heatmapPreview = "1";
    } else {
      delete document.documentElement.dataset.heatmapPreview;
    }
  }, [pathname]);

  useEffect(() => {
    if (!shouldTrackPath(pathname)) return;
    const isHeatmapPreview =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("heatmap") === "1";
    if (isHeatmapPreview) return;
    trackEvent({ type: "page_view", page: pathname });
  }, [pathname]);

  useEffect(() => {
    if (!shouldTrackPath(pathname)) return;
    const isHeatmapPreview =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("heatmap") === "1";
    if (isHeatmapPreview) return;

    const handler = (event: MouseEvent) => {
      const now = Date.now();
      // Avoid accidental double submits on nested targets / synthetic events.
      if (now - lastClickSentAt.current < 120) return;
      lastClickSentAt.current = now;

      const doc = document.documentElement;
      const scrollY = window.scrollY || doc.scrollTop || 0;
      const docH = doc.scrollHeight || 0;

      trackEvent({
        type: "heat_click",
        page: pathname,
        clientX: event.clientX,
        clientY: event.clientY,
        viewportW: window.innerWidth,
        viewportH: window.innerHeight,
        scrollY,
        docH,
      });
    };

    document.addEventListener("click", handler, true);
    return () => document.removeEventListener("click", handler, true);
  }, [pathname]);

  return <>{children}</>;
}
