import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { FloatingActions } from "@/components/floating-actions";
import { MarketingHeader } from "@/components/marketing-header";
import { marketingNavItems, marketingWhatsAppWithText } from "@/lib/marketing-nav";

export const metadata: Metadata = {
  title: "Chapatex | Megabox",
  description:
    "Chapatex e separadores logísticos com pronta entrega em todo o Brasil para proteção, separação e otimização de cargas.",
};

const usages = [
  "Separar produtos em paletes",
  "Proteger cargas frágeis",
  "Substituir paletes em alguns casos",
  "Otimizar espaço no transporte",
];

const sectors = ["Indústrias", "Distribuidores", "Transportadoras", "Centros de logística"];

const benefits = [
  "Leve e resistente",
  "Fácil manuseio",
  "Reduz custos logísticos",
  "Reutilizável",
  "Sustentável",
];

const portfolio = ["Chapatex novos", "Chapatex usados", "Venda em grandes volumes", "Atendimento nacional"];

export default function ChapatexPage() {
  const whatsappHref = marketingWhatsAppWithText(
    "Olá! Quero cotação de chapatex e separadores logísticos.",
  );

  return (
    <div className="mesh-bg text-[#1a1822]">
      <MarketingHeader navItems={marketingNavItems} />

      <main className="pt-[118px] sm:pt-[124px] xl:pt-[78px]">
        <section
          id="chapatex-hero"
          className="relative overflow-hidden pb-12 pt-14 sm:pb-14 sm:pt-16 md:pb-16 lg:pt-20"
        >
          <div className="absolute inset-0">
            <Image
              src="/imagens_megabox/chapatex.png"
              alt="Chapatex e separadores para logística"
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/50 to-[#140a1d]" />
          </div>

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center text-white">
              <h1 className="font-display text-3xl leading-tight sm:text-4xl md:text-5xl">
                Chapatex e Separadores Logísticos
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-sm text-white/80 sm:mt-5 sm:text-base md:text-lg">
                O chapatex é uma solução prática e econômica para proteção de cargas durante transporte e armazenagem.
                Na Megabox você encontra chapatex novos e usados, com pronta entrega para todo o Brasil.
              </p>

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

        <section className="pb-12 sm:pb-14 md:pb-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <article className="rounded-[28px] border border-white/60 bg-white/90 p-5 shadow-xl shadow-[#2f173f]/10 sm:p-6">
                <h2 className="font-display text-xl text-[#1d1824] sm:text-2xl">Para que serve o chapatex?</h2>
                <ul className="mt-4 space-y-2 text-sm text-[#5f5668] sm:text-base">
                  {usages.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </article>

              <article className="rounded-[28px] border border-white/60 bg-white/90 p-5 shadow-xl shadow-[#2f173f]/10 sm:p-6">
                <h2 className="font-display text-xl text-[#1d1824] sm:text-2xl">Muito utilizado em</h2>
                <ul className="mt-4 space-y-2 text-sm text-[#5f5668] sm:text-base">
                  {sectors.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </article>

              <article className="rounded-[28px] border border-white/60 bg-white/90 p-5 shadow-xl shadow-[#2f173f]/10 sm:p-6">
                <h2 className="font-display text-xl text-[#1d1824] sm:text-2xl">Vantagens do chapatex</h2>
                <ul className="mt-4 space-y-2 text-sm text-[#5f5668] sm:text-base">
                  {benefits.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </article>

              <article className="rounded-[28px] border border-white/60 bg-white/90 p-5 shadow-xl shadow-[#2f173f]/10 sm:p-6">
                <h2 className="font-display text-xl text-[#1d1824] sm:text-2xl">Megabox é fornecedor de chapatex</h2>
                <ul className="mt-4 space-y-2 text-sm text-[#5f5668] sm:text-base">
                  {portfolio.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </article>
            </div>

            <div className="mt-6 rounded-[28px] border border-white/60 bg-white/90 p-5 shadow-xl shadow-[#2f173f]/10 sm:p-6 md:p-10">
              <p className="text-sm leading-relaxed text-[#5f5668] sm:text-base">
                Se você precisa de paletes para sua operação, a Megabox fornece paletes de madeira, plástico e metal
                em todo o Brasil. Solicite sua cotação.
              </p>
            </div>
          </div>
        </section>
      </main>

      <FloatingActions heroId="chapatex-hero" navItems={marketingNavItems} whatsappHref={whatsappHref} />
    </div>
  );
}
