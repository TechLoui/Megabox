"use client";

import { useEffect, useState } from "react";

const INTRO_ASSETS = {
  desktop: {
    src: "/intro/intro-desktop.gif",
    durationMs: 4100,
  },
  mobile: {
    src: "/intro/intro-mobile.gif",
    durationMs: 4100,
  },
};

export function IntroOverlay() {
  const [visible, setVisible] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Do not show intro in heatmap previews (admin viewer uses ?heatmap=1).
    const params = new URLSearchParams(window.location.search);
    if (params.get("heatmap") === "1") {
      setVisible(false);
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 1024px)");
    const update = () => setIsMobile(mediaQuery.matches);

    update();

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", update);
      return () => mediaQuery.removeEventListener("change", update);
    }

    mediaQuery.addListener(update);
    return () => mediaQuery.removeListener(update);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const duration = isMobile
      ? INTRO_ASSETS.mobile.durationMs
      : INTRO_ASSETS.desktop.durationMs;
    const timer = window.setTimeout(() => setVisible(false), duration);
    return () => window.clearTimeout(timer);
  }, [isMobile, visible]);

  useEffect(() => {
    if (!visible) return;
    const fallback = window.setTimeout(() => setVisible(false), 6000);
    return () => window.clearTimeout(fallback);
  }, [visible]);

  if (!mounted || !visible) return null;

  const asset = isMobile ? INTRO_ASSETS.mobile : INTRO_ASSETS.desktop;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black">
      <img
        src={asset.src}
        alt="Intro Grupo Megabox"
        className="h-full w-full object-cover"
        loading="eager"
      />
    </div>
  );
}
