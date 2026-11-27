"use client";

import Image from "next/image";
import type { MarketingNavItem } from "@/lib/marketing-nav";
import { marketingWhatsAppWithText } from "@/lib/marketing-nav";

export function MarketingHeader({ navItems }: { navItems: MarketingNavItem[] }) {
  const whatsappHeaderHref = marketingWhatsAppWithText(
    "Olá! Quero solicitar uma cotação da Megabox.",
  );

  return (
    <header className="fixed top-0 z-50 w-full border-b border-[#ece7f3] bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
        <a href="/#home" className="inline-flex shrink-0 items-center">
          <Image
            src="/imagens_megabox/logo_megabox.png"
            alt="Logo Megabox"
            width={170}
            height={68}
            className="h-auto w-auto max-w-[170px] object-contain sm:max-w-[210px]"
            priority
          />
        </a>

        <nav className="hidden flex-1 items-center justify-center gap-1 xl:flex">
          {navItems.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="rounded-full px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#3a2f45] transition hover:bg-[#730790]/10 hover:text-[#730790]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <a
          href={whatsappHeaderHref}
          target="_blank"
          rel="noreferrer"
          className="ml-auto inline-flex items-center justify-center rounded-full bg-[#1fb66b] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white shadow-lg shadow-[#1fb66b]/35 transition hover:-translate-y-0.5 hover:bg-[#199958] sm:px-5 sm:py-2.5 sm:text-xs"
        >
          WhatsApp
        </a>
      </div>

      <div className="mx-auto flex w-full max-w-7xl gap-2 overflow-x-auto px-4 pb-3 xl:hidden sm:px-6">
        {navItems.map((item) => (
          <a
            key={item.label}
            href={item.href}
            className="whitespace-nowrap rounded-full border border-[#e9e0f4] bg-[#faf8fd] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#51396c]"
          >
            {item.label}
          </a>
        ))}
      </div>
    </header>
  );
}
