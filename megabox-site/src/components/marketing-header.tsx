"use client";

import { MegaboxBrand } from "@/components/megabox-brand";
import type { MarketingNavItem } from "@/lib/marketing-nav";
import { useEffect, useRef, useState } from "react";

export function MarketingHeader({ navItems }: { navItems: MarketingNavItem[] }) {
  const [isMegaboxMenuOpen, setIsMegaboxMenuOpen] = useState(false);
  const megaboxMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (!megaboxMenuRef.current) return;
      if (!megaboxMenuRef.current.contains(event.target as Node)) {
        setIsMegaboxMenuOpen(false);
      }
    };

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMegaboxMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  return (
    <header className="fixed top-0 z-50 hidden w-full lg:block">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-5 text-white">
        <MegaboxBrand
          href="/#home"
          variant="inverse"
          size="md"
          tagline={<span className="hidden xl:block">Soluções logísticas</span>}
        />

        <nav className="hidden items-center gap-6 rounded-full bg-white/85 px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#3a2f45] shadow-lg shadow-[#2f173f]/10 backdrop-blur lg:flex">
          {navItems.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="transition hover:text-[#730790]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="relative hidden lg:inline-flex" ref={megaboxMenuRef}>
          <button
            type="button"
            onClick={() => setIsMegaboxMenuOpen((prev) => !prev)}
            aria-expanded={isMegaboxMenuOpen}
            aria-haspopup="menu"
            aria-controls="megabox-menu"
            className="inline-flex items-center gap-2 rounded-full bg-[#730790] px-5 py-3 text-xs font-semibold uppercase tracking-wide text-white shadow-lg shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
          >
            Sou Megabox
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`h-4 w-4 transition ${isMegaboxMenuOpen ? "rotate-180" : ""}`}
              aria-hidden="true"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>

          <div
            id="megabox-menu"
            role="menu"
            className={`absolute right-0 top-full z-50 mt-3 w-56 origin-top-right rounded-2xl border border-white/70 bg-white/95 p-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#3a2f45] shadow-xl shadow-[#2f173f]/15 backdrop-blur transition ${
              isMegaboxMenuOpen
                ? "pointer-events-auto translate-y-0 opacity-100"
                : "pointer-events-none -translate-y-1 opacity-0"
            }`}
          >
            <a
              href="/login/vendedor"
              role="menuitem"
              onClick={() => setIsMegaboxMenuOpen(false)}
              className="flex items-center justify-between rounded-xl px-3 py-3 transition hover:bg-[#730790]/10"
            >
              Sou vendedor
            </a>
            <a
              href="/login/cliente"
              role="menuitem"
              onClick={() => setIsMegaboxMenuOpen(false)}
              className="flex items-center justify-between rounded-xl px-3 py-3 transition hover:bg-[#730790]/10"
            >
              Sou cliente
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}
