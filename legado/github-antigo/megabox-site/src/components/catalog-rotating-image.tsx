"use client";

import { useEffect, useMemo, useState } from "react";
import { RotatingImage, type RotatingImageItem } from "@/components/rotating-image";

type CatalogItem = {
  id: string;
  name?: string;
  type?: string;
  status?: string;
  imageUrls?: string[];
};

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8080";

const isWebp = (value: string) => value.toLowerCase().includes(".webp");

export function CatalogRotatingImage({
  type,
  search,
  intervalMs,
  transitionMs,
  sizes,
  maxItems = 36,
}: {
  type?: "produto" | "servico";
  search?: string;
  intervalMs?: number;
  transitionMs?: number;
  sizes?: string;
  maxItems?: number;
}) {
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const params = new URLSearchParams({ limit: "200", status: "Ativo" });
        if (type) params.set("type", type);
        if (search) params.set("search", search);

        const res = await fetch(`${apiBase}/api/catalog?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error("catalog fetch failed");
        const data = await res.json();
        if (!active) return;
        setCatalogItems(Array.isArray(data.items) ? (data.items as CatalogItem[]) : []);
      } catch {
        if (!active) return;
        setCatalogItems([]);
      } finally {
        if (active) setLoaded(true);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [search, type]);

  const items = useMemo(() => {
    const output: RotatingImageItem[] = [];
    const limit = Math.min(Math.max(Math.floor(maxItems), 1), 120);

    catalogItems.forEach((item) => {
      const name = typeof item.name === "string" ? item.name.trim() : "";
      const label = name || "Catálogo Megabox";

      (Array.isArray(item.imageUrls) ? item.imageUrls : [])
        .filter((value): value is string => typeof value === "string" && value.length > 0)
        .filter((value) => !isWebp(value))
        .forEach((src) => {
          output.push({
            src,
            alt: name || "Imagem do catálogo",
            label,
          });
        });
    });

    return output.slice(0, limit);
  }, [catalogItems, maxItems]);

  if (!items.length) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-[#0b0710]/25 p-6 text-center text-[10px] font-semibold uppercase tracking-[0.25em] text-white/90">
        {loaded ? "Cadastre fotos no painel" : "Carregando fotos..."}
      </div>
    );
  }

  return (
    <RotatingImage
      items={items}
      intervalMs={intervalMs}
      transitionMs={transitionMs}
      sizes={sizes}
    />
  );
}
