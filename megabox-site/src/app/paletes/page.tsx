import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BrazilFlagIcon } from "@/components/brazil-flag-icon";
import { FloatingActions } from "@/components/floating-actions";
import { MarketingHeader } from "@/components/marketing-header";
import { marketingNavItems, marketingWhatsAppWithText } from "@/lib/marketing-nav";

export const metadata: Metadata = {
  title: "Paletes | Megabox",
  description:
    "Fornecedor de paletes em todo o Brasil: paletes novos, usados, locação, reforma e soluções sob medida para operação logística.",
};

const operationItems = [
  "Venda de paletes",
  "Locação de paletes",
  "Reforma e reaproveitamento",
  "Paletes sob medida",
];

const sectorItems = [
  "Indústrias",
  "Transportadoras",
  "Centros de distribuição",
  "Agronegócio",
  "E-commerces",
];

const palletTypes = [
  {
    title: "Paletes de Madeira",
    text: "Os paletes de madeira são os mais utilizados no mercado logístico por sua versatilidade e custo-benefício. Trabalhamos com palete PBR, descartável, sob medida e tratado para exportação.",
    image: "/imagens_megabox/paletes-madeira.png",
  },
  {
    title: "Paletes de Plástico",
    text: "Mais duráveis e higiênicos, ideais para indústrias alimentícias, farmacêuticas e centros logísticos automatizados. Não absorvem umidade, têm fácil higienização e longa vida útil.",
    image: "/imagens_megabox/estrado_plastico.jpeg",
  },
  {
    title: "Paletes de Metal",
    text: "Indicados para cargas pesadas e operações industriais específicas, com alta resistência estrutural e maior estabilidade para ambientes severos.",
    image: "/imagens_megabox/palete_metal.png",
  },
];

const reasons = [
  "Fornecedor confiável",
  "Estoque real",
  "Atendimento rápido",
  "Entrega em todo o Brasil",
];

export default function PaletesPage() {
  const whatsappHref = marketingWhatsAppWithText(
    "Olá! Quero uma cotação de paletes para minha operação.",
  );

  return (
    <div className="mesh-bg text-[#1a1822]">
      <MarketingHeader navItems={marketingNavItems} />

      <main className="pt-[118px] sm:pt-[124px] xl:pt-[78px]">
        <section
          id="paletes-hero"
          className="relative overflow-hidden pb-12 pt-14 sm:pb-14 sm:pt-16 md:pb-16 lg:pt-20"
        >
          <div className="absolute inset-0">
            <Image
              src="/imagens_megabox/hero-1.jpg"
              alt="Fornecedor de paletes em operação logística"
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/45 to-[#140a1d]" />
          </div>

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center text-white">
              <h1 className="font-display text-3xl leading-tight sm:text-4xl md:text-5xl">
                Fornecedor de Paletes em Todo o Brasil
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-sm text-white/80 sm:mt-5 sm:text-base md:text-lg">
                A Megabox é fornecedor de paletes para empresas que precisam de agilidade, qualidade e preço
                competitivo.
              </p>
              <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-white">
                Cobertura nacional
                <BrazilFlagIcon animated />
              </div>

              <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:justify-center">
                <Link
                  href="/#cotacao"
                  className="inline-flex w-full justify-center rounded-full bg-[#730790] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white shadow-xl shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576] sm:w-auto sm:px-7 sm:py-4 sm:text-xs sm:tracking-[0.25em]"
                >
                  Solicitar cotação
                </Link>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full justify-center rounded-full bg-[#1fb66b] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white shadow-xl shadow-[#1fb66b]/30 transition hover:translate-y-[-1px] hover:bg-[#199958] sm:w-auto sm:px-7 sm:py-4 sm:text-xs sm:tracking-[0.25em]"
                >
                  Falar no WhatsApp
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="pb-10 sm:pb-12 md:pb-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="rounded-[28px] border border-white/60 bg-white/90 p-5 shadow-xl shadow-[#2f173f]/10 sm:p-6 md:p-10">
              <p className="text-sm leading-relaxed text-[#5f5668] sm:text-base">
                Trabalhamos com paletes novos e usados, em diversos modelos e materiais, com atendimento consultivo
                para cada etapa da sua operação.
              </p>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <article className="rounded-2xl border border-[#730790]/15 bg-white/80 p-5">
                  <h2 className="font-display text-xl text-[#1d1824]">Atuamos com</h2>
                  <ul className="mt-4 space-y-2 text-sm text-[#5f5668] sm:text-base">
                    {operationItems.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </article>
                <article className="rounded-2xl border border-[#730790]/15 bg-white/80 p-5">
                  <h2 className="font-display text-xl text-[#1d1824]">Setores atendidos</h2>
                  <ul className="mt-4 space-y-2 text-sm text-[#5f5668] sm:text-base">
                    {sectorItems.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </article>
              </div>
            </div>
          </div>
        </section>

        <section id="modelos" className="pb-10 sm:pb-12 md:pb-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-6">
              {palletTypes.map((item, index) => {
                const reversed = index % 2 === 1;
                return (
                  <article
                    key={item.title}
                    className={`overflow-hidden rounded-[28px] border border-white/60 bg-white/90 shadow-xl shadow-[#2f173f]/10 lg:flex ${
                      reversed ? "lg:flex-row-reverse" : ""
                    }`}
                  >
                    <div className="relative aspect-[16/10] w-full lg:w-[430px] lg:shrink-0">
                      <Image
                        src={item.image}
                        alt={item.title}
                        fill
                        sizes="(max-width: 1024px) 100vw, 430px"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-center p-5 sm:p-6 md:p-8">
                      <h3 className="font-display text-xl text-[#1d1824] sm:text-2xl">{item.title}</h3>
                      <p className="mt-3 text-sm leading-relaxed text-[#5f5668] sm:text-base">{item.text}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="pb-12 sm:pb-14 md:pb-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="rounded-[28px] border border-white/60 bg-white/90 p-5 shadow-xl shadow-[#2f173f]/10 sm:p-6 md:p-10">
              <h2 className="font-display text-2xl text-[#1d1824] sm:text-3xl">
                Por que comprar seus paletes com a Megabox?
              </h2>
              <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {reasons.map((item) => (
                  <div
                    key={item}
                    className="rounded-2xl border border-[#730790]/15 bg-[#f8f4fb] px-4 py-3 text-sm font-semibold text-[#3a2f45]"
                  >
                    ✔ {item}
                  </div>
                ))}
              </div>
              <p className="mt-6 text-sm leading-relaxed text-[#5f5668] sm:text-base">
                Se você precisa de paletes para sua operação, a Megabox fornece paletes de madeira, plástico e metal
                em todo o Brasil. Solicite sua cotação.
              </p>
            </div>
          </div>
        </section>
      </main>

      <FloatingActions heroId="paletes-hero" navItems={marketingNavItems} whatsappHref={whatsappHref} />
    </div>
  );
}
