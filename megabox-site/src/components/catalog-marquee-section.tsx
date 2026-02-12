"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Reveal } from "@/components/reveal";
import { isWebp, rankCatalogItem } from "@/lib/catalog-images";

type CatalogItem = {
  id: string;
  name: string;
  type?: string;
  status?: string;
  imageUrls?: string[];
  images?: string[];
};

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8080";

const getItemImage = (item: CatalogItem) =>
  item.imageUrls?.find((value) => value && !isWebp(value)) ??
  item.images?.find((value) => value.startsWith("http") && !isWebp(value)) ??
  null;

type MarqueeCard = {
  name: string;
  image: string;
};

function Marquee({
  label,
  items,
  reverse,
}: {
  label: string;
  items: MarqueeCard[];
  reverse?: boolean;
}) {
  const loop = useMemo(() => [...items, ...items], [items]);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#730790] sm:text-xs sm:tracking-[0.3em]">
          {label}
        </p>
      </div>
      <div className="megabox-marquee pb-4">
        <div
          className="megabox-marquee-track"
          style={reverse ? { animationDirection: "reverse" } : undefined}
        >
          {loop.map((item, index) => (
            <div key={`${item.name}-${index}`} className="min-w-[190px] sm:min-w-[220px]">
              <div className="glass-card megabox-marquee-card flex h-full flex-col gap-4 rounded-3xl p-4">
                <p className="text-center text-sm font-semibold text-[#2b2334]">
                  {item.name}
                </p>
                <div className="relative h-32 w-full overflow-hidden rounded-2xl sm:h-36">
                  <Image
                    src={item.image}
                    alt={item.name}
                    fill
                    sizes="220px"
                    className="object-cover"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CatalogMarqueeSection({
  title = "Produtos e serviços essenciais para sua operação",
  description = "Uma visão rápida do nosso portfólio completo, com itens cadastrados no catálogo e opção de cotação no WhatsApp.",
  showCatalogLink = true,
}: {
  title?: string;
  description?: string;
  showCatalogLink?: boolean;
}) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch(`${apiBase}/api/catalog?limit=200`);
        if (!res.ok) throw new Error("catalog fetch failed");
        const data = await res.json();
        if (!active) return;
        setItems(Array.isArray(data.items) ? data.items : []);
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

  const products = useMemo(
    () => {
      const sorted = items
        .filter((item) => item.type === "produto" && item.status !== "Inativo" && item.name)
        .slice()
        .sort((a, b) => {
          const rankA = rankCatalogItem(a.name);
          const rankB = rankCatalogItem(b.name);
          if (rankA !== rankB) return rankA - rankB;
          return a.name.localeCompare(b.name, "pt-BR");
        });

      return sorted
        .map((item) => {
          const image = getItemImage(item);
          return image ? { name: item.name, image } : null;
        })
        .filter(Boolean) as MarqueeCard[];
    },
    [items],
  );

  const services = useMemo(
    () =>
      items
        .filter((item) => item.type === "servico" && item.status !== "Inativo" && item.name)
        .map((item) => {
          const image = getItemImage(item);
          return image ? { name: item.name, image } : null;
        })
        .filter(Boolean) as MarqueeCard[],
    [items],
  );

  return (
    <section className="py-12 sm:py-14 md:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal>
          <div className="mb-8 flex flex-col gap-3 text-center lg:text-left">
            <h2 className="font-display text-2xl text-[#1d1824] sm:text-3xl md:text-4xl">
              {title}
            </h2>
            <p className="mx-auto max-w-3xl text-sm text-[#5a5263] md:text-base lg:mx-0">
              {description}
            </p>
          </div>
        </Reveal>

        <div className="space-y-8 sm:space-y-10">
          <Reveal delay={150}>
            {products.length ? (
              <Marquee label="Produtos" items={products} />
            ) : (
              <div className="rounded-3xl border border-white/60 bg-white/80 p-6 text-sm text-[#5f5668]">
                {loaded ? "Nenhum produto com foto cadastrado no catálogo." : "Carregando produtos..."}
              </div>
            )}
          </Reveal>

          <Reveal delay={200}>
            {services.length ? (
              <Marquee label="Serviços" items={services} reverse />
            ) : (
              <div className="rounded-3xl border border-white/60 bg-white/80 p-6 text-sm text-[#5f5668]">
                {loaded ? "Nenhum serviço com foto cadastrado no catálogo." : "Carregando serviços..."}
              </div>
            )}
          </Reveal>
        </div>

        {showCatalogLink ? (
          <Reveal delay={250}>
            <div className="mt-8 flex justify-center lg:justify-start">
              <Link
                href="/catalogo/"
                className="inline-flex w-full justify-center rounded-full border border-[#730790]/25 bg-white/80 px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:translate-y-[-1px] hover:border-[#730790] sm:w-auto sm:text-xs sm:tracking-wide"
              >
                Ver catálogo completo
              </Link>
            </div>
          </Reveal>
        ) : null}
      </div>
    </section>
  );
}
