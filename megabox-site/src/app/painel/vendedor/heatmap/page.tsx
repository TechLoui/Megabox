"use client";

import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@/components/auth/auth-provider";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8080";

type HeatmapResponse = {
  page: string;
  device: string;
  days: number;
  fromDay?: string;
  toDay?: string;
  gridW: number;
  gridH: number;
  hits: number;
  max: number;
  counts: Record<string, number>;
};

const pageOptions = [
  { label: "Home", value: "/" },
  { label: "Catalogo", value: "/catalogo" },
  { label: "Quem Somos", value: "/quem-somos" },
  { label: "Paletes", value: "/paletes" },
  { label: "Chapatex", value: "/chapatex" },
  { label: "Produtos e Servicos (legado)", value: "/produtos-e-servicos" },
  { label: "Cadastro (Cliente)", value: "/cadastro/cliente" },
] as const;

type HeatmapPage = (typeof pageOptions)[number]["value"];

const deviceOptions: Array<{ label: string; value: "desktop" | "mobile" }> = [
  { label: "Desktop", value: "desktop" },
  { label: "Mobile", value: "mobile" },
];

const previewDefaults = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 820 },
} as const;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const buildCellColor = (count: number, max: number) => {
  if (!max) return "transparent";
  const ratio = clamp(count / max, 0, 1);
  const intensity = Math.pow(ratio, 0.85);
  const hue = 220 - intensity * 220; // cold (blue) -> hot (red)
  // Keep a faint "wash" across the whole page so the heatmap feels continuous.
  const baseAlpha = 0.07;
  const alpha = baseAlpha + intensity * (0.9 - baseAlpha);
  return `hsla(${hue}, 92%, 55%, ${alpha})`;
};

export default function HeatmapViewerPage() {
  const { getToken, role } = useAuth();
  const router = useRouter();
  const search = typeof window !== "undefined" ? window.location.search : "";
  const urlParams = useMemo(() => new URLSearchParams(search), [search]);

  const pageParam = urlParams.get("page");
  const deviceParam = urlParams.get("device");
  const daysParam = urlParams.get("days"); // legacy
  const fromDayParam = urlParams.get("fromDay");
  const toDayParam = urlParams.get("toDay");

  const isHeatmapPage = (value: string | null): value is HeatmapPage =>
    Boolean(value && pageOptions.some((option) => option.value === value));

  const page: HeatmapPage = isHeatmapPage(pageParam) ? pageParam : "/";
  const device: "desktop" | "mobile" = deviceParam === "mobile" ? "mobile" : "desktop";

  const isDayStamp = (value: string | null) =>
    Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));

  const legacyDays = [7, 14, 30].includes(Number(daysParam)) ? Number(daysParam) : 7;
  const defaultToDay = new Date().toISOString().slice(0, 10);
  const defaultFromDay = new Date(
    Date.now() - (legacyDays - 1) * 24 * 60 * 60 * 1000
  )
    .toISOString()
    .slice(0, 10);

  const hasValidRange = isDayStamp(fromDayParam) && isDayStamp(toDayParam);
  const fromDay = hasValidRange ? (fromDayParam as string) : defaultFromDay;
  const toDay = hasValidRange ? (toDayParam as string) : defaultToDay;

  const rangeDays = useMemo(() => {
    const MS_PER_DAY = 24 * 60 * 60 * 1000;
    const fromTs = Date.parse(`${fromDay}T00:00:00Z`);
    const toTs = Date.parse(`${toDay}T00:00:00Z`);
    if (!Number.isFinite(fromTs) || !Number.isFinite(toTs)) return legacyDays;
    const start = Math.min(fromTs, toTs);
    const end = Math.max(fromTs, toTs);
    return Math.floor((end - start) / MS_PER_DAY) + 1;
  }, [fromDay, toDay, legacyDays]);

  const updateQuery = (
    next: Partial<{
      page: HeatmapPage;
      device: "desktop" | "mobile";
      fromDay: string;
      toDay: string;
    }>
  ) => {
    const params = new URLSearchParams(urlParams.toString());
    // No longer configurable; keep the URL clean if older links include these.
    params.delete("vw");
    params.delete("vh");
    params.delete("days");
    if (next.page) params.set("page", next.page);
    if (next.device) params.set("device", next.device);
    if (typeof next.fromDay === "string") params.set("fromDay", next.fromDay);
    if (typeof next.toDay === "string") params.set("toDay", next.toDay);
    router.replace(`?${params.toString()}`);
  };

  const previewWidth =
    device === "mobile" ? previewDefaults.mobile.width : previewDefaults.desktop.width;
  const previewHeight =
    device === "mobile" ? previewDefaults.mobile.height : previewDefaults.desktop.height;

  const previewHostRef = useRef<HTMLDivElement | null>(null);
  const [fitScale, setFitScale] = useState(1);
  const fitScaleRef = useRef(1);

  useEffect(() => {
    fitScaleRef.current = fitScale;
  }, [fitScale]);

  useEffect(() => {
    const host = previewHostRef.current;
    if (!host || typeof ResizeObserver === "undefined") return;

    let raf = 0;
    const computeScale = () => {
      const width = host.clientWidth || 0;
      const next =
        width && previewWidth ? clamp(width / previewWidth, 0.2, 1) : 1;
      setFitScale((prev) => (Math.abs(prev - next) > 0.01 ? next : prev));
    };

    const schedule = () => {
      if (raf) window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(computeScale);
    };

    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(host);

    return () => {
      observer.disconnect();
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [previewWidth]);

  useEffect(() => {
    // Ensure defaults exist to make the URL shareable.
    const params = new URLSearchParams(
      typeof window !== "undefined" ? window.location.search : ""
    );
    let changed = false;
    if (!params.get("page")) {
      params.set("page", page);
      changed = true;
    }
    if (!params.get("device")) {
      params.set("device", device);
      changed = true;
    }
    const hasValidRangeParams =
      isDayStamp(params.get("fromDay")) && isDayStamp(params.get("toDay"));
    if (!hasValidRangeParams) {
      params.set("fromDay", defaultFromDay);
      params.set("toDay", defaultToDay);
      changed = true;
    }
    if (params.has("days")) {
      params.delete("days");
      changed = true;
    }
    if (params.has("vw")) {
      params.delete("vw");
      changed = true;
    }
    if (params.has("vh")) {
      params.delete("vh");
      changed = true;
    }
    if (changed) {
      router.replace(`?${params.toString()}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [heatmap, setHeatmap] = useState<HeatmapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const heatmapRef = useRef<HeatmapResponse | null>(null);

  useEffect(() => {
    heatmapRef.current = heatmap;
  }, [heatmap]);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [docHeight, setDocHeight] = useState(1600);
  const [iframeScrollY, setIframeScrollY] = useState(0);
  const heightTimerRef = useRef<number | null>(null);
  const heightObserverRef = useRef<MutationObserver | null>(null);
  const iframeCleanupRef = useRef<(() => void) | null>(null);
  const previewHeightRef = useRef(previewHeight);

  type HoverInfo = {
    binX: number;
    binY: number;
    count: number;
    percentX: number;
    percentY: number;
  };

  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [hoverPoint, setHoverPoint] = useState<{ x: number; y: number } | null>(null);
  const [overlayOpacity, setOverlayOpacity] = useState(0.85);

  useEffect(() => {
    previewHeightRef.current = previewHeight;
  }, [previewHeight]);

  const scaledPreviewWidth = Math.max(1, Math.round(previewWidth * fitScale));
  const scaledPreviewHeight = Math.max(1, Math.round(previewHeight * fitScale));

  const previewSrc = useMemo(() => {
    return `${page}?heatmap=1`;
  }, [page]);
  const panelBasePath = role === "admin" ? "/painel/administrador" : "/painel/vendedor";

  const fetchHeatmap = async () => {
    setError(null);
    setLoading(true);
    try {
      const token = await getToken();
      if (!token) {
        throw new Error("Sem token");
      }
      const query = new URLSearchParams({
        page,
        device,
        fromDay,
        toDay,
      });

      const res = await fetch(`${apiBase}/api/analytics/heatmap?${query.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        throw new Error("heatmap fetch failed");
      }
      const data = (await res.json()) as HeatmapResponse;
      setHeatmap(data);
    } catch {
      setHeatmap(null);
      setError("NÃ£o foi possÃ­vel carregar o mapa de calor.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHeatmap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, device, fromDay, toDay]);

  useEffect(() => {
    return () => {
      if (heightTimerRef.current) {
        window.clearInterval(heightTimerRef.current);
      }
      heightObserverRef.current?.disconnect();
      iframeCleanupRef.current?.();
    };
  }, []);

  const measureDocumentHeight = () => {
    try {
      const doc = iframeRef.current?.contentDocument?.documentElement;
      const next = doc?.scrollHeight ?? 0;
      if (!next) return;
      setDocHeight((prev) => (Math.abs(next - prev) > 4 ? next : prev));
    } catch {
      // ignore
    }
  };

  const handleIframeLoad = () => {
    measureDocumentHeight();
    iframeCleanupRef.current?.();

    try {
      heightObserverRef.current?.disconnect();
      const docEl = iframeRef.current?.contentDocument?.documentElement;
      if (docEl) {
        const observer = new MutationObserver(() => {
          measureDocumentHeight();
        });
        observer.observe(docEl, {
          subtree: true,
          childList: true,
          attributes: true,
          characterData: true,
        });
        heightObserverRef.current = observer;
      }
    } catch {
      // ignore
    }

    // Content might still be loading; measure a few more times.
    let tries = 0;
    if (heightTimerRef.current) {
      window.clearInterval(heightTimerRef.current);
    }
    const timer = window.setInterval(() => {
      tries += 1;
      measureDocumentHeight();
      if (tries >= 32) {
        window.clearInterval(timer);
      }
    }, 400);
    heightTimerRef.current = timer;

    try {
      const win = iframeRef.current?.contentWindow;
      const doc = iframeRef.current?.contentDocument;
      if (!win || !doc) return;

      const docEl = doc.documentElement;

      const handleScroll = () => {
        const safeDocH = docEl.scrollHeight || 0;
        const maxScroll = Math.max(0, safeDocH - (previewHeightRef.current || 0));
        setIframeScrollY(clamp(win.scrollY || 0, 0, maxScroll));
      };

      const handleMouseMove = (event: MouseEvent) => {
        const active = heatmapRef.current;
        if (!active || !active.gridW || !active.gridH) {
          setHoverInfo(null);
          setHoverPoint(null);
          return;
        }

        const viewportW = win.innerWidth || previewWidth || 1;
        const safeDocH = docEl.scrollHeight || 1;
        const pageX = event.clientX;
        const pageY = event.clientY + (win.scrollY || 0);

        const relX = clamp(pageX / viewportW, 0, 1);
        const relY = clamp(pageY / safeDocH, 0, 1);
        const binX = clamp(Math.floor(relX * active.gridW), 0, active.gridW - 1);
        const binY = clamp(Math.floor(relY * active.gridH), 0, active.gridH - 1);
        const key = `${binX}_${binY}`;
        const count = active.counts?.[key] ?? 0;

        if (!count) {
          setHoverInfo(null);
          setHoverPoint(null);
          return;
        }

        setHoverInfo({
          binX,
          binY,
          count,
          percentX: relX * 100,
          percentY: relY * 100,
        });

        const scale = fitScaleRef.current || 1;
        setHoverPoint({
          x: clamp(event.clientX, 0, viewportW) * scale,
          y: clamp(event.clientY, 0, previewHeightRef.current || 1) * scale,
        });
      };

      const handleMouseLeave = () => {
        setHoverInfo(null);
        setHoverPoint(null);
      };
      const preventClicks = (event: MouseEvent) => {
        event.preventDefault();
        event.stopPropagation();
      };

      handleScroll();
      win.addEventListener("scroll", handleScroll, { passive: true });
      docEl.addEventListener("mousemove", handleMouseMove, { passive: true });
      docEl.addEventListener("mouseleave", handleMouseLeave);
      doc.addEventListener("click", preventClicks, true);

      iframeCleanupRef.current = () => {
        win.removeEventListener("scroll", handleScroll);
        docEl.removeEventListener("mousemove", handleMouseMove);
        docEl.removeEventListener("mouseleave", handleMouseLeave);
        doc.removeEventListener("click", preventClicks, true);
      };
    } catch {
      // ignore
    }
  };

  const legend = (
    <div className="mt-4 space-y-3">
      <div className="h-3 w-full rounded-full bg-gradient-to-r from-[#2d78ff]/40 via-[#f6b93b]/50 to-[#d63031]/60" />
      <div className="flex items-center justify-between text-[11px] text-[#6b6275]">
        <span>Baixa interacao</span>
        <span>Alta interacao</span>
      </div>
      <div className="grid gap-2 text-[11px] text-[#5f5668]">
        {[
          { label: "Azul: baixa interacao", ratio: 0.12 },
          { label: "Amarelo: media interacao", ratio: 0.65 },
          { label: "Vermelho: alta interacao", ratio: 0.95 },
        ].map((item) => {
          const max = heatmap?.max && heatmap.max > 0 ? heatmap.max : 100;
          return (
            <span key={item.label} className="flex items-center gap-2">
              <span
                className="h-3 w-3 rounded-full border border-white/60"
                style={{
                  backgroundColor: buildCellColor(Math.round(max * item.ratio), max),
                }}
              />
              <span>{item.label}</span>
            </span>
          );
        })}
      </div>
      <p className="text-[11px] text-[#6b6275]">
        Cores relativas ao ponto mais clicado (pico) do perÃ­odo.
      </p>
    </div>
  );

  const topHotspots = useMemo(() => {
    if (!heatmap) return [];
    const entries = Object.entries(heatmap.counts ?? {})
      .map(([key, value]) => ({ key, count: Number(value) || 0 }))
      .filter((entry) => entry.count > 0);

    entries.sort((a, b) => b.count - a.count);
    return entries.slice(0, 12).map((entry) => {
      const [xRaw, yRaw] = entry.key.split("_");
      const binX = Number(xRaw) || 0;
      const binY = Number(yRaw) || 0;
      const percentX = ((binX + 0.5) / (heatmap.gridW || 1)) * 100;
      const percentY = ((binY + 0.5) / (heatmap.gridH || 1)) * 100;
      return { ...entry, binX, binY, percentX, percentY };
    });
  }, [heatmap]);

  return (
    <div className="mesh-bg min-h-screen">
      <header className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-6 px-6 py-6">
        <Link href={panelBasePath} className="flex items-center gap-3">
            <Image
              src="/imagens_megabox/logo%20minimalista.png"
              alt="Grupo Megabox"
              width={48}
              height={48}
              className="h-12 w-12"
            />
          <div className="text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
              Visualizador
            </p>
            <p className="text-[11px] text-[#5f5668]">Mapa de calor</p>
          </div>
        </Link>

        <div className="flex flex-wrap items-center justify-end gap-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#5f5668]">
          <button
            type="button"
            onClick={fetchHeatmap}
            className="rounded-full border border-[#730790]/25 bg-white/80 px-4 py-2 text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
          >
            Atualizar
          </button>
          <Link
            href={panelBasePath}
            className="rounded-full border border-[#730790]/20 bg-white/80 px-4 py-2 text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
          >
            Voltar
          </Link>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1400px] gap-8 px-6 pb-16 lg:grid-cols-[1fr_360px]">
        <section className="space-y-4">
          <div className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Preview
                </p>
                <p className="mt-2 text-sm text-[#5f5668]">
                  Selecione uma pagina e veja os cliques sobrepostos.
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-3 text-xs text-[#5f5668]">
                <label className="flex flex-col gap-2">
                  PÃ¡gina
                  <select
                    value={page}
                    onChange={(event) =>
                      updateQuery({ page: event.target.value as HeatmapPage })
                    }
                    className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                  >
                    {pageOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-2">
                  Dispositivo
                  <select
                    value={device}
                    onChange={(event) =>
                      updateQuery({
                        device: event.target.value as "desktop" | "mobile",
                      })
                    }
                    className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                  >
                    {deviceOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-2">
                  De
                  <input
                    type="date"
                    value={fromDay}
                    onChange={(event) => updateQuery({ fromDay: event.target.value, toDay })}
                    className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                  />
                </label>
                <label className="flex flex-col gap-2">
                  Ate
                  <input
                    type="date"
                    value={toDay}
                    onChange={(event) => updateQuery({ fromDay, toDay: event.target.value })}
                    className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                  />
                </label>
              </div>
            </div>
          </div>

          {error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
              {error}
            </div>
          ) : null}

          <div className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10">
            <div ref={previewHostRef} className="w-full">
              <div
                className="mx-auto w-fit"
                style={{ width: scaledPreviewWidth, height: scaledPreviewHeight }}
              >
                <div
                  className="relative overflow-hidden rounded-[28px] border border-[#730790]/15 bg-[#0e0c12] shadow-2xl shadow-black/20"
                  style={{ width: scaledPreviewWidth, height: scaledPreviewHeight }}
                >
                  <div
                    className="absolute left-0 top-0"
                    style={{
                      width: previewWidth,
                      height: previewHeight,
                      transform: `scale(${fitScale})`,
                      transformOrigin: "top left",
                    }}
                  >
                    <div style={{ width: previewWidth, height: previewHeight }} className="relative">
                      <iframe
                        ref={iframeRef}
                        title="Heatmap preview"
                        src={previewSrc}
                        onLoad={handleIframeLoad}
                        style={{
                          width: previewWidth,
                          height: previewHeight,
                          pointerEvents: "auto",
                          background: "#0e0c12",
                        }}
                        className="block"
                      />

                      {heatmap && heatmap.max > 0 ? (
                        <div
                          className="absolute inset-0 pointer-events-none"
                          style={{ opacity: overlayOpacity }}
                        >
                          <div
                            className="absolute left-0 top-0 grid gap-[1px] will-change-transform"
                            style={{
                              width: previewWidth,
                              height: Math.max(docHeight, previewHeight),
                              gridTemplateColumns: `repeat(${heatmap.gridW}, minmax(0, 1fr))`,
                              gridTemplateRows: `repeat(${heatmap.gridH}, minmax(0, 1fr))`,
                              transform: `translateY(-${iframeScrollY}px)`,
                            }}
                          >
                            {Array.from({ length: heatmap.gridW * heatmap.gridH }).map(
                              (_, index) => {
                                const x = index % heatmap.gridW;
                                const y = Math.floor(index / heatmap.gridW);
                                const key = `${x}_${y}`;
                                const count = heatmap.counts?.[key] ?? 0;
                                const bg = buildCellColor(count, heatmap.max);
                                return <div key={key} style={{ backgroundColor: bg }} />;
                              }
                            )}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {heatmap && hoverInfo && hoverPoint ? (
                    <div
                      className="pointer-events-none absolute z-20"
                      style={{
                        left: clamp(
                          hoverPoint.x + 12,
                          8,
                          Math.max(8, scaledPreviewWidth - 220 - 8)
                        ),
                        top: clamp(
                          hoverPoint.y + 12,
                          8,
                          Math.max(8, scaledPreviewHeight - 110 - 8)
                        ),
                      }}
                    >
                      <div className="w-[220px] rounded-2xl border border-white/10 bg-[#0e0c12]/90 px-3 py-2 text-[11px] text-white shadow-xl shadow-black/40 backdrop-blur">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.25em] text-white/70">
                          Interacao
                        </p>
                        <p className="mt-1 text-base font-semibold text-white">
                          {hoverInfo.count} cliques
                        </p>
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-white/75">
                          <span>
                            Total:{" "}
                            <span className="font-semibold text-white">
                              {heatmap.hits
                                ? `${((hoverInfo.count / heatmap.hits) * 100).toFixed(1)}%`
                                : "-"}
                            </span>
                          </span>
                          <span>
                            Pico:{" "}
                            <span className="font-semibold text-white">
                              {heatmap.max
                                ? `${Math.round((hoverInfo.count / heatmap.max) * 100)}%`
                                : "-"}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            <p className="mt-4 text-[11px] text-[#6b6275]">
              Dica: este preview e somente leitura. O mapa mostra distribuicao de cliques no
              perÃ­odo selecionado.
            </p>
            {fitScale < 0.995 ? (
              <p className="mt-1 text-[11px] text-[#6b6275]">
                Ajustado para caber na tela: {Math.round(fitScale * 100)}%.
              </p>
            ) : null}
            {heatmap && heatmap.max > 0 ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#730790]/10 bg-white/80 px-4 py-3 text-xs text-[#5f5668]">
                <div className="flex flex-wrap items-center gap-4">
                  {hoverInfo ? (
                    <>
                      <span>
                        Ponto:{" "}
                        <span className="font-semibold text-[#1d1824]">
                          {hoverInfo.count}
                        </span>{" "}
                        cliques
                      </span>
                      <span>
                        Posicao:{" "}
                        <span className="font-semibold text-[#1d1824]">
                          {hoverInfo.percentX.toFixed(1)}% x{" "}
                          {hoverInfo.percentY.toFixed(1)}%
                        </span>
                      </span>
                    </>
                  ) : (
                    <span className="text-[#6b6275]">
                      Passe o mouse sobre Ã¡reas com cliques para ver as mÃ©tricas.
                    </span>
                  )}
                </div>
                <label className="inline-flex items-center gap-2">
                  <span>Opacidade</span>
                  <input
                    type="range"
                    min={0.35}
                    max={0.95}
                    step={0.05}
                    value={overlayOpacity}
                    onChange={(event) => setOverlayOpacity(Number(event.target.value))}
                  />
                </label>
              </div>
            ) : null}
          </div>
        </section>

        <aside className="space-y-6">
          <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
              Metricas
            </p>
            <div className="mt-4 grid gap-3 text-sm text-[#4f475b]">
              <div className="rounded-2xl border border-[#730790]/10 bg-white/80 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                  Total de cliques
                </p>
                <p className="mt-2 text-2xl font-semibold text-[#1d1824]">
                  {loading ? "..." : String(heatmap?.hits ?? 0)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#730790]/10 bg-white/80 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                  Pico (um ponto)
                </p>
                <p className="mt-2 text-2xl font-semibold text-[#1d1824]">
                  {loading ? "..." : String(heatmap?.max ?? 0)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#730790]/10 bg-white/80 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                  PÃ¡gina
                </p>
                <p className="mt-2 text-sm font-semibold text-[#1d1824]">
                  {pageOptions.find((option) => option.value === page)?.label ?? page}
                </p>
              </div>
              <div className="rounded-2xl border border-[#730790]/10 bg-white/80 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                  Dispositivo / PerÃ­odo
                </p>
                <p className="mt-2 text-sm font-semibold text-[#1d1824]">
                  {device === "desktop" ? "Desktop" : "Mobile"} - {fromDay} a {toDay} ({rangeDays}d)
                </p>
              </div>
            </div>
            {legend}
          </div>

          <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
              Top pontos (cliques)
            </p>
            <div className="mt-4 space-y-2 text-xs text-[#5f5668]">
              {loading ? (
                <p className="text-xs text-[#6b6275]">Carregando...</p>
              ) : topHotspots.length ? (
                topHotspots.map((spot) => (
                  <button
                    key={spot.key}
                    type="button"
                    onClick={() => {
                      const win = iframeRef.current?.contentWindow;
                      const docEl =
                        iframeRef.current?.contentDocument?.documentElement;
                      if (!win || !docEl || !heatmap) return;
                      const safeDocH = docEl.scrollHeight || docHeight;
                      const target =
                        ((spot.binY + 0.5) / (heatmap.gridH || 1)) * safeDocH -
                        previewHeight / 2;
                      const maxScroll = Math.max(0, safeDocH - previewHeight);
                      win.scrollTo({
                        top: clamp(target, 0, maxScroll),
                        behavior: "smooth",
                      });
                    }}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#730790]/10 bg-white/80 px-4 py-2"
                  >
                    <div>
                      <p className="font-semibold text-[#2b2334]">
                        {spot.count} cliques
                      </p>
                      <p className="text-[11px] text-[#6b6275]">
                        {spot.percentX.toFixed(1)}% x {spot.percentY.toFixed(1)}%
                      </p>
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                      {spot.binX}_{spot.binY}
                    </span>
                  </button>
                ))
              ) : (
                <p className="text-xs text-[#6b6275]">
                  Nenhum clique registrado ainda para este filtro.
                </p>
              )}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}


