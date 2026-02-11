import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CatalogMarqueeSection } from "@/components/catalog-marquee-section";
import { FloatingActions } from "@/components/floating-actions";
import { MarketingHeader } from "@/components/marketing-header";
import { MarkdownTopicSections } from "@/components/markdown-topic-sections";
import { PhotoMosaic } from "@/components/photo-mosaic";
import { readCopysTopLevelSection } from "@/lib/copys.server";
import { marketingNavItems, marketingWhatsAppWithText } from "@/lib/marketing-nav";
import { siteContent } from "@/lib/site-content";

export const metadata: Metadata = {
  title: "Produtos e Servicos | Grupo Megabox",
  description:
    "Paletes industriais, racks metalicos, gaiolas aramadas, chapatex e solucoes para armazenagem e movimentacao com atendimento nacional.",
};

export default async function ProdutosEServicosPage() {
  const rawMarkdown = await readCopysTopLevelSection("Produtos e Servicos");
  const heroTitleMatch = rawMarkdown.match(/\*\*Titulo:\*\*\s*(.+)\s*$/im);
  const heroTitle = heroTitleMatch?.[1]?.trim() || "Produtos e Servicos";

  const whatsappHref = marketingWhatsAppWithText(
    "Ola! Quero uma cotacao de paletes, racks e chapatex. Pode me ajudar?",
  );

  const highlights = [
    {
      title: "Mix completo de itens",
      description:
        "Paletes, embalagens, armazenagem e servicos complementares para atender diferentes etapas da cadeia logistica.",
    },
    {
      title: "Cotacao com agilidade",
      description:
        "Resposta rapida com alternativas de produto, prazo e condicoes para acelerar a tomada de decisao.",
    },
    {
      title: "Atendimento nacional",
      description:
        "Operacao comercial estruturada para apoiar empresas com unidades em diferentes regioes do Brasil.",
    },
  ];

  return (
    <div className="mesh-bg text-[#1a1822]">
      <MarketingHeader navItems={marketingNavItems} />

      <main className="pt-20 sm:pt-24">
        <section className="relative overflow-hidden pb-12 pt-8 sm:pb-14 sm:pt-10 md:pb-16">
          <div className="absolute inset-0">
            <Image
              src="/imagens_megabox/hero-1.jpg"
              alt="Portfolio de produtos e servicos do Grupo Megabox"
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/45 to-[#140a1d]" />
          </div>

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center text-white">
              <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/80 sm:text-xs sm:tracking-[0.3em]">
                Portfolio
              </span>
              <h1 className="mt-4 font-display text-3xl leading-tight sm:text-4xl md:text-5xl">{heroTitle}</h1>
              <p className="mx-auto mt-4 max-w-2xl text-sm text-white/80 sm:mt-5 sm:text-base md:text-lg">
                Produtos para otimizar sua logistica e manter a operacao eficiente, com apoio consultivo e atendimento
                nacional.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:justify-center">
                <Link
                  href="/#cotacao"
                  className="inline-flex w-full justify-center rounded-full bg-[#730790] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white shadow-xl shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576] sm:w-auto sm:px-7 sm:py-4 sm:text-xs sm:tracking-[0.25em]"
                >
                  Solicitar cotacao
                </Link>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full justify-center rounded-full border border-white/50 bg-white/10 px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white shadow-xl shadow-black/10 backdrop-blur transition hover:bg-white/15 sm:w-auto sm:px-7 sm:py-4 sm:text-xs sm:tracking-[0.25em]"
                >
                  Cotacao no WhatsApp
                </a>
                <Link
                  href="/catalogo/"
                  className="inline-flex w-full justify-center rounded-full border border-white/50 bg-white/10 px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white shadow-xl shadow-black/10 backdrop-blur transition hover:bg-white/15 sm:w-auto sm:px-7 sm:py-4 sm:text-xs sm:tracking-[0.25em]"
                >
                  Ver catalogo
                </Link>
              </div>
            </div>

            <div className="mt-8 grid gap-3 rounded-3xl border border-white/15 bg-white/10 p-4 text-white/90 backdrop-blur sm:mt-10 sm:grid-cols-3 sm:gap-4 sm:p-6">
              {siteContent.stats.items.map((item) => (
                <div key={item.label} className="text-center">
                  <p className="text-xl font-semibold sm:text-2xl">{item.value}</p>
                  <p className="mt-1 text-xs text-white/70 sm:text-sm">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <CatalogMarqueeSection title={siteContent.otherProducts.title} description={siteContent.otherProducts.description} />

        <section className="pb-10 sm:pb-12 md:pb-14">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:gap-8 sm:px-6 lg:grid-cols-[420px_minmax(0,1fr)] lg:items-start">
            <PhotoMosaic
              className="order-2 lg:order-1"
              items={[
                {
                  src: "/imagens_megabox/palete_madeira.png",
                  alt: "Paletes de madeira para operacao logistica",
                  label: "Paletes",
                },
                {
                  src: "/imagens_megabox/palete_metal.webp",
                  alt: "Solucoes metalicas para armazenagem",
                  label: "Armazenagem",
                },
                {
                  src: "/imagens_megabox/chapatex.webp",
                  alt: "Linhas de chapatex e materiais de protecao",
                  label: "Protecao de carga",
                },
              ]}
            />

            <div className="order-1 rounded-[28px] border border-white/60 bg-white/90 p-5 shadow-xl shadow-[#2f173f]/10 sm:p-6 md:p-10 lg:order-2">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">Organizacao comercial</p>
              <h2 className="mt-3 font-display text-xl text-[#1d1824] sm:text-2xl md:text-3xl">
                Conteudo objetivo com foco no que sua operacao precisa
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#5f5668] sm:text-base">
                Estruturamos o portfolio para facilitar comparacao de opcoes, entendimento tecnico e tomada de decisao
                rapida, sem perder profundidade nas informacoes.
              </p>

              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {highlights.map((highlight) => (
                  <article
                    key={highlight.title}
                    className="rounded-2xl border border-[#730790]/15 bg-white/80 p-4 shadow-lg shadow-[#2f173f]/5"
                  >
                    <h3 className="text-sm font-semibold text-[#2b2334] sm:text-base">{highlight.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#5f5668] sm:text-sm">{highlight.description}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="pb-12 sm:pb-14 md:pb-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <MarkdownTopicSections
              markdown={rawMarkdown}
              skip={1}
              media={[
                {
                  src: "/imagens_megabox/palete_plastico.webp",
                  alt: "Categorias de produtos logisticos",
                  label: "Categorias",
                },
                {
                  src: "/imagens_megabox/palete_madeira.png",
                  alt: "Paletes de madeira",
                  label: "Paletes de madeira",
                },
                {
                  src: "/imagens_megabox/empilhadeira.png",
                  alt: "Servicos e equipamentos para movimentacao",
                  label: "Servicos e equipamentos",
                },
              ]}
            />

            <div className="mt-8 rounded-[28px] border border-white/60 bg-white/90 p-5 shadow-xl shadow-[#2f173f]/10 sm:mt-10 sm:p-6 md:p-10">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">Cotacao rapida</p>
              <h2 className="mt-3 font-display text-xl text-[#1d1824] sm:text-2xl md:text-3xl">Quer orcamento em minutos?</h2>
              <p className="mt-3 text-sm text-[#5f5668] sm:text-base">
                Envie produto, quantidade e local de entrega. Se tiver fotos ou especificacao tecnica, melhor ainda.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  href="/#cotacao"
                  className="inline-flex w-full justify-center rounded-full bg-[#730790] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white shadow-xl shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576] sm:w-auto sm:px-7 sm:py-4 sm:text-xs sm:tracking-[0.25em]"
                >
                  Ir para cotacao
                </Link>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full justify-center rounded-full border border-[#730790]/30 bg-white/80 px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#730790] shadow-xl shadow-[#2f173f]/10 transition hover:translate-y-[-1px] hover:border-[#730790] sm:w-auto sm:px-7 sm:py-4 sm:text-xs sm:tracking-[0.25em]"
                >
                  WhatsApp
                </a>
                <Link
                  href="/catalogo/"
                  className="inline-flex w-full justify-center rounded-full border border-[#730790]/20 bg-white/80 px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#730790] shadow-xl shadow-[#2f173f]/10 transition hover:translate-y-[-1px] hover:border-[#730790] sm:w-auto sm:px-7 sm:py-4 sm:text-xs sm:tracking-[0.25em]"
                >
                  Ver catalogo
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
