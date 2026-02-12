"use client"

import Image from "next/image";
import { HeroCarousel } from "@/components/hero-carousel";
import { FloatingActions } from "@/components/floating-actions";
import { IntroOverlay } from "@/components/intro-overlay";
import { MegaboxBrand } from "@/components/megabox-brand";
import { QuoteForm } from "@/components/quote-form";
import { RotatingImage } from "@/components/rotating-image";
import { Reveal } from "@/components/reveal";
import { isWebp, pickFallbackCatalogImage, rankCatalogItem } from "@/lib/catalog-images";
import { siteContent } from "@/lib/site-content";
import {
  marketingNavItems,
  marketingWhatsAppWithText,
} from "@/lib/marketing-nav";
import { useEffect, useMemo, useRef, useState } from "react";

const heroSlides = [
  {
    src: "/imagens_megabox/hero-1.jpg",
    alt: "Foto hero 1 da Megabox",
  },
  {
    src: "/imagens_megabox/hero-2.png",
    alt: "Foto hero 2 da Megabox",
  },
  {
    src: "/imagens_megabox/hero-3.png",
    alt: "Foto hero 3 da Megabox",
  },
];

type CatalogItem = {
  id: string;
  name: string;
  type?: string;
  category?: string;
  status?: string;
  price?: number;
  description?: string;
  imageUrls?: string[];
  images?: string[];
};

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8080";

const formatCurrency = (value?: number) => {
  if (!Number.isFinite(value)) return null;
  return value?.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
};

const getItemImage = (item: CatalogItem) =>
  item.imageUrls?.find((value) => value && !isWebp(value)) ??
  item.images?.find((value) => value.startsWith("http") && !isWebp(value)) ??
  pickFallbackCatalogImage({ type: item.type, name: item.name });

const buildHighlights = (item: CatalogItem) => {
  const highlights: string[] = [];
  const formattedPrice = formatCurrency(item.price);
  if (formattedPrice) highlights.push(`Preco: ${formattedPrice}`);
  return highlights.slice(0, 3);
};

const renderHeroTitle = (value: string) => {
  const title = value.trim();
  if (!title) return null;

  const highlightPallets = (chunk: string) => {
    const match = chunk.match(/^\s*(Paletes)\b(.*)$/i);
    if (!match) return chunk;
    const rest = match[2] ?? "";
    return (
      <>
        <span className="text-[#fbd6aa]">{match[1]}</span>
        {rest}
      </>
    );
  };

  const brazilMatch = title.match(/^(.*?)(Todo o Brasil)(.*)$/i);
  if (!brazilMatch) return highlightPallets(title);

  const before = brazilMatch[1] ?? "";
  const brazilText = brazilMatch[2] ?? "Todo o Brasil";
  const after = brazilMatch[3] ?? "";

  return (
    <>
      {highlightPallets(before)}
      <span className="inline-flex items-center gap-2 rounded-full bg-[#b56a2b]/35 px-3 py-1 text-sm font-semibold tracking-wide text-white shadow-lg shadow-black/20 md:text-base">
        {brazilText}
        <span aria-hidden="true">🇧🇷</span>
      </span>
      {after}
    </>
  );
};

type HomeClientProps = {
  heroTitle: string;
  heroTitleMobile?: string;
  heroSubtitle: string;
  heroSubtitleMobile?: string;
  heroCtaPrimary: string;
  heroCtaSecondary: string;
};

export default function HomeClient({
  heroTitle,
  heroTitleMobile,
  heroSubtitle,
  heroSubtitleMobile,
  heroCtaPrimary,
  heroCtaSecondary,
}: HomeClientProps) {
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [isFeaturedFading, setIsFeaturedFading] = useState(false);
  const [isMegaboxMenuOpen, setIsMegaboxMenuOpen] = useState(false);
  const megaboxMenuRef = useRef<HTMLDivElement | null>(null);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);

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
        if (active) setCatalogLoaded(true);
      }
    };
    loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  const products = useMemo(
    () => {
      const items = catalogItems.filter(
        (item) => item.type === "produto" && item.status !== "Inativo" && item.name,
      );
      items.sort((a, b) => {
        const rankA = rankCatalogItem(a.name);
        const rankB = rankCatalogItem(b.name);
        if (rankA !== rankB) return rankA - rankB;
        return a.name.localeCompare(b.name, "pt-BR");
      });
      return items;
    },
    [catalogItems]
  );
  const services = useMemo(
    () =>
      catalogItems.filter(
        (item) => item.type === "servico" && item.status !== "Inativo"
      ),
    [catalogItems]
  );

  const featuredItems = useMemo(() => products.slice(0, 3), [products]);

  useEffect(() => {
    if (!featuredItems.length) return;
    const interval = window.setInterval(() => {
      setIsFeaturedFading(true);
      window.setTimeout(() => {
        setFeaturedIndex((prev) => (prev + 1) % featuredItems.length);
        window.setTimeout(() => setIsFeaturedFading(false), 80);
      }, 350);
    }, 7000);
    return () => window.clearInterval(interval);
  }, [featuredItems.length]);

  useEffect(() => {
    if (!featuredItems.length) return;
    setFeaturedIndex(0);
  }, [featuredItems.length]);

  const productCarousel = useMemo(
    () =>
      products.map((item) => ({
        name: item.name,
        image: getItemImage(item),
      })),
    [products]
  );
  const serviceCarousel = useMemo(
    () =>
      services.map((item) => ({
        name: item.name,
        image: getItemImage(item),
      })),
    [services]
  );
  const productCarouselLoop = useMemo(
    () => [...productCarousel, ...productCarousel],
    [productCarousel]
  );
  const serviceCarouselLoop = useMemo(
    () => [...serviceCarousel, ...serviceCarousel],
    [serviceCarousel]
  );

  const quoteOptions =
    siteContent.contact.productOptions?.length
      ? siteContent.contact.productOptions
      : ["Outros Produtos Industriais"];

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (!megaboxMenuRef.current) return;
      if (!megaboxMenuRef.current.contains(event.target as Node)) {
        setIsMegaboxMenuOpen(false);
      }
    };

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMegaboxMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const featuredItem = featuredItems[featuredIndex];
  const featuredFadeClass = isFeaturedFading ? "opacity-0" : "opacity-100";
  const featuredHighlights = featuredItem ? buildHighlights(featuredItem) : [];
  const featuredTitle =
    featuredItem?.name ??
    (catalogLoaded ? "Cadastre produtos no painel" : "Carregando produtos...");
  const featuredText =
    featuredItem?.description ??
    (catalogLoaded
      ? "Adicione descricoes detalhadas para destacar seus produtos."
      : "Buscando produtos cadastrados...");
  const featuredImage = featuredItem ? getItemImage(featuredItem) : "/imagens_megabox/paletes-madeira.png";
  const whatsappQuoteHref = marketingWhatsAppWithText(
    "Olá! Quero uma cotação rápida de paletes, racks e Chapatex.",
  );
  const whatsappSpecialistHref = marketingWhatsAppWithText(
    "Olá! Quero falar com um especialista Megabox.",
  );

  return (
    <div className="mesh-bg text-[#1a1822]">
      <IntroOverlay />
      <header className="fixed top-0 z-50 hidden w-full lg:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-5 text-white">
          <MegaboxBrand
            href="/#home"
            variant="inverse"
            size="md"
            tagline={<span className="hidden xl:block">Soluções logísticas</span>}
          />
          <nav className="hidden items-center gap-6 rounded-full bg-white/85 px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#3a2f45] shadow-lg shadow-[#2f173f]/10 backdrop-blur lg:flex">
            {marketingNavItems.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="transition hover:text-[#730790]"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="relative hidden lg:inline-flex" ref={megaboxMenuRef}>
            <button
              type="button"
              onClick={() => setIsMegaboxMenuOpen((prev) => !prev)}
              aria-expanded={isMegaboxMenuOpen}
              aria-haspopup="menu"
              aria-controls="megabox-menu"
              className="inline-flex items-center gap-2 rounded-full bg-[#730790] px-5 py-3 text-xs font-semibold uppercase tracking-wide text-white shadow-lg shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
            >
              Sou Megabox
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`h-4 w-4 transition ${
                  isMegaboxMenuOpen ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <div
              id="megabox-menu"
              role="menu"
              className={`absolute right-0 top-full z-50 mt-3 w-56 origin-top-right rounded-2xl border border-white/70 bg-white/95 p-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#3a2f45] shadow-xl shadow-[#2f173f]/15 backdrop-blur transition ${
                isMegaboxMenuOpen
                  ? "pointer-events-auto translate-y-0 opacity-100"
                  : "pointer-events-none -translate-y-1 opacity-0"
              }`}
            >
              <a
                href="/login/vendedor"
                role="menuitem"
                onClick={() => setIsMegaboxMenuOpen(false)}
                className="flex items-center justify-between rounded-xl px-3 py-3 transition hover:bg-[#730790]/10"
              >
                Sou vendedor
              </a>
              <a
                href="/login/cliente"
                role="menuitem"
                onClick={() => setIsMegaboxMenuOpen(false)}
                className="flex items-center justify-between rounded-xl px-3 py-3 transition hover:bg-[#730790]/10"
              >
                Sou cliente
              </a>
            </div>
          </div>
        </div>
      </header>

      <main className="pt-0">
        <section
          id="home"
          className="hero-full relative flex items-center overflow-hidden pb-12 md:pb-0"
        >
          <HeroCarousel slides={heroSlides} />
          <div className="absolute inset-0 bg-[#2b0b3b]/35 mix-blend-multiply" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/30 to-[#140a1d]" />
          <div className="relative z-10 mx-auto w-full max-w-6xl px-6 py-20 text-white">
            <div className="mx-auto flex max-w-4xl flex-col items-center gap-10 text-center">
                <Reveal delay={100}>
                  <h1 className="font-display text-4xl leading-tight text-white md:text-5xl lg:text-6xl">
                    <span className="block sm:hidden">
                      {renderHeroTitle(heroTitleMobile ?? heroTitle)}
                    </span>
                    <span className="hidden sm:block">{renderHeroTitle(heroTitle)}</span>
                  </h1>
                </Reveal>
                <Reveal delay={200}>
                  <p className="mx-auto max-w-2xl text-lg text-white/80 md:text-xl">
                    <span className="block sm:hidden">
                      {heroSubtitleMobile ?? heroSubtitle}
                    </span>
                    <span className="hidden sm:block">{heroSubtitle}</span>
                  </p>
                </Reveal>
              <Reveal
                delay={300}
                className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:justify-center"
              >
                <a
                  href="#cotacao"
                  className="flex w-full items-center justify-center rounded-full bg-[#730790] px-4 py-4 text-xs font-semibold uppercase tracking-wide text-white shadow-xl shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576] sm:w-auto sm:px-7 sm:text-sm"
                >
                  {heroCtaPrimary}
                </a>
                <a
                  href={whatsappQuoteHref}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full rounded-full border border-white/50 px-4 py-4 text-xs font-semibold uppercase tracking-wide text-white transition hover:border-white hover:bg-white/10 sm:w-auto sm:px-7 sm:text-sm"
                >
                  {heroCtaSecondary}
                </a>
              </Reveal>
              <Reveal
                delay={350}
                className="mx-auto hidden max-w-3xl gap-3 rounded-none border border-white/15 bg-white/10 p-4 backdrop-blur sm:gap-4 sm:rounded-xl sm:p-5 md:grid md:grid-cols-3 lg:rounded-3xl"
              >
                {siteContent.stats.items.map((item) => {
                  const isEmphasis = item.emphasis === "wood";
                  return (
                    <div
                      key={item.label}
                      className={`rounded-2xl border border-white/15 p-4 shadow-lg shadow-black/10 ${
                        isEmphasis
                          ? "bg-gradient-to-br from-[#b56a2b]/40 via-white/10 to-white/5"
                          : "bg-white/5"
                      }`}
                    >
                      <p
                        className={`font-display font-semibold tracking-tight text-white ${
                          isEmphasis ? "text-3xl" : "text-2xl"
                        }`}
                      >
                        {item.value}
                      </p>
                      <p className="mt-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
                        {item.label}
                      </p>
                    </div>
                  );
                })}
              </Reveal>
            </div>
          </div>
          <a
            href="#cotacao"
            className="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-2 text-xs uppercase tracking-[0.3em] text-white/70 md:bottom-8"
          >
            <span>Descer</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/40">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path d="M12 5v14" />
                <path d="M6 13l6 6 6-6" />
              </svg>
            </span>
          </a>
        </section>

        <section
          id="cotacao"
          className="flex min-h-[100svh] items-center py-14 md:py-16 lg:min-h-0 lg:items-start"
        >
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,520px)_minmax(0,520px)] lg:items-start lg:justify-center lg:justify-items-center">
            <Reveal>
              <div className="mx-auto w-full max-w-[520px] space-y-4 text-center lg:text-left">
                <span className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  COTAÇÃO RÁPIDA
                </span>
                <h2 className="font-display text-3xl text-[#1d1824] md:text-4xl">
                  {siteContent.contact.title}
                </h2>
                <p className="mx-auto max-w-xl whitespace-pre-line text-sm text-[#5f5668] md:text-base lg:mx-0">
                  {siteContent.contact.supportingText}
                </p>
                <div className="rounded-[28px] border border-[#b56a2b]/20 bg-[#fff4e7]/70 p-6 text-sm text-[#3b3443] shadow-xl shadow-[#2f173f]/10">
                  <p className="font-semibold text-[#2d2436]">
                    {siteContent.finalCta.title}
                  </p>
                  <p className="mt-2">{siteContent.finalCta.text}</p>
                  {siteContent.finalCta.highlights?.length ? (
                    <ul className="mt-4 space-y-2 text-sm text-[#3b3443]">
                      {siteContent.finalCta.highlights.map((highlight) => (
                        <li key={highlight} className="flex items-start gap-2">
                          <span className="mt-0.5 text-[#1fb66b]">✓</span>
                          <span>{highlight}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            </Reveal>
            <Reveal delay={150}>
              <div className="mx-auto w-full max-w-[520px] rounded-[32px] border border-white/60 bg-white/90 p-6 shadow-xl shadow-[#2f173f]/10 sm:p-8">
                <div className="relative mb-6 overflow-hidden rounded-3xl border border-[#b56a2b]/15 bg-white/80 shadow-inner shadow-[#2f173f]/5">
                  <div className="relative aspect-[16/10] w-full">
                    <Image
                      src="/imagens_megabox/atendimento.png"
                      alt="Atendimento Megabox"
                      fill
                      sizes="(max-width: 1024px) 92vw, 520px"
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-black/5" />
                  </div>
                  <div className="absolute bottom-4 left-4 flex items-center gap-3 rounded-full bg-black/45 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-white backdrop-blur">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/10">
                      <span className="h-3 w-3 rounded-sm bg-[#fbd6aa]" aria-hidden="true" />
                    </span>
                    Atendimento Megabox
                  </div>
                </div>
                <h3 className="font-display text-2xl text-[#1d1824] text-center lg:text-left">
                  {siteContent.contact.formTitle}
                </h3>
                <p className="mt-2 whitespace-pre-line text-sm text-[#6b6275] text-center lg:text-left">
                  {siteContent.contact.formSupportingText}
                </p>
                <div className="mt-6">
                  <QuoteForm
                    ctaLabel={siteContent.contact.cta}
                    productOptions={quoteOptions}
                  />
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        <section id="produtos" className="py-14 md:py-16">
          <div className="mx-auto max-w-6xl px-6">
            <Reveal>
              <div className="mb-12 grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
                <div className="space-y-4 text-center lg:text-left">
                  <span className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                    Produto em Destaque
                  </span>
                  <div
                    className={`min-h-[380px] sm:min-h-[320px] lg:min-h-[280px] transition-opacity duration-700 ease-out ${featuredFadeClass}`}
                  >
                    <h2 className="font-display text-3xl text-[#1d1824] md:text-4xl">
                      {featuredTitle}
                    </h2>

                    <div className="mt-6 overflow-hidden rounded-[28px] border border-white/60 bg-white/70 p-4 shadow-xl shadow-[#2f173f]/10 lg:hidden">
                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[20px]">
                        <Image
                          key={featuredItem?.id ?? "featured-mobile"}
                          src={featuredImage}
                          alt={featuredTitle}
                          fill
                          sizes="(max-width: 1024px) 92vw, 520px"
                          className="object-cover"
                        />
                      </div>
                    </div>

                    <p className="mx-auto mt-4 max-w-xl text-sm text-[#605768] md:text-base lg:mx-0">
                      {featuredText}
                    </p>
                    {featuredHighlights.length ? (
                      <ul className="mx-auto mt-4 space-y-2 list-none p-0 m-0 text-sm text-[#4f475b] lg:mx-0">
                        {featuredHighlights.map((highlight) => (
                          <li key={highlight} className="flex items-start gap-2">
                            <span className="mt-1 h-2 w-2 rounded-full bg-[#730790]" />
                            <span>{highlight}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                  <div className="flex justify-center lg:justify-start">
                    <a
                      href="/catalogo"
                      className="inline-flex w-fit rounded-full bg-[#730790] px-6 py-3 text-xs font-semibold uppercase tracking-wide text-white shadow-lg shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
                    >
                      {siteContent.featured.cta}
                    </a>
                  </div>
                </div>
                <div className="relative hidden overflow-hidden rounded-[28px] border border-white/60 bg-white/70 p-4 shadow-xl shadow-[#2f173f]/10 lg:block">
                  <Image
                    key={featuredItem?.id ?? "featured"}
                    src={featuredImage}
                    alt={featuredTitle}
                    width={520}
                    height={420}
                    className={`h-full w-full rounded-[20px] object-cover transition-opacity duration-700 ease-out ${featuredFadeClass}`}
                  />
                </div>
              </div>
            </Reveal>

            <Reveal delay={150}>
              <div className="mb-8 flex flex-col gap-3 text-center lg:text-left">
                <h3 className="font-display text-2xl text-[#1d1824] md:text-3xl">
                  {siteContent.otherProducts.title}
                </h3>
                <p className="mx-auto max-w-3xl text-sm text-[#5a5263] md:text-base lg:mx-0">
                  {siteContent.otherProducts.description}
                </p>
              </div>
            </Reveal>

            <div className="space-y-10">
              <Reveal delay={150}>
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                      {siteContent.otherProducts.productsLabel}
                    </p>
                  </div>
                  {productCarousel.length ? (
                    <div className="megabox-marquee pb-4">
                      <div className="megabox-marquee-track">
                        {productCarouselLoop.map((item, index) => (
                          <div key={`${item.name}-${index}`} className="min-w-[220px]">
                            <div className="glass-card megabox-marquee-card flex h-full flex-col gap-4 rounded-3xl p-4">
                              <p className="text-center text-sm font-semibold text-[#2b2334]">
                                {item.name}
                              </p>
                              <div className="relative h-36 w-full overflow-hidden rounded-2xl">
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
                  ) : (
                    <div className="rounded-3xl border border-white/60 bg-white/80 p-6 text-sm text-[#5f5668]">
                      {catalogLoaded
                        ? "Nenhum produto cadastrado no painel."
                        : "Carregando produtos..."}
                    </div>
                  )}
                </div>
              </Reveal>

              <Reveal delay={200}>
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                      {siteContent.otherProducts.servicesLabel}
                    </p>
                  </div>
                  {serviceCarousel.length ? (
                    <div className="megabox-marquee pb-4">
                      <div
                        className="megabox-marquee-track"
                        style={{ animationDirection: "reverse" }}
                      >
                        {serviceCarouselLoop.map((item, index) => (
                          <div key={`${item.name}-${index}`} className="min-w-[220px]">
                            <div className="glass-card megabox-marquee-card flex h-full flex-col gap-4 rounded-3xl p-4">
                              <p className="text-center text-sm font-semibold text-[#2b2334]">
                                {item.name}
                              </p>
                              <div className="relative h-36 w-full overflow-hidden rounded-2xl">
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
                  ) : (
                    <div className="rounded-3xl border border-white/60 bg-white/80 p-6 text-sm text-[#5f5668]">
                      {catalogLoaded
                        ? "Nenhum servico cadastrado no painel."
                        : "Carregando serviços..."}
                    </div>
                  )}
                </div>
              </Reveal>
            </div>
            <Reveal delay={250}>
              <div className="mt-6 flex flex-wrap justify-center gap-3 lg:justify-start">
                <a
                  href="#cotacao"
                  className="inline-flex rounded-full bg-[#730790] px-6 py-3 text-xs font-semibold uppercase tracking-wide text-white shadow-lg shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
                >
                  Solicitar Cotação
                </a>
                <a
                  href={whatsappSpecialistHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-full border border-[#730790]/30 bg-white/80 px-6 py-3 text-xs font-semibold uppercase tracking-wide text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:translate-y-[-1px] hover:border-[#730790]"
                >
                  Falar com um Especialista
                </a>
              </div>
            </Reveal>
            </div>

        </section>

        <section id="o-que-e-palete" className="pb-14 md:pb-16">
          <div className="mx-auto max-w-6xl px-6">
            <Reveal>
              <div className="grid gap-8 rounded-[36px] border border-white/70 bg-white/85 p-6 shadow-xl shadow-[#2f173f]/10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:p-10">
                <div className="relative overflow-hidden rounded-[28px] border border-[#b56a2b]/15 bg-gradient-to-br from-[#fff4e7] via-white/70 to-white p-4 shadow-inner shadow-[#2f173f]/5">
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[20px]">
                    <RotatingImage
                      items={[
                        {
                          src: "/imagens_megabox/paletes-madeira.png",
                          alt: "Palete de madeira 3D",
                        },
                        {
                          src: "/imagens_megabox/palete_metal.png",
                          alt: "Palete de metal 3D",
                        },
                        {
                          src: "/imagens_megabox/estrado_plastico.jpeg",
                          alt: "Palete de plástico",
                        },
                      ]}
                      intervalMs={3600}
                      transitionMs={650}
                      sizes="(max-width: 1024px) 92vw, 460px"
                      className="object-contain"
                    />
                  </div>
                </div>

                <div className="space-y-4 text-center lg:text-left">
                  <span className="text-xs font-semibold uppercase tracking-[0.3em] text-[#b56a2b]">
                    Guia rápido
                  </span>
                  <h2 className="font-display text-3xl text-[#1d1824] md:text-4xl">
                    O que é um palete?
                  </h2>
                  <p className="mx-auto max-w-2xl text-sm text-[#5a5263] md:text-base lg:mx-0">
                    Um <span className="font-semibold text-[#2b2334]">palete</span> é uma plataforma que padroniza e
                    facilita a <span className="font-semibold text-[#2b2334]">movimentação</span> e o{" "}
                    <span className="font-semibold text-[#2b2334]">armazenamento</span> de cargas com empilhadeira ou
                    paleteira, reduzindo avarias e acelerando carga e descarga.
                  </p>
                  <ul className="mx-auto mt-4 max-w-2xl space-y-2 text-sm text-[#4f475b] lg:mx-0 md:text-base">
                    <li className="flex items-start gap-3">
                      <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#1fb66b]" aria-hidden="true" />
                      <span>
                        <span className="font-semibold text-[#2b2334]">Organiza o estoque</span> e melhora o
                        aproveitamento do espaço em racks e porta-paletes.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#1fb66b]" aria-hidden="true" />
                      <span>
                        <span className="font-semibold text-[#2b2334]">Aumenta a produtividade</span> na separação,
                        movimentação interna e expedição.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#1fb66b]" aria-hidden="true" />
                      <span>
                        Pode ser de <span className="font-semibold text-[#2b2334]">madeira</span>,{" "}
                        <span className="font-semibold text-[#2b2334]">plástico</span> ou{" "}
                        <span className="font-semibold text-[#2b2334]">metal</span>, conforme higiene, capacidade de
                        carga e aplicação.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        <section id="numeros" className="py-14 md:py-16">
          <div className="mx-auto max-w-6xl px-6">
            <Reveal>
              <div className="mb-10 flex flex-col gap-4 text-center lg:text-left">
                <span className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  PROVA SOCIAL
                </span>
                <h2 className="font-display text-3xl text-[#1d1824] md:text-4xl">
                  {siteContent.stats.title}
                </h2>
                <p className="mx-auto max-w-3xl text-sm text-[#5a5263] md:text-base lg:mx-0">
                  {siteContent.stats.supportingText}
                </p>
              </div>
            </Reveal>
            <div className="grid gap-6 md:grid-cols-3">
              {siteContent.stats.items.map((item, index) => {
                const isEmphasis = item.emphasis === "wood";
                return (
                  <Reveal key={item.label} delay={100 * index}>
                    <div
                      className={`rounded-3xl p-6 shadow-lg shadow-[#2f173f]/10 ${
                        isEmphasis
                          ? "border border-[#b56a2b]/25 bg-gradient-to-br from-[#fff4e7] via-white/85 to-white"
                          : "glass-card"
                      }`}
                    >
                      <p
                        className={`font-display text-3xl font-semibold tracking-tight ${
                          isEmphasis ? "text-[#7a4318]" : "text-[#730790]"
                        }`}
                      >
                        {item.value}
                      </p>
                      <p className="mt-2 text-sm text-[#4c4457]">{item.label}</p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        <section id="quem-somos" className="py-14 md:py-16">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <Reveal>
              <div className="space-y-6 text-center lg:text-left">
                <div className="flex justify-center lg:hidden">
                  <div className="floating rounded-full border-2 border-black bg-black p-2 shadow-xl shadow-[#2f173f]/20">
                    <div className="relative h-44 w-44 overflow-hidden rounded-full sm:h-56 sm:w-56 md:h-64 md:w-64">
                      <Image
                        src="/imagens_megabox/quem-somos.png"
                        alt="Equipe e estrutura Megabox"
                        fill
                        sizes="(max-width: 640px) 176px, (max-width: 768px) 224px, 256px"
                        className="object-cover"
                      />
                    </div>
                  </div>
                </div>
                <h2 className="font-display text-3xl text-[#1d1824] md:text-4xl">
                  {siteContent.about.title}
                </h2>
                <p className="text-base text-[#4f475b] md:text-lg">
                  {siteContent.about.summary}
                </p>
                <p className="whitespace-pre-line text-sm text-[#6b6275] md:text-base">
                  {siteContent.about.detail}
                </p>
                <div className="flex flex-wrap justify-center gap-4 lg:justify-start">
                  <a
                    href="/quem-somos/"
                    className="rounded-full bg-[#730790] px-6 py-3 text-xs font-semibold uppercase tracking-wide text-white shadow-lg shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
                  >
                    {siteContent.about.cta}
                  </a>
                </div>
              </div>
            </Reveal>
            <Reveal delay={150}>
              <div className="hidden flex-col items-center gap-6 lg:flex">
                <div className="floating rounded-full border-2 border-black bg-black p-2 shadow-xl shadow-[#2f173f]/20">
                  <div className="relative h-56 w-56 overflow-hidden rounded-full sm:h-64 sm:w-64 lg:h-72 lg:w-72">
                    <Image
                      src="/imagens_megabox/quem-somos.png"
                      alt="Equipe e estrutura Megabox"
                      fill
                      sizes="(max-width: 640px) 224px, (max-width: 1024px) 256px, 288px"
                      className="object-cover"
                    />
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        <section id="contato" className="py-14 md:py-16">
          <div className="mx-auto max-w-6xl px-6">
            <Reveal>
              <div className="mb-10 text-center lg:text-left">
                <span className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Contato
                </span>
                <h2 className="font-display text-3xl text-[#1d1824] md:text-4xl">
                  {siteContent.contact.channelsTitle}
                </h2>
              </div>
            </Reveal>
            <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
              <Reveal>
                <div className="grid gap-4 rounded-[28px] border border-[#b56a2b]/20 bg-[#fff4e7]/70 p-6 shadow-xl shadow-[#2f173f]/10">
                  {siteContent.contact.channels.map((channel) => (
                    <div
                      key={channel.label}
                      className="flex items-center justify-between gap-4 border-b border-[#b56a2b]/10 pb-3 text-sm text-[#3b3443] last:border-b-0 last:pb-0"
                    >
                      <span className="font-semibold text-[#2b2334]">
                        {channel.label}
                      </span>
                      <span className="font-semibold text-[#7a4318]">{channel.value}</span>
                    </div>
                  ))}
                </div>
              </Reveal>
              <Reveal delay={150}>
                <div className="rounded-[28px] border border-[#b56a2b]/20 bg-[#fff4e7]/70 p-6 shadow-xl shadow-[#2f173f]/10">
                  <h3 className="font-display text-2xl text-[#1d1824] text-center lg:text-left">
                    {siteContent.contact.locationTitle}
                  </h3>
                  <p className="mt-3 whitespace-pre-line text-sm text-[#3b3443] text-center lg:text-left">
                    {siteContent.contact.address}
                  </p>
                  <div className="mt-6 overflow-hidden rounded-2xl border border-[#b56a2b]/15 bg-white/80">
                    <iframe
                      title="Mapa Grupo Megabox"
                      src="https://www.google.com/maps?q=-16.294460090667748,-48.959300733064005&z=16&output=embed"
                      className="h-56 w-full border-0"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                  <div className="mt-4 flex justify-center">
                    <a
                      href="https://maps.app.goo.gl/xZiB1nr2wN8PmXn2A"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex rounded-full border border-[#b56a2b]/30 bg-white/90 px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#7a4318] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#b56a2b]"
                    >
                      Abrir no Google Maps
                    </a>
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </section>
      </main>


      <footer className="relative overflow-hidden border-t border-white/10 bg-gradient-to-br from-[#7a4318] via-[#8b5a2b] to-[#2a1a14] py-10 text-white">
        <div className="pointer-events-none absolute inset-0 opacity-50">
          <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-[#730790]/15 blur-3xl" />
        </div>
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex items-center gap-4">
            <MegaboxBrand
              href="/#home"
              size="sm"
              variant="inverse"
              tagline={<span className="hidden sm:block">Soluções logísticas</span>}
            />
            <div>
              <p className="text-sm font-semibold text-white">
                {siteContent.contact.footer.slogan}
              </p>
              <p className="text-xs text-white/80">
                {siteContent.contact.footer.legal}
              </p>
            </div>
          </div>
          <div className="relative flex flex-wrap gap-4 text-xs font-semibold uppercase tracking-[0.2em] text-white/80">
            {siteContent.contact.footer.links.map((link) => (
              <a
                key={link}
                href={`#${link
                  .toLowerCase()
                  .replace(" ", "-")
                  .normalize("NFD")
                  .replace(/[\u0300-\u036f]/g, "")}`}
                className="transition hover:text-white"
              >
                {link}
              </a>
            ))}
          </div>
        </div>
      </footer>

      <FloatingActions
        navItems={marketingNavItems}
        whatsappHref={whatsappQuoteHref}
      />
    </div>
  );
}









