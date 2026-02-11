import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CatalogMarqueeSection } from "@/components/catalog-marquee-section";
import { FloatingActions } from "@/components/floating-actions";
import { MarketingHeader } from "@/components/marketing-header";
import { MarkdownTopicSections } from "@/components/markdown-topic-sections";
import { readCopysTopLevelSection } from "@/lib/copys.server";
import {
  marketingNavItems,
  marketingWhatsAppWithText,
} from "@/lib/marketing-nav";
import { siteContent } from "@/lib/site-content";

export const metadata: Metadata = {
  title: "Produtos e Serviços | Grupo Megabox",
  description:
    "Paletes industriais, racks metálicos, gaiolas aramadas, chapatex e soluções para armazenagem e movimentação. Solicite cotação rápida com atendimento nacional.",
};

export default async function ProdutosEServicosPage() {
  const rawMarkdown = await readCopysTopLevelSection("Produtos e Serviços");
  const markdown = rawMarkdown;
  const heroTitleMatch = rawMarkdown.match(/\*\*Título:\*\*\s*(.+)\s*$/im);
  const heroTitle = heroTitleMatch?.[1]?.trim() || "Produtos e Serviços";

  const whatsappHref = marketingWhatsAppWithText(
    "Olá! Quero uma cotação de paletes, racks e chapatex. Pode me ajudar?",
  );

  return (
    <div className="mesh-bg text-[#1a1822]">
      <MarketingHeader navItems={marketingNavItems} />

      <main className="pt-24">
        <section className="relative overflow-hidden pb-14 pt-10 md:pb-16">
          <div className="absolute inset-0">
            <Image
              src="/imagens_megabox/hero-1.jpg"
              alt="Portfólio de produtos e serviços do Grupo Megabox"
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/45 to-[#140a1d]" />
          </div>

          <div className="relative mx-auto max-w-6xl px-6">
            <div className="mx-auto max-w-3xl text-center text-white">
              <span className="text-xs font-semibold uppercase tracking-[0.3em] text-white/80">
                Portfólio
              </span>
              <h1 className="mt-4 font-display text-4xl leading-tight md:text-5xl">
                {heroTitle}
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-base text-white/80 md:text-lg">
                Produtos para otimizar sua logística e manter a operação eficiente — com suporte consultivo
                e atendimento nacional.
              </p>

              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link
                  href="/#cotacao"
                  className="inline-flex rounded-full bg-[#730790] px-7 py-4 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-xl shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
                >
                  Solicitar cotação
                </Link>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-full border border-white/50 bg-white/10 px-7 py-4 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-xl shadow-black/10 backdrop-blur transition hover:bg-white/15"
                >
                  Cotação no WhatsApp
                </a>
                <Link
                  href="/catalogo/"
                  className="inline-flex rounded-full border border-white/50 bg-white/10 px-7 py-4 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-xl shadow-black/10 backdrop-blur transition hover:bg-white/15"
                >
                  Ver catálogo
                </Link>
              </div>
            </div>

            <div className="mt-10 hidden grid-cols-3 gap-4 rounded-3xl border border-white/15 bg-white/10 p-6 text-white/90 backdrop-blur md:grid">
              {siteContent.stats.items.map((item) => (
                <div key={item.label} className="text-center">
                  <p className="text-2xl font-semibold">{item.value}</p>
                  <p className="mt-1 text-sm text-white/70">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <CatalogMarqueeSection
          title={siteContent.otherProducts.title}
          description={siteContent.otherProducts.description}
        />

        <section className="pb-14 md:pb-16">
          <div className="mx-auto max-w-6xl px-6">
            <MarkdownTopicSections
              markdown={markdown}
              skip={1}
              media={[
                {
                  src: "/imagens_megabox/palete_plastico.webp",
                  alt: "Categorias de produtos logísticos",
                  label: "Categorias",
                },
                {
                  src: "/imagens_megabox/palete_madeira.png",
                  alt: "Paletes de madeira",
                  label: "Paletes de madeira",
                },
                {
                  src: "/imagens_megabox/empilhadeira.png",
                  alt: "Serviços e equipamentos para movimentação",
                  label: "Serviços e equipamentos",
                },
              ]}
            />

            <div className="mt-10 rounded-[28px] border border-white/60 bg-white/90 p-6 shadow-xl shadow-[#2f173f]/10 md:p-10">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                Cotação rápida
              </p>
              <h2 className="mt-3 font-display text-2xl text-[#1d1824] md:text-3xl">
                Quer orçamento em minutos?
              </h2>
              <p className="mt-3 text-sm text-[#5f5668] md:text-base">
                Envie produto, quantidade e local de entrega. Se tiver fotos ou especificação técnica,
                melhor ainda.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  href="/#cotacao"
                  className="inline-flex justify-center rounded-full bg-[#730790] px-7 py-4 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-xl shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
                >
                  Ir para cotação
                </Link>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex justify-center rounded-full border border-[#730790]/30 bg-white/80 px-7 py-4 text-xs font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-xl shadow-[#2f173f]/10 transition hover:translate-y-[-1px] hover:border-[#730790]"
                >
                  WhatsApp
                </a>
                <Link
                  href="/catalogo/"
                  className="inline-flex justify-center rounded-full border border-[#730790]/20 bg-white/80 px-7 py-4 text-xs font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-xl shadow-[#2f173f]/10 transition hover:translate-y-[-1px] hover:border-[#730790]"
                >
                  Ver catálogo
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <FloatingActions navItems={marketingNavItems} whatsappHref={whatsappHref} />
    </div>
  );
}
