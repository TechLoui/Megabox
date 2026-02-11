import Link from "next/link";
import { MegaboxBrand } from "@/components/megabox-brand";
import type { MarketingNavItem } from "@/lib/marketing-nav";

export function MarketingHeader({ navItems }: { navItems: MarketingNavItem[] }) {
  return (
    <header className="fixed top-0 z-50 w-full border-b border-white/60 bg-white/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-5">
        <MegaboxBrand
          size="md"
          tagline={<span className="hidden sm:block">Soluções logísticas</span>}
        />

        <nav className="hidden items-center gap-6 rounded-full bg-white/85 px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#3a2f45] shadow-lg shadow-[#2f173f]/10 backdrop-blur lg:flex">
          {navItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="transition hover:text-[#730790]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <Link
          href="/#cotacao"
          className="hidden rounded-full bg-[#730790] px-5 py-3 text-xs font-semibold uppercase tracking-wide text-white shadow-lg shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576] lg:inline-flex"
        >
          Cotação Rápida
        </Link>
      </div>
    </header>
  );
}

