import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BrazilFlagIcon } from "@/components/brazil-flag-icon";
import { FloatingActions } from "@/components/floating-actions";
import { MarketingHeader } from "@/components/marketing-header";
import { marketingNavItems, marketingWhatsAppWithText } from "@/lib/marketing-nav";

export const metadata: Metadata = {
  title: "Sobre a Megabox",
  description:
    "Conheça a Megabox, empresa brasileira especializada em soluções logísticas com atendimento nacional, transparência e foco em resultado.",
};

const specialties = [
  "Paletes de madeira, plástico e metal",
  "Chapatex e separadores",
  "Porta-paletes e estruturas logísticas",
];

const sectors = [
  "Indústrias",
  "Agronegócio",
  "Transportadoras",
  "E-commerce",
  "Centros de distribuição",
];

const values = ["Ética", "Compromisso", "Agilidade", "Parceria com o cliente", "Qualidade em cada entrega"];

export default function SobrePage() {
  const whatsappHref = marketingWhatsAppWithText(
    "Olá! Quero falar com um especialista da Megabox.",
  );

  return (
    <div className="mesh-bg text-[#1a1822]">
      <MarketingHeader navItems={marketingNavItems} />

      <main className="pt-[118px] sm:pt-[124px] xl:pt-[78px]">
        <section
          id="sobre-hero"
          className="relative overflow-hidden pb-12 pt-14 sm:pb-14 sm:pt-16 md:pb-16 lg:pt-20"
        >
          <div className="absolute inset-0">
            <Image
              src="/imagens_megabox/quem-somos.png"
              alt="Equipe e operação comercial Megabox"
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
                Sobre a Megabox
              </span>
              <h1 className="mt-4 font-display text-3xl leading-tight sm:text-4xl md:text-5xl">
                Soluções logísticas com atendimento nacional
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-sm text-white/80 sm:mt-5 sm:text-base md:text-lg">
                A Megabox é uma empresa brasileira especializada em soluções logísticas, focada em fornecer estrutura,
                organização e eficiência para empresas de todo o Brasil.
              </p>
              <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-white">
                Presença nacional
                <BrazilFlagIcon animated />
              </div>
            </div>
          </div>
        </section>

        <section className="pb-10 sm:pb-12 md:pb-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="rounded-[28px] border border-white/60 bg-white/90 p-5 shadow-xl shadow-[#2f173f]/10 sm:p-6 md:p-10">
              <h2 className="font-display text-2xl text-[#1d1824] sm:text-3xl">Quem é o Grupo Megabox?</h2>
              <p className="mt-4 text-sm leading-relaxed text-[#5f5668] sm:text-base">
                O <strong>Grupo Megabox</strong> nasceu com o propósito de oferecer soluções logísticas simples,
                eficientes e acessíveis para empresas que precisam de estrutura, organização e agilidade no transporte
                e armazenagem de seus produtos.
              </p>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <article className="rounded-2xl border border-[#730790]/15 bg-white/80 p-5">
                  <h3 className="font-display text-xl text-[#1d1824]">Somos especialistas em</h3>
                  <ul className="mt-4 space-y-2 text-sm text-[#5f5668] sm:text-base">
                    {specialties.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </article>
                <article className="rounded-2xl border border-[#730790]/15 bg-white/80 p-5">
                  <h3 className="font-display text-xl text-[#1d1824]">Atendemos clientes em todo o Brasil</h3>
                  <ul className="mt-4 space-y-2 text-sm text-[#5f5668] sm:text-base">
                    {sectors.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </article>
              </div>
            </div>
          </div>
        </section>

        <section className="pb-10 sm:pb-12 md:pb-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <article className="rounded-[24px] border border-white/60 bg-white/90 p-5 shadow-xl shadow-[#2f173f]/10 sm:p-6">
                <h3 className="font-display text-xl text-[#1d1824]">Nossa missão</h3>
                <p className="mt-3 text-sm leading-relaxed text-[#5f5668] sm:text-base">
                  Oferecer soluções logísticas inteligentes, com atendimento humano, transparência e compromisso com
                  resultados.
                </p>
              </article>
              <article className="rounded-[24px] border border-white/60 bg-white/90 p-5 shadow-xl shadow-[#2f173f]/10 sm:p-6">
                <h3 className="font-display text-xl text-[#1d1824]">Nossa visão</h3>
                <p className="mt-3 text-sm leading-relaxed text-[#5f5668] sm:text-base">
                  Ser referência nacional como fornecedor de paletes e produtos logísticos.
                </p>
              </article>
              <article className="rounded-[24px] border border-white/60 bg-white/90 p-5 shadow-xl shadow-[#2f173f]/10 sm:p-6 sm:col-span-2 lg:col-span-1">
                <h3 className="font-display text-xl text-[#1d1824]">Nossos valores</h3>
                <ul className="mt-3 space-y-2 text-sm text-[#5f5668] sm:text-base">
                  {values.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </article>
            </div>
          </div>
        </section>

        <section className="pb-12 sm:pb-14 md:pb-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="rounded-[28px] bg-gradient-to-br from-[#2a0f3b] via-[#4d1b69] to-[#210b30] p-8 text-white shadow-2xl shadow-[#210b30]/40 sm:p-10 md:p-12">
              <h2 className="font-display text-3xl md:text-4xl">Megabox – A solução comercial que você precisa.</h2>
              <p className="mt-3 text-base text-white/85 md:text-lg">
                Se você precisa de paletes para sua operação, a Megabox fornece paletes de madeira, plástico e metal
                em todo o Brasil. Solicite sua cotação.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  href="/#cotacao"
                  className="inline-flex w-full justify-center rounded-full bg-white px-7 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#4d1b69] shadow-xl shadow-black/20 transition hover:translate-y-[-1px] hover:bg-[#f4eafc] sm:w-auto sm:px-8 sm:py-4 sm:text-xs sm:tracking-[0.25em]"
                >
                  Solicitar cotação
                </Link>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full justify-center rounded-full bg-[#1fb66b] px-7 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white shadow-xl shadow-[#1fb66b]/35 transition hover:translate-y-[-1px] hover:bg-[#199958] sm:w-auto sm:px-8 sm:py-4 sm:text-xs sm:tracking-[0.25em]"
                >
                  Falar no WhatsApp
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <FloatingActions heroId="sobre-hero" navItems={marketingNavItems} whatsappHref={whatsappHref} />
    </div>
  );
}
