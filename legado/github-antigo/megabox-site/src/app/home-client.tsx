"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { BrazilFlagIcon } from "@/components/brazil-flag-icon";
import { FloatingActions } from "@/components/floating-actions";
import { HeroCarousel } from "@/components/hero-carousel";
import { IntroOverlay } from "@/components/intro-overlay";
import { MarketingHeader } from "@/components/marketing-header";
import { MegaboxBrand } from "@/components/megabox-brand";
import { QuoteForm } from "@/components/quote-form";
import { Reveal } from "@/components/reveal";
import { RotatingImage } from "@/components/rotating-image";
import { isWebp, pickFallbackCatalogImage, rankCatalogItem } from "@/lib/catalog-images";
import { marketingNavItems, marketingWhatsAppWithText } from "@/lib/marketing-nav";
import { siteContent } from "@/lib/site-content";

const heroSlides = [
  { src: "/imagens_megabox/hero-1.jpg", alt: "Galpão logístico com carga de paletes" },
  { src: "/imagens_megabox/hero-2.png", alt: "Operação logística com empilhadeiras" },
  { src: "/imagens_megabox/hero-3.png", alt: "Transporte e armazenagem de paletes" },
];

const homeHighlights = [
  "Atendimento nacional",
  "Estoque rotativo",
  "Logística eficiente",
  "Melhor preço do Brasil",
];

const supplyCards = [
  {
    title: "Paletes de Madeira",
    description: "Novos e usados, padrão PBR ou sob medida.",
    href: "/paletes/#madeira",
    image: "/imagens_megabox/paletes-madeira.png",
    icon: "📦",
  },
  {
    title: "Paletes de Plástico",
    description: "Ideais para ambientes que exigem higiene e durabilidade.",
    href: "/paletes/#plastico",
    image: "/imagens_megabox/estrado_plastico.jpeg",
    icon: "🧊",
  },
  {
    title: "Chapatex",
    description: "Proteção para transporte e armazenagem de cargas.",
    href: "/chapatex/",
    image: "/imagens_megabox/chapatex.png",
    icon: "🪵",
  },
  {
    title: "Porta-paletes",
    description: "Estruturas para otimizar espaço e organização do estoque.",
    href: "/produtos-e-servicos/",
    image: "/imagens_megabox/palete_metal.png",
    icon: "🏗",
  },
];

const whyMegabox = [
  "Atendimento nacional",
  "Estoque disponível",
  "Logística eficiente",
  "Preço competitivo",
  "Suporte especializado",
];

type CatalogItem = {
  id: string;
  name: string;
  type?: string;
  status?: string;
  imageUrls?: string[];
  images?: string[];
};

type HomeClientProps = {
  heroTitle: string;
  heroTitleMobile?: string;
  heroSubtitle: string;
  heroSubtitleMobile?: string;
  heroCtaPrimary: string;
  heroCtaSecondary: string;
};

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8080";

const getItemImage = (item: CatalogItem) =>
  item.imageUrls?.find((value) => value && !isWebp(value)) ??
  item.images?.find((value) => value.startsWith("http") && !isWebp(value)) ??
  pickFallbackCatalogImage({ type: item.type, name: item.name });

export default function HomeClient({
  heroTitle,
  heroSubtitle,
  heroCtaPrimary,
  heroCtaSecondary,
}: HomeClientProps) {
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

  const products = useMemo(() => {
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
  }, [catalogItems]);

  const productCarousel = useMemo(
    () =>
      products.map((item) => ({
        name: item.name,
        image: getItemImage(item),
      })),
    [products],
  );

  const productCarouselLoop = useMemo(
    () => [...productCarousel, ...productCarousel],
    [productCarousel],
  );

  const quoteOptions = siteContent.contact.productOptions?.length
    ? siteContent.contact.productOptions
    : ["Outros Produtos Industriais"];

  const whatsappQuoteHref = marketingWhatsAppWithText(
    "Olá! Quero uma cotação rápida de paletes, chapatex e estruturas logísticas.",
  );

  const heroTitleFinal = heroTitle.includes("Fornecedor de Paletes")
    ? heroTitle
    : "Fornecedor de Paletes e Soluções Logísticas em Todo o Brasil";
  const heroSubtitleFinal = heroSubtitle.includes("Paletes de madeira")
    ? heroSubtitle
    : "Paletes de madeira, plástico e metal | Chapatex | Porta-paletes";

  const heroPrimary = heroCtaPrimary?.trim() || "Solicitar Cotação";
  const heroSecondary = heroCtaSecondary?.trim() || "WhatsApp";

  return (
    <div className="mesh-bg text-[#1a1822]">
      <IntroOverlay />
      <MarketingHeader navItems={marketingNavItems} />

      <main className="pt-[118px] sm:pt-[124px] xl:pt-[78px]">
        <section id="home" className="hero-full relative flex items-center overflow-hidden">
          <HeroCarousel slides={heroSlides} />
          <div className="absolute inset-0 bg-[#2b0b3b]/28 mix-blend-multiply" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/52 via-black/28 to-[#140a1d]" />

          <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 md:py-14 lg:py-20">
            <div className="grid gap-10 lg:grid-cols-[1.12fr_0.88fr] lg:items-center">
              <Reveal className="text-center lg:text-left">
                <p className="text-sm font-semibold uppercase tracking-[0.22em] text-white/85">
                  Fornecedor de Paletes em Todo o Brasil
                </p>
                <h1 className="mt-4 font-display text-4xl leading-tight text-white md:text-5xl xl:text-6xl">
                  {heroTitleFinal}
                  <span className="ml-3 inline-flex align-middle">
                    <BrazilFlagIcon animated />
                  </span>
                </h1>
                <p className="mx-auto mt-5 max-w-2xl text-base text-white/85 md:text-xl lg:mx-0">
                  {heroSubtitleFinal}
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
                  <a
                    href="#cotacao"
                    className="inline-flex items-center justify-center rounded-full bg-[#730790] px-7 py-3.5 text-sm font-semibold uppercase tracking-[0.2em] text-white shadow-xl shadow-[#730790]/35 transition hover:-translate-y-0.5 hover:bg-[#5d0675]"
                  >
                    {heroPrimary}
                  </a>
                  <a
                    href={whatsappQuoteHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center rounded-full bg-[#1fb66b] px-7 py-3.5 text-sm font-semibold uppercase tracking-[0.2em] text-white shadow-xl shadow-[#1fb66b]/35 transition hover:-translate-y-0.5 hover:bg-[#199958]"
                  >
                    {heroSecondary}
                  </a>
                </div>
              </Reveal>

              <Reveal delay={150}>
                <div className="mx-auto w-full max-w-[430px] rounded-[30px] border border-white/20 bg-white/10 p-5 text-white shadow-2xl shadow-black/30 backdrop-blur">
                  <div className="relative overflow-hidden rounded-3xl border border-white/20 bg-white/10 p-4">
                    <div className="relative aspect-square w-full">
                      <RotatingImage
                        items={[
                          { src: "/imagens_megabox/paletes-madeira.png", alt: "Palete de madeira 3D" },
                          { src: "/imagens_megabox/palete_metal.png", alt: "Palete de metal 3D" },
                          { src: "/imagens_megabox/estrado_plastico.jpeg", alt: "Palete de plástico" },
                        ]}
                        intervalMs={3000}
                        transitionMs={550}
                        className="object-contain"
                        sizes="(max-width: 1024px) 82vw, 410px"
                      />
                    </div>
                  </div>
                  <p className="mt-4 text-center text-sm text-white/85">
                    Clique e veja os paletes que a Megabox oferece.
                  </p>
                  <a
                    href="/paletes/#modelos"
                    className="mt-4 inline-flex w-full items-center justify-center rounded-full bg-white px-5 py-3 text-center text-xs font-semibold uppercase tracking-[0.2em] text-[#4b2e67] transition hover:-translate-y-0.5 hover:bg-[#f6eefc]"
                  >
                    Clique aqui e veja os paletes da Megabox
                  </a>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        <section className="relative z-20 -mt-7 pb-12 sm:-mt-9">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="grid gap-3 rounded-2xl border border-white/70 bg-white/95 p-4 shadow-xl shadow-[#2f173f]/10 sm:grid-cols-2 lg:grid-cols-4">
              {homeHighlights.map((item) => (
                <div key={item} className="flex items-center gap-2 rounded-xl bg-[#f7f2fb] px-3 py-2.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#730790]" />
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#3a2f45]">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="pb-10 sm:pb-12">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <Reveal>
              <div className="rounded-[30px] border border-white/70 bg-white/95 p-6 shadow-xl shadow-[#2f173f]/10 sm:p-8 lg:p-10">
                <p className="text-sm leading-relaxed text-[#4f475b] md:text-base">
                  O <strong>Grupo Megabox</strong> é especialista em soluções logísticas para empresas que precisam de
                  paletes com agilidade, qualidade e preço competitivo. Atendemos todo o Brasil com venda, locação e
                  reforma de paletes, além de chapatex e estruturas para armazenagem. Solicite agora sua cotação e
                  fale com um especialista.
                </p>
                <p className="mt-4 text-sm leading-relaxed text-[#4f475b] md:text-base">
                  Somos o Grupo Megabox, empresa brasileira focada em fornecimento de paletes e produtos logísticos
                  para indústrias, transportadoras, centros de distribuição, agronegócio e e-commerce. Trabalhamos com
                  estoque rotativo, logística eficiente e atendimento humano.
                </p>
              </div>
            </Reveal>
          </div>
        </section>

        <section id="numeros" className="pb-12 sm:pb-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <Reveal>
              <div className="grid gap-4 md:grid-cols-3">
                {siteContent.stats.items.map((item, index) => {
                  const isGold = index === 0;
                  return (
                    <article
                      key={item.label}
                      className={`rounded-3xl border p-6 shadow-xl ${
                        isGold
                          ? "border-[#d4a32f]/45 bg-gradient-to-br from-[#fff7c4] via-[#f4dc89] to-[#d4a32f] text-[#2d2008] shadow-[#d4a32f]/30"
                          : "border-white/60 bg-white/90 text-[#1d1824] shadow-[#2f173f]/10"
                      }`}
                    >
                      <p className={`font-display text-4xl font-bold tracking-tight ${isGold ? "text-[#3a2b0c]" : "text-[#730790]"}`}>
                        {item.value}
                      </p>
                      <p className={`mt-2 text-sm font-semibold ${isGold ? "text-[#3f2f10]" : "text-[#4f475b]"}`}>
                        {item.label}
                      </p>
                    </article>
                  );
                })}
              </div>
            </Reveal>
          </div>
        </section>

        <section id="produtos" className="pb-12 sm:pb-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <Reveal>
              <div className="mb-8 text-center lg:text-left">
                <h2 className="font-display text-3xl text-[#1d1824] md:text-4xl">O que fornecemos</h2>
                <p className="mx-auto mt-3 max-w-3xl text-sm text-[#5a5263] md:text-base lg:mx-0">
                  Soluções completas para logística e armazenagem industrial.
                </p>
              </div>
            </Reveal>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {supplyCards.map((card, index) => (
                <Reveal key={card.title} delay={80 * index}>
                  <a
                    href={card.href}
                    className="group flex h-full flex-col overflow-hidden rounded-[28px] border border-white/60 bg-white/90 shadow-xl shadow-[#2f173f]/10 transition hover:-translate-y-1 hover:border-[#730790]/25"
                  >
                    <div className="relative aspect-[16/11] w-full overflow-hidden">
                      <Image
                        src={card.image}
                        alt={card.title}
                        fill
                        sizes="(max-width: 1280px) 50vw, 25vw"
                        className="object-cover transition duration-500 group-hover:scale-[1.04]"
                      />
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <p className="text-lg">{card.icon}</p>
                      <h3 className="mt-1 font-display text-2xl text-[#1d1824]">{card.title}</h3>
                      <p className="mt-2 text-sm text-[#5f5668]">{card.description}</p>
                    </div>
                  </a>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="modelos" className="pb-12 sm:pb-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <Reveal>
              <div className="mb-6 text-center lg:text-left">
                <h2 className="font-display text-3xl text-[#1d1824] md:text-4xl">Modelos de paletes cadastrados</h2>
                <p className="mx-auto mt-3 max-w-3xl text-sm text-[#5a5263] md:text-base lg:mx-0">
                  Produtos e serviços cadastrados no catálogo da Megabox.
                </p>
              </div>
            </Reveal>
            {productCarousel.length ? (
              <div className="megabox-marquee pb-2">
                <div className="megabox-marquee-track">
                  {productCarouselLoop.map((item, index) => (
                    <div key={`${item.name}-${index}`} className="min-w-[230px]">
                      <div className="glass-card flex h-full flex-col gap-4 rounded-3xl p-4">
                        <p className="text-center text-sm font-semibold text-[#2b2334]">{item.name}</p>
                        <div className="relative h-40 w-full overflow-hidden rounded-2xl bg-white">
                          <Image src={item.image} alt={item.name} fill sizes="230px" className="object-cover" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-3xl border border-white/70 bg-white/90 p-6 text-sm text-[#5f5668]">
                {catalogLoaded ? "Nenhum produto cadastrado no painel." : "Carregando produtos..."}
              </div>
            )}
          </div>
        </section>

        <section className="pb-12 sm:pb-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <Reveal>
              <div className="rounded-[32px] border border-white/70 bg-white/95 p-6 shadow-xl shadow-[#2f173f]/10 sm:p-8 lg:p-10">
                <h2 className="font-display text-3xl text-[#1d1824] md:text-4xl">
                  Por que escolher a Megabox?
                </h2>
                <p className="mt-3 text-sm text-[#5a5263] md:text-base">
                  Megabox – Seu fornecedor de paletes no Brasil.
                </p>
                <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {whyMegabox.map((item) => (
                    <div
                      key={item}
                      className="rounded-2xl border border-[#730790]/15 bg-[#f8f4fb] px-4 py-3 text-sm font-semibold text-[#3a2f45]"
                    >
                      ✔ {item}
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="pb-12 sm:pb-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <Reveal>
              <div className="grid gap-6 rounded-[32px] border border-white/70 bg-white/95 p-6 shadow-xl shadow-[#2f173f]/10 lg:grid-cols-2 lg:p-10">
                <div className="rounded-3xl border border-[#f2c9c9] bg-[#fff5f5] p-6">
                  <h3 className="font-display text-2xl text-[#7b2b2b]">Megabox resolve</h3>
                  <ul className="mt-4 space-y-3 text-sm text-[#5f5668] md:text-base">
                    <li>❌ Falta de fornecedor confiável</li>
                    <li>❌ Atrasos</li>
                    <li>❌ Carga avariada</li>
                  </ul>
                </div>
                <div className="rounded-3xl border border-[#ccefdc] bg-[#effcf5] p-6">
                  <h3 className="font-display text-2xl text-[#185638]">Solução Megabox</h3>
                  <ul className="mt-4 space-y-3 text-sm text-[#385245] md:text-base">
                    <li>✔️ Megabox entrega</li>
                    <li>✔️ Atendimento humano</li>
                    <li>✔️ Logística nacional</li>
                  </ul>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="pb-12 sm:pb-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <Reveal>
              <div className="rounded-[32px] border border-white/70 bg-white/95 p-6 shadow-xl shadow-[#2f173f]/10 sm:p-8 lg:p-10">
                <h2 className="font-display text-3xl text-[#1d1824] md:text-4xl">
                  Estrutura real, estoque real, entrega real.
                </h2>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {[
                    { src: "/imagens_megabox/hero-1.jpg", alt: "Carga real" },
                    { src: "/imagens_megabox/quem-somos.png", alt: "Galpão" },
                    { src: "/imagens_megabox/paletes-madeira.png", alt: "Paletes empilhados" },
                    { src: "/imagens_megabox/chapatex.png", alt: "Chapatex" },
                  ].map((image) => (
                    <div key={image.alt} className="relative aspect-[16/10] overflow-hidden rounded-2xl">
                      <Image
                        src={image.src}
                        alt={image.alt}
                        fill
                        sizes="(max-width: 1024px) 100vw, 50vw"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        <section id="cotacao" className="pb-12 sm:pb-14">
          <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[minmax(0,540px)_minmax(0,540px)] lg:items-start lg:justify-center">
            <Reveal>
              <div className="rounded-[32px] border border-white/60 bg-white/90 p-6 shadow-xl shadow-[#2f173f]/10 sm:p-8">
                <h2 className="font-display text-3xl text-[#1d1824] md:text-4xl">{siteContent.contact.title}</h2>
                <p className="mt-4 whitespace-pre-line text-sm text-[#5f5668] md:text-base">
                  {siteContent.contact.supportingText}
                </p>
                <div className="mt-6 overflow-hidden rounded-3xl border border-[#b56a2b]/15">
                  <div className="relative aspect-[16/10] w-full">
                    <Image
                      src="/imagens_megabox/atendimento.png"
                      alt="Atendimento Megabox"
                      fill
                      sizes="(max-width: 1024px) 100vw, 540px"
                      className="object-cover"
                    />
                  </div>
                </div>
              </div>
            </Reveal>
            <Reveal delay={120}>
              <div className="rounded-[32px] border border-white/60 bg-white/90 p-6 shadow-xl shadow-[#2f173f]/10 sm:p-8">
                <h3 className="font-display text-2xl text-[#1d1824]">{siteContent.contact.formTitle}</h3>
                <p className="mt-2 text-sm text-[#6b6275]">{siteContent.contact.formSupportingText}</p>
                <div className="mt-6">
                  <QuoteForm ctaLabel={siteContent.contact.cta} productOptions={quoteOptions} />
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="pb-14 sm:pb-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <Reveal>
              <div className="rounded-[32px] bg-gradient-to-br from-[#2a0f3b] via-[#4d1b69] to-[#210b30] p-8 text-white shadow-2xl shadow-[#210b30]/40 sm:p-10 md:p-12">
                <h2 className="font-display text-3xl md:text-5xl">Precisa de paletes com urgência?</h2>
                <p className="mt-3 text-base text-white/85 md:text-lg">
                  Fale agora com um especialista Megabox.
                </p>
                <a
                  href={whatsappQuoteHref}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-8 inline-flex rounded-full bg-[#1fb66b] px-10 py-4 text-sm font-semibold uppercase tracking-[0.22em] text-white shadow-xl shadow-[#1fb66b]/35 transition hover:-translate-y-0.5 hover:bg-[#199958]"
                >
                  WhatsApp
                </a>
              </div>
            </Reveal>
          </div>
        </section>

        <section id="contato" className="pb-14 md:pb-16">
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
                      <span className="font-semibold text-[#2b2334]">{channel.label}</span>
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
              <p className="text-sm font-semibold text-white">{siteContent.contact.footer.slogan}</p>
              <p className="text-xs text-white/80">{siteContent.contact.footer.legal}</p>
            </div>
          </div>
        </div>
      </footer>

      <FloatingActions navItems={marketingNavItems} whatsappHref={whatsappQuoteHref} />
    </div>
  );
}
