"use client";

import { useEffect, useMemo, useState } from "react";
import {
  RotatingPhotoMosaic,
  type MosaicPhotoItem,
} from "@/components/rotating-photo-mosaic";

type CatalogItem = {
  id: string;
  name?: string;
  type?: string;
  status?: string;
  imageUrls?: string[];
};

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8080";

const isWebp = (value: string) => value.toLowerCase().includes(".webp");

const MosaicSkeleton = ({ className = "" }: { className?: string }) => (
  <div className={`grid gap-3 sm:gap-4 sm:grid-cols-2 ${className}`}>
    <div className="sm:col-span-2">
      <div className="relative overflow-hidden rounded-[28px] border border-white/60 bg-white/70 shadow-xl shadow-[#2f173f]/10">
        <div className="h-[220px] w-full animate-pulse bg-[#730790]/10 sm:h-[260px] md:h-[300px] lg:h-[340px]" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-black/15" />
      </div>
    </div>
    <div className="relative overflow-hidden rounded-[28px] border border-white/60 bg-white/70 shadow-xl shadow-[#2f173f]/10">
      <div className="h-[170px] w-full animate-pulse bg-[#730790]/10 sm:h-[180px] md:h-[190px] lg:h-[200px]" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-black/15" />
    </div>
    <div className="relative overflow-hidden rounded-[28px] border border-white/60 bg-white/70 shadow-xl shadow-[#2f173f]/10">
      <div className="h-[170px] w-full animate-pulse bg-[#730790]/10 sm:h-[180px] md:h-[190px] lg:h-[200px]" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-black/15" />
    </div>
  </div>
);

export function CatalogPhotoMosaic({
  className = "",
  intervalMs,
  transitionMs,
}: {
  className?: string;
  intervalMs?: number;
  transitionMs?: number;
}) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const params = new URLSearchParams({ limit: "200", status: "Ativo" });
        const res = await fetch(`${apiBase}/api/catalog?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error("catalog fetch failed");
        const data = await res.json();
        if (!active) return;
        setItems(Array.isArray(data.items) ? (data.items as CatalogItem[]) : []);
      } catch {
        if (!active) return;
        setItems([]);
      } finally {
        if (active) setLoaded(true);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const pool = useMemo(() => {
    const output: MosaicPhotoItem[] = [];
    items.forEach((item) => {
      const kind =
        item.type === "produto" ? "product" : item.type === "servico" ? "service" : null;
      if (!kind) return;
      const name = typeof item.name === "string" ? item.name.trim() : "";
      const src = (Array.isArray(item.imageUrls) ? item.imageUrls : [])
        .filter((value): value is string => typeof value === "string" && value.length > 0)
        .find((value) => !isWebp(value));
      if (!src) return;

      output.push({
        src,
        alt: name || "Imagem do catálogo",
        label: name || undefined,
        kind,
      });
    });
    return output;
  }, [items]);

  if (pool.length < 3) {
    return (
      <div className={className}>
        <MosaicSkeleton />
        <p className="mt-4 text-center text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
          {loaded ? "Cadastre fotos de produtos/serviços no painel" : "Carregando catálogo..."}
        </p>
      </div>
    );
  }

  return (
    <RotatingPhotoMosaic
      pool={pool}
      className={className}
      intervalMs={intervalMs}
      transitionMs={transitionMs}
    />
  );
}
