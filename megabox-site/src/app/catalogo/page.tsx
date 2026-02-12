"use client";

import Image from "next/image";
import Link from "next/link";
import { IntroOverlay } from "@/components/intro-overlay";
import { trackEvent } from "@/lib/analytics";
import { isWebp, pickFallbackCatalogImage, rankCatalogItem } from "@/lib/catalog-images";
import { useEffect, useMemo, useRef, useState } from "react";

type CatalogItem = {
  id: string;
  name: string;
  type?: string;
  category?: string;
  status?: string;
  description?: string;
  imageUrls?: string[];
  images?: string[];
  createdAt?: string;
  materials?: string[];
};

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8080";

const getItemImage = (item: CatalogItem) =>
  item.imageUrls?.find((value) => value && !isWebp(value)) ??
  item.images?.find((value) => value.startsWith("http") && !isWebp(value)) ??
  pickFallbackCatalogImage({ type: item.type, name: item.name });

const getItemImages = (item: CatalogItem) => {
  const urls = [
    ...(item.imageUrls ?? []),
    ...(item.images ?? []).filter((value) => value.startsWith("http")),
  ];
  const unique = Array.from(new Set(urls)).filter((value) => value && !isWebp(value));
  return unique.length ? unique : [pickFallbackCatalogImage({ type: item.type, name: item.name })];
};

const truncate = (text: string, max = 120) => {
  if (text.length <= max) return text;
  return `${text.slice(0, max).trim()}...`;
};

export default function CatalogoPage() {
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [showProducts, setShowProducts] = useState(true);
  const [showServices, setShowServices] = useState(true);
  const [sortMode, setSortMode] = useState<"priority" | "recent" | "az">("priority");
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const detailsOpenedAtRef = useRef<number | null>(null);
  const detailsItemRef = useRef<CatalogItem | null>(null);

  const buildWhatsAppQuoteHref = (item: CatalogItem) => {
    const message = `Olá! Gostaria de uma cotação para ${
      item.type === "servico" ? "o serviço" : "o produto"
    }: ${item.name}.`;
    return `https://wa.me/5562993837165?text=${encodeURIComponent(message)}`;
  };

  useEffect(() => {
    let active = true;
    const loadCatalog = async () => {
      try {
        const res = await fetch(`${apiBase}/api/catalog?limit=200`);
        if (!res.ok) throw new Error("catalog fetch failed");
        const data = await res.json();
        if (!active) return;
        setCatalogItems(Array.isArray(data.items) ? data.items : []);
      } catch {
        if (!active) return;
        setCatalogItems([]);
      } finally {
        if (active) setLoaded(true);
      }
    };
    loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  const activeItems = useMemo(
    () =>
      catalogItems.filter(
        (item) =>
          item.status !== "Inativo" &&
          item.type !== "categoria" &&
          item.name
      ),
    [catalogItems]
  );

  const filteredItems = useMemo(() => {
    const normalized = searchTerm.trim().toLowerCase();
    return activeItems.filter((item) => {
      const matchesType =
        (showProducts && item.type === "produto") ||
        (showServices && item.type === "servico");
      if (!matchesType) return false;
      if (!normalized) return true;
      const haystack = `${item.name} ${item.description ?? ""}`.toLowerCase();
      return haystack.includes(normalized);
    });
  }, [activeItems, searchTerm, showProducts, showServices]);

  const sortedItems = useMemo(() => {
    const items = [...filteredItems];
    if (sortMode === "az") {
      items.sort((a, b) => a.name.localeCompare(b.name));
      return items;
    }

    if (sortMode === "recent") {
      items.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });
      return items;
    }

    items.sort((a, b) => {
      const rankA = rankCatalogItem(a.name);
      const rankB = rankCatalogItem(b.name);
      if (rankA !== rankB) return rankA - rankB;
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateB - dateA;
    });
    return items;
  }, [filteredItems, sortMode]);

  const productCount = activeItems.filter((item) => item.type === "produto").length;
  const serviceCount = activeItems.filter((item) => item.type === "servico").length;
  const selectedImages = useMemo(
    () => (selectedItem ? getItemImages(selectedItem) : []),
    [selectedItem]
  );

  useEffect(() => {
    if (selectedItem) {
      setSelectedImageIndex(0);
    }
  }, [selectedItem?.id]);

  useEffect(() => {
    if (selectedItem) {
      detailsOpenedAtRef.current = Date.now();
      detailsItemRef.current = selectedItem;
      trackEvent({
        type: "catalog_details_open",
        page: "/catalogo",
        itemId: selectedItem.id,
        itemType: selectedItem.type,
        itemName: selectedItem.name,
      });
      return;
    }

    if (detailsItemRef.current && detailsOpenedAtRef.current) {
      const durationMs = Date.now() - detailsOpenedAtRef.current;
      trackEvent({
        type: "catalog_details_close",
        page: "/catalogo",
        itemId: detailsItemRef.current.id,
        itemType: detailsItemRef.current.type,
        itemName: detailsItemRef.current.name,
        durationMs,
      });
    }

    detailsOpenedAtRef.current = null;
    detailsItemRef.current = null;
  }, [selectedItem?.id]);

  useEffect(() => {
    if (!selectedItem) return;
    trackEvent({
      type: "catalog_photo_view",
      page: "/catalogo",
      itemId: selectedItem.id,
      itemType: selectedItem.type,
      itemName: selectedItem.name,
      photoIndex: selectedImageIndex,
    });
  }, [selectedItem?.id, selectedImageIndex]);

  return (
    <div className="mesh-bg min-h-screen">
      <IntroOverlay />
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/imagens_megabox/logo.svg"
            alt="Grupo Megabox"
            width={48}
            height={48}
            className="h-12 w-12"
          />
          <div className="text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
              Catálogo Megabox
            </p>
            <p className="text-[11px] text-[#5f5668]">Produtos e serviços</p>
          </div>
        </Link>
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#5f5668]">
          <Link
            href="/"
            className="rounded-full border border-[#730790]/20 bg-white/80 px-4 py-2 text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
          >
            Voltar ao site
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-6 pb-20">
        <section className="grid gap-8 lg:grid-cols-[260px_1fr]">
          <aside className="space-y-6">
            <div className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10">
              <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                Buscar
              </p>
              <input
                type="search"
                placeholder="Digite para filtrar"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                className="mt-3 w-full rounded-2xl border border-[#730790]/20 bg-white/80 px-4 py-3 text-sm text-[#2d2436] shadow-inner shadow-[#2f173f]/5 focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
              />
            </div>

            <div className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10">
              <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                Tipo
              </p>
              <div className="mt-4 flex flex-col gap-2 text-xs font-semibold uppercase tracking-wide text-[#5f5668]">
                <label className="flex items-center justify-between rounded-2xl border border-[#730790]/10 bg-white/80 px-3 py-2">
                  <span>Produtos ({productCount})</span>
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-[#730790]/40 text-[#730790]"
                    checked={showProducts}
                    onChange={(event) => setShowProducts(event.target.checked)}
                  />
                </label>
                <label className="flex items-center justify-between rounded-2xl border border-[#730790]/10 bg-white/80 px-3 py-2">
                  <span>Serviços ({serviceCount})</span>
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-[#730790]/40 text-[#730790]"
                    checked={showServices}
                    onChange={(event) => setShowServices(event.target.checked)}
                  />
                </label>
              </div>
            </div>
          </aside>

          <div className="space-y-6">
            <div className="flex flex-col gap-2 rounded-3xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Resultados
                </p>
                <p className="text-sm text-[#5f5668]">
                  Exibindo {sortedItems.length} itens do catálogo.
                </p>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                <button
                  type="button"
                  onClick={() => setSortMode("priority")}
                  className={`rounded-full border px-4 py-2 ${
                    sortMode === "priority"
                      ? "border-[#b56a2b] bg-[#b56a2b]/10 text-[#7a4318]"
                      : "border-[#b56a2b]/20 bg-white text-[#7a4318]"
                  }`}
                >
                  Prioridade
                </button>
                <button
                  type="button"
                  onClick={() => setSortMode("recent")}
                  className={`rounded-full border px-4 py-2 ${
                    sortMode === "recent"
                      ? "border-[#730790] bg-[#730790]/10 text-[#730790]"
                      : "border-[#730790]/20 bg-white text-[#730790]"
                  }`}
                >
                  Mais recentes
                </button>
                <button
                  type="button"
                  onClick={() => setSortMode("az")}
                  className={`rounded-full border px-4 py-2 ${
                    sortMode === "az"
                      ? "border-[#730790] bg-[#730790]/10 text-[#730790]"
                      : "border-[#730790]/20 bg-white text-[#730790]"
                  }`}
                >
                  A-Z
                </button>
              </div>
            </div>

            {sortedItems.length ? (
              <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {sortedItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex h-full flex-col overflow-hidden rounded-3xl border border-white/70 bg-white/90 shadow-lg shadow-[#2f173f]/10"
                  >
                    <div className="relative h-40 w-full">
                      <Image
                        src={getItemImage(item)}
                        alt={item.name}
                        fill
                        sizes="(max-width: 1024px) 100vw, 320px"
                        className="object-cover"
                      />
                      <div className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#3a2f45] shadow">
                        {item.type === "servico" ? "Serviço" : "Produto"}
                      </div>
                    </div>
                    <div className="flex h-full flex-col gap-3 px-4 py-4">
                      <div>
                        <h3 className="text-sm font-semibold text-[#2b2334]">
                          {item.name}
                        </h3>
                      </div>
                      <p className="text-xs text-[#5f5668]">
                        {truncate(item.description ?? "Descrição em breve.", 140)}
                      </p>
                      <div className="mt-auto flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedItem(item);
                            setSelectedImageIndex(0);
                          }}
                          className="rounded-full border border-[#730790]/30 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#730790] transition hover:border-[#730790] hover:bg-[#730790]/5"
                        >
                          Ver detalhes
                        </button>
                        <a
                          href={buildWhatsAppQuoteHref(item)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            trackEvent({
                              type: "catalog_whatsapp_click",
                              page: "/catalogo",
                              itemId: item.id,
                              itemType: item.type,
                              itemName: item.name,
                            })
                          }
                          className="rounded-full bg-[#730790] px-4 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.25em] text-white shadow-lg shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
                        >
                          Cotação no WhatsApp
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-3xl border border-white/70 bg-white/90 p-6 text-sm text-[#5f5668] shadow-lg shadow-[#2f173f]/10">
                {loaded
                  ? "Nenhum item encontrado com os filtros atuais."
                  : "Carregando itens do catálogo..."}
              </div>
            )}
          </div>
        </section>

        {selectedItem ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-6 py-10">
            <button
              type="button"
              aria-label="Fechar detalhes"
              onClick={() => setSelectedItem(null)}
              className="absolute inset-0 h-full w-full"
            />
            <div className="relative w-full max-w-4xl overflow-hidden rounded-[32px] border border-white/60 bg-white/95 p-6 shadow-2xl shadow-[#2f173f]/20">
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="absolute right-6 top-6 rounded-full border border-[#730790]/20 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
              >
                Fechar
              </button>
              <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
                <div>
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-white/70 bg-white/90">
                    <Image
                      src={selectedImages[selectedImageIndex] ?? getItemImage(selectedItem)}
                      alt={selectedItem.name}
                      fill
                      sizes="(max-width: 1024px) 100vw, 520px"
                      className="object-cover"
                    />
                    {selectedImages.length > 1 ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedImageIndex((prev) =>
                              prev === 0 ? selectedImages.length - 1 : prev - 1
                            )
                          }
                          className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border border-white/70 bg-white/80 px-3 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#730790] shadow"
                        >
                          ‹
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedImageIndex((prev) =>
                              prev === selectedImages.length - 1 ? 0 : prev + 1
                            )
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-white/70 bg-white/80 px-3 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#730790] shadow"
                        >
                          ›
                        </button>
                      </>
                    ) : null}
                  </div>
                  {selectedImages.length > 1 ? (
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                      {selectedImages.map((_, index) => (
                        <button
                          key={`dot-${index}`}
                          type="button"
                          onClick={() => setSelectedImageIndex(index)}
                          className={`h-2 w-2 rounded-full ${
                            index === selectedImageIndex
                              ? "bg-[#730790]"
                              : "bg-[#730790]/20"
                          }`}
                          aria-label={`Ir para imagem ${index + 1}`}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
                <div className="space-y-4">
                  <span className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                    {selectedItem.type === "servico" ? "Serviço" : "Produto"}
                  </span>
                  <h3 className="font-display text-2xl text-[#1d1824]">
                    {selectedItem.name}
                  </h3>
                  <p className="text-sm text-[#5f5668]">
                    {selectedItem.description ?? "Descrição em breve."}
                  </p>
                  {selectedItem.materials && selectedItem.materials.length ? (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#730790]">
                        Materiais
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {selectedItem.materials.map((material) => (
                          <span
                            key={material}
                            className="rounded-full border border-[#730790]/20 bg-white/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                          >
                            {material}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  <div className="pt-2">
                    <div className="flex flex-wrap gap-3">
                      <a
                        href={buildWhatsAppQuoteHref(selectedItem)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackEvent({
                            type: "catalog_whatsapp_click",
                            page: "/catalogo",
                            itemId: selectedItem.id,
                            itemType: selectedItem.type,
                            itemName: selectedItem.name,
                          })
                        }
                        className="inline-flex rounded-full bg-[#730790] px-6 py-3 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-lg shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
                      >
                        Cotação no WhatsApp
                      </a>
                      <Link
                        href="/#cotacao"
                        className="inline-flex rounded-full border border-[#730790]/30 bg-white/80 px-6 py-3 text-xs font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:translate-y-[-1px] hover:border-[#730790]"
                      >
                        Solicitar por formulário
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}

