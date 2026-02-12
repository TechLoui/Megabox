import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { FloatingActions } from "@/components/floating-actions";
import { MarketingHeader } from "@/components/marketing-header";
import { MarkdownTopicSections } from "@/components/markdown-topic-sections";
import { parseCopysBoldKeyValue, readCopysTopLevelSection } from "@/lib/copys.server";
import { marketingNavItems, marketingWhatsAppWithText } from "@/lib/marketing-nav";
import { siteContent } from "@/lib/site-content";

export const metadata: Metadata = {
  title: "Quem Somos | Grupo Megabox",
  description:
    "Conheça o Grupo Megabox: atendimento consultivo, soluções logísticas e suporte comercial para produtos industriais em todo o Brasil.",
};

export default async function QuemSomosPage() {
  const rawMarkdown = await readCopysTopLevelSection("Quem Somos");
  const heroTitle =
    parseCopysBoldKeyValue(rawMarkdown, "Título") ??
    parseCopysBoldKeyValue(rawMarkdown, "Titulo") ??
    "Quem Somos";

  const pillars = [
    {
      title: "Atendimento consultivo",
      description:
        "Equipe comercial preparada para entender o contexto da operação e indicar a melhor alternativa para cada necessidade.",
      media: {
        src: "/imagens_megabox/atendimento.png",
        alt: "Atendimento consultivo e acompanhamento comercial",
        label: "Atendimento",
      },
    },
    {
      title: "Cobertura nacional 🇧🇷",
      description:
        "Rede de fabricantes e distribuidores homologados para garantir escala, prazo e competitividade em todo o Brasil.",
      media: {
        src: "/imagens_megabox/cobertura-nacional.png",
        alt: "Estrutura de cobertura nacional",
        label: "Cobertura nacional 🇧🇷",
      },
    },
    {
      title: "Gestão ponta a ponta",
      description:
        "Acompanhamento da cotação ao pós-venda com foco em previsibilidade, relacionamento e qualidade de entrega.",
      media: {
        src: "/imagens_megabox/gestao.png",
        alt: "Equipe comercial do Grupo Megabox",
        label: "Gestão",
      },
    },
  ];

  return (
    <div className="mesh-bg text-[#1a1822]">
      <MarketingHeader navItems={marketingNavItems} />

      <main className="pt-0">
        <section
          id="quem-somos-hero"
          className="relative overflow-hidden pb-12 pt-24 sm:pb-14 sm:pt-28 md:pb-16 lg:pt-32"
        >
          <div className="absolute inset-0">
            <Image
              src="/imagens_megabox/hero-2.png"
              alt="Estrutura logística do Grupo Megabox"
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/45 to-[#140a1d]" />
          </div>

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center text-white">
              <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/80 sm:text-xs sm:tracking-[0.3em]">
                Institucional
              </span>
              <h1 className="mt-4 font-display text-3xl leading-tight sm:text-4xl md:text-5xl">{heroTitle}</h1>
              <p className="mx-auto mt-4 max-w-2xl text-sm text-white/80 sm:mt-5 sm:text-base md:text-lg">
                Soluções comerciais estratégicas para produtos logísticos, com agilidade na cotação e relacionamento
                de longo prazo.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:justify-center">
                <Link
                  href="/#cotacao"
                  className="inline-flex w-full justify-center rounded-full bg-[#730790] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white shadow-xl shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576] sm:w-auto sm:px-7 sm:py-4 sm:text-xs sm:tracking-[0.25em]"
                >
                  Solicitar cotação
                </Link>
                <a
                  href={marketingWhatsAppWithText("Olá! Quero falar com um especialista Megabox.")}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full justify-center rounded-full border border-white/50 bg-white/10 px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white shadow-xl shadow-black/10 backdrop-blur transition hover:bg-white/15 sm:w-auto sm:px-7 sm:py-4 sm:text-xs sm:tracking-[0.25em]"
                >
                  Falar no WhatsApp
                </a>
              </div>
            </div>

            <div className="mt-8 grid gap-3 rounded-3xl border border-white/15 bg-white/10 p-4 text-white/90 backdrop-blur sm:mt-10 sm:grid-cols-3 sm:gap-4 sm:p-6">
              {siteContent.stats.items.map((item) => {
                const isEmphasis = item.emphasis === "wood";
                return (
                  <div
                    key={item.label}
                    className={`rounded-2xl border border-white/15 p-4 text-center shadow-lg shadow-black/10 ${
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
                    <p className="mt-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/70 sm:text-[11px]">
                      {item.label}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="pb-10 sm:pb-12 md:pb-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="rounded-[28px] border border-white/60 bg-white/90 p-5 shadow-xl shadow-[#2f173f]/10 sm:p-6 md:p-10">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                Proposta de valor
              </p>
              <h2 className="mt-3 font-display text-xl text-[#1d1824] sm:text-2xl md:text-3xl">
                Relação comercial focada em resultado, prazo e confiança
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#5f5668] sm:text-base">
                Nosso time organiza cada atendimento para reduzir o tempo de resposta, aumentar a assertividade da
                proposta e manter previsibilidade na operação do cliente.
              </p>
            </div>

            <div className="mt-6 grid gap-6">
              {pillars.map((pillar, index) => {
                const reversed = index % 2 === 1;
                return (
                    <article
                      key={pillar.title}
                      className={`group overflow-hidden rounded-[32px] border border-white/60 bg-white/90 shadow-xl shadow-[#2f173f]/10 lg:flex ${
                        reversed ? "lg:flex-row-reverse" : ""
                      }`}
                    >
                    <div className="relative aspect-[3/2] w-full lg:w-[520px] lg:shrink-0">
                      <Image
                        src={pillar.media.src}
                        alt={pillar.media.alt}
                        fill
                        sizes="(max-width: 1024px) 100vw, 520px"
                        className="object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/10" />
                      <div className="absolute bottom-4 left-4 max-w-[calc(100%-2rem)] rounded-full bg-black/45 px-4 py-2 text-center text-[9px] font-semibold uppercase leading-tight tracking-[0.2em] text-white backdrop-blur sm:text-[10px] sm:tracking-[0.25em]">
                        {pillar.media.label}
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-center p-5 sm:p-6 md:p-10">
                      <h3 className="font-display text-xl text-[#1d1824] sm:text-2xl">
                        {pillar.title}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-[#5f5668] sm:text-base">
                        {pillar.description}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="pb-12 pt-10 sm:pb-14 sm:pt-12 md:pb-16 md:pt-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <MarkdownTopicSections
              markdown={rawMarkdown}
              skip={1}
              media={[
                {
                  src: "/imagens_megabox/gestao.png",
                  alt: "Gestão comercial do Grupo Megabox",
                  label: "Grupo Megabox",
                  fit: "contain",
                },
                {
                  src: "/imagens_megabox/diferenciais.png",
                  alt: "Diferenciais do Grupo Megabox",
                  label: "Diferenciais",
                },
                {
                  src: "/imagens_megabox/credibilidade.png",
                  alt: "Credibilidade e resultados do Grupo Megabox",
                  label: "Credibilidade",
                },
                {
                  src: "/imagens_megabox/relacionamento.png",
                  alt: "Relacionamento e suporte comercial do Grupo Megabox",
                  label: "Relacionamento",
                },
              ]}
            />

            <div className="mt-8 rounded-[28px] border border-white/60 bg-white/90 p-5 text-center shadow-xl shadow-[#2f173f]/10 sm:mt-10 sm:p-6 sm:text-left md:p-10">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">Próximo passo</p>
              <h2 className="mt-3 font-display text-xl text-[#1d1824] sm:text-2xl md:text-3xl">
                Precisa de cotação rápida?
              </h2>
              <p className="mt-3 text-sm text-[#5f5668] sm:text-base">
                Envie produto, quantidade e local de entrega. Se tiver fotos ou especificações, melhor ainda.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  href="/#cotacao"
                  className="inline-flex w-full justify-center rounded-full bg-[#730790] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white shadow-xl shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576] sm:w-auto sm:px-7 sm:py-4 sm:text-xs sm:tracking-[0.25em]"
                >
                  Ir para cotação
                </Link>
                  <a
                    href={marketingWhatsAppWithText(
                    "Olá! Quero uma cotação (paletes / Chapatex / racks). Posso enviar as medidas e fotos?",
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex w-full justify-center rounded-full border border-[#730790]/30 bg-white/80 px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#730790] shadow-xl shadow-[#2f173f]/10 transition hover:translate-y-[-1px] hover:border-[#730790] sm:w-auto sm:px-7 sm:py-4 sm:text-xs sm:tracking-[0.25em]"
                >
                  WhatsApp
                </a>
                <Link
                  href="/produtos-e-servicos/"
                  className="inline-flex w-full justify-center rounded-full border border-[#730790]/20 bg-white/80 px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#730790] shadow-xl shadow-[#2f173f]/10 transition hover:translate-y-[-1px] hover:border-[#730790] sm:w-auto sm:px-7 sm:py-4 sm:text-xs sm:tracking-[0.25em]"
                >
                  Ver produtos e serviços
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <FloatingActions
        heroId="quem-somos-hero"
        navItems={marketingNavItems}
        whatsappHref={marketingWhatsAppWithText(
          "Olá! Quero uma cotação rápida de paletes, racks e Chapatex.",
        )}
      />
    </div>
  );
}
