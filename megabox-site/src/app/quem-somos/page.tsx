import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { FloatingActions } from "@/components/floating-actions";
import { MarketingHeader } from "@/components/marketing-header";
import { MarkdownTopicSections } from "@/components/markdown-topic-sections";
import { PhotoMosaic } from "@/components/photo-mosaic";
import { readCopysTopLevelSection } from "@/lib/copys.server";
import { marketingNavItems, marketingWhatsAppWithText } from "@/lib/marketing-nav";
import { siteContent } from "@/lib/site-content";

export const metadata: Metadata = {
  title: "Quem Somos | Grupo Megabox",
  description:
    "Conheca o Grupo Megabox: atendimento consultivo, solucoes logisticas e suporte comercial para produtos industriais em todo o Brasil.",
};

export default async function QuemSomosPage() {
  const rawMarkdown = await readCopysTopLevelSection("Quem Somos");
  const heroTitleMatch = rawMarkdown.match(/\*\*Titulo:\*\*\s*(.+)\s*$/im);
  const heroTitle = heroTitleMatch?.[1]?.trim() || "Quem Somos";

  const pillars = [
    {
      title: "Atendimento consultivo",
      description:
        "Equipe comercial preparada para entender o contexto da operacao e indicar a melhor alternativa para cada necessidade.",
    },
    {
      title: "Cobertura nacional",
      description:
        "Rede de fabricantes e distribuidores homologados para garantir escala, prazo e competitividade em todo o Brasil.",
    },
    {
      title: "Gestao ponta a ponta",
      description:
        "Acompanhamento da cotacao ao pos-venda com foco em previsibilidade, relacionamento e qualidade de entrega.",
    },
  ];

  return (
    <div className="mesh-bg text-[#1a1822]">
      <MarketingHeader navItems={marketingNavItems} />

      <main className="pt-24">
        <section className="relative overflow-hidden pb-14 pt-10 md:pb-16">
          <div className="absolute inset-0">
            <Image
              src="/imagens_megabox/galpao_logistica.webp"
              alt="Estrutura logistica do Grupo Megabox"
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/45 to-[#140a1d]" />
          </div>

          <div className="relative mx-auto max-w-6xl px-6">
            <div className="mx-auto max-w-3xl text-center text-white">
              <span className="text-xs font-semibold uppercase tracking-[0.3em] text-white/80">
                Institucional
              </span>
              <h1 className="mt-4 font-display text-4xl leading-tight md:text-5xl">{heroTitle}</h1>
              <p className="mx-auto mt-5 max-w-2xl text-base text-white/80 md:text-lg">
                Solucoes comerciais estrategicas para produtos logisticos, com agilidade na cotacao e relacionamento
                de longo prazo.
              </p>

              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link
                  href="/#cotacao"
                  className="inline-flex rounded-full bg-[#730790] px-7 py-4 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-xl shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
                >
                  Solicitar cotacao
                </Link>
                <a
                  href={marketingWhatsAppWithText("Ola! Quero falar com um especialista Megabox.")}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-full border border-white/50 bg-white/10 px-7 py-4 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-xl shadow-black/10 backdrop-blur transition hover:bg-white/15"
                >
                  Falar no WhatsApp
                </a>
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

        <section className="pb-12 md:pb-14">
          <div className="mx-auto grid max-w-6xl gap-8 px-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
            <div className="rounded-[28px] border border-white/60 bg-white/90 p-6 shadow-xl shadow-[#2f173f]/10 md:p-10">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">Proposta de valor</p>
              <h2 className="mt-3 font-display text-2xl text-[#1d1824] md:text-3xl">
                Relacao comercial focada em resultado, prazo e confianca
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#5f5668] md:text-base">
                Nosso time organiza cada atendimento para reduzir o tempo de resposta, aumentar a assertividade da
                proposta e manter previsibilidade na operacao do cliente.
              </p>

              <div className="mt-7 grid gap-4 md:grid-cols-3">
                {pillars.map((pillar) => (
                  <article
                    key={pillar.title}
                    className="rounded-2xl border border-[#730790]/15 bg-white/80 p-4 shadow-lg shadow-[#2f173f]/5"
                  >
                    <h3 className="text-sm font-semibold text-[#2b2334]">{pillar.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#5f5668]">{pillar.description}</p>
                  </article>
                ))}
              </div>
            </div>

            <PhotoMosaic
              items={[
                {
                  src: "/imagens_megabox/quem-somos.png",
                  alt: "Equipe comercial do Grupo Megabox",
                  label: "Equipe",
                },
                {
                  src: "/imagens_megabox/hero-3.png",
                  alt: "Atendimento consultivo e acompanhamento comercial",
                  label: "Atendimento",
                },
                {
                  src: "/imagens_megabox/galpao_logistica.webp",
                  alt: "Estrutura de cobertura nacional",
                  label: "Cobertura nacional",
                },
              ]}
            />
          </div>
        </section>

        <section className="pb-14 md:pb-16">
          <div className="mx-auto max-w-6xl px-6">
            <MarkdownTopicSections
              markdown={rawMarkdown}
              skip={1}
              media={[
                {
                  src: "/imagens_megabox/hero-2.png",
                  alt: "Escritorio comercial e suporte nacional",
                  label: "Escritorio",
                },
                {
                  src: "/imagens_megabox/hero-1.jpg",
                  alt: "Atendimento e negociacao logistica",
                  label: "Atendimento",
                },
                {
                  src: "/imagens_megabox/galpao_logistica.webp",
                  alt: "Resultados e operacao logistica",
                  label: "Resultados",
                },
                {
                  src: "/imagens_megabox/film_stretch.webp",
                  alt: "Relacionamento e suporte comercial",
                  label: "Relacionamento",
                },
              ]}
            />

            <div className="mt-10 rounded-[28px] border border-white/60 bg-white/90 p-6 shadow-xl shadow-[#2f173f]/10 md:p-10">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">Proximo passo</p>
              <h2 className="mt-3 font-display text-2xl text-[#1d1824] md:text-3xl">
                Precisa de cotacao rapida?
              </h2>
              <p className="mt-3 text-sm text-[#5f5668] md:text-base">
                Envie produto, quantidade e local de entrega. Se tiver fotos ou especificacoes, melhor ainda.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  href="/#cotacao"
                  className="inline-flex justify-center rounded-full bg-[#730790] px-7 py-4 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-xl shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
                >
                  Ir para cotacao
                </Link>
                <a
                  href={marketingWhatsAppWithText(
                    "Ola! Quero uma cotacao (paletes / chapatex / racks). Posso enviar as medidas e fotos?",
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex justify-center rounded-full border border-[#730790]/30 bg-white/80 px-7 py-4 text-xs font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-xl shadow-[#2f173f]/10 transition hover:translate-y-[-1px] hover:border-[#730790]"
                >
                  WhatsApp
                </a>
                <Link
                  href="/produtos-e-servicos/"
                  className="inline-flex justify-center rounded-full border border-[#730790]/20 bg-white/80 px-7 py-4 text-xs font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-xl shadow-[#2f173f]/10 transition hover:translate-y-[-1px] hover:border-[#730790]"
                >
                  Ver produtos e servicos
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <FloatingActions
        navItems={marketingNavItems}
        whatsappHref={marketingWhatsAppWithText(
          "Ola! Quero uma cotacao rapida de paletes, racks e chapatex.",
        )}
      />
    </div>
  );
}

