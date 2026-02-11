import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { MarketingHeader } from "@/components/marketing-header";
import { MarkdownTopicSections } from "@/components/markdown-topic-sections";
import { FloatingActions } from "@/components/floating-actions";
import { readCopysTopLevelSection } from "@/lib/copys.server";
import { marketingNavItems, marketingWhatsAppWithText } from "@/lib/marketing-nav";
import { siteContent } from "@/lib/site-content";

export const metadata: Metadata = {
  title: "Quem Somos | Grupo Megabox",
  description:
    "Conheça o Grupo Megabox: atendimento consultivo, soluções logísticas e suporte comercial para produtos industriais em todo o Brasil.",
};

export default async function QuemSomosPage() {
  const rawMarkdown = await readCopysTopLevelSection("Quem Somos");
  const markdown = rawMarkdown;
  const heroTitleMatch = rawMarkdown.match(/\*\*Título:\*\*\s*(.+)\s*$/im);
  const heroTitle = heroTitleMatch?.[1]?.trim() || "Quem Somos";

  return (
    <div className="mesh-bg text-[#1a1822]">
      <MarketingHeader navItems={marketingNavItems} />

      <main className="pt-24">
        <section className="relative overflow-hidden pb-14 pt-10 md:pb-16">
          <div className="absolute inset-0">
            <Image
              src="/imagens_megabox/galpao_logistica.webp"
              alt="Estrutura logística do Grupo Megabox"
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
              <h1 className="mt-4 font-display text-4xl leading-tight md:text-5xl">
                {heroTitle}
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-base text-white/80 md:text-lg">
                Soluções comerciais estratégicas para produtos logísticos, com apoio nas negociações e
                abrangência em todo o território nacional.
              </p>

              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link
                  href="/#cotacao"
                  className="inline-flex rounded-full bg-[#730790] px-7 py-4 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-xl shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
                >
                  Solicitar cotação
                </Link>
                <a
                  href={marketingWhatsAppWithText(
                    "Olá! Quero falar com um especialista Megabox.",
                  )}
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

        <section className="pb-14 md:pb-16">
          <div className="mx-auto max-w-6xl px-6">
            <MarkdownTopicSections
              markdown={markdown}
              skip={1}
              media={[
                {
                  src: "/imagens_megabox/hero-2.png",
                  alt: "Escritório comercial e suporte nacional",
                  label: "Escritório",
                },
                {
                  src: "/imagens_megabox/hero-1.jpg",
                  alt: "Atendimento e negociação logística",
                  label: "Atendimento",
                },
                {
                  src: "/imagens_megabox/galpao_logistica.webp",
                  alt: "Resultados e operação logística",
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
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                Próximo passo
              </p>
              <h2 className="mt-3 font-display text-2xl text-[#1d1824] md:text-3xl">
                Precisa de cotação rápida?
              </h2>
              <p className="mt-3 text-sm text-[#5f5668] md:text-base">
                Envie produto, quantidade e local de entrega. Se tiver fotos ou especificações, melhor
                ainda.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  href="/#cotacao"
                  className="inline-flex justify-center rounded-full bg-[#730790] px-7 py-4 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-xl shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
                >
                  Ir para cotação
                </Link>
                <a
                  href={marketingWhatsAppWithText(
                    "Olá! Quero uma cotação (paletes / chapatex / racks). Posso enviar as medidas e fotos?",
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
                  Ver produtos e serviços
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <FloatingActions
        navItems={marketingNavItems}
        whatsappHref={marketingWhatsAppWithText(
          "Olá! Quero uma cotação rápida de paletes, racks e chapatex.",
        )}
      />
    </div>
  );
}
