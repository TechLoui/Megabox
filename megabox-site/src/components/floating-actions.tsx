"use client";

import { useEffect, useState } from "react";
import { trackEvent } from "@/lib/analytics";

type NavItem = {
  label: string;
  href: string;
};

type FloatingActionsProps = {
  heroId?: string;
  navItems: NavItem[];
  whatsappHref: string;
};

export function FloatingActions({
  heroId = "home",
  navItems,
  whatsappHref,
}: FloatingActionsProps) {
  const [show, setShow] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const hero = document.getElementById(heroId);
    if (!hero) {
      setShow(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        const shouldShow = !entry.isIntersecting;
        setShow(shouldShow);
        if (!shouldShow) {
          setOpen(false);
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(hero);
    return () => observer.disconnect();
  }, [heroId]);

  useEffect(() => {
    if (!show) {
      setActive(false);
      setOpen(false);
      return;
    }

    let idleTimer: number;
    const activate = () => {
      setActive(true);
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        setActive(false);
        setOpen(false);
      }, 2200);
    };

    activate();

    const events: Array<keyof WindowEventMap> = [
      "scroll",
      "mousemove",
      "touchstart",
      "keydown",
    ];

    events.forEach((event) =>
      window.addEventListener(event, activate, { passive: true })
    );

    return () => {
      window.clearTimeout(idleTimer);
      events.forEach((event) =>
        window.removeEventListener(event, activate as EventListener)
      );
    };
  }, [show]);

  if (!show) return null;

  const visibilityClass = active
    ? "opacity-100 pointer-events-auto"
    : "opacity-0 pointer-events-none";

  return (
    <>
      <div
        className={`fixed bottom-20 right-2 z-50 flex flex-col items-end transition-opacity duration-300 sm:bottom-24 sm:right-4 lg:hidden ${visibilityClass}`}
      >
        <div
          className={`mb-3 origin-bottom-right rounded-3xl border border-white/60 bg-white/95 px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5f5668] shadow-xl shadow-[#2f173f]/10 backdrop-blur transition ${
            open
              ? "pointer-events-auto scale-100 opacity-100"
              : "pointer-events-none scale-95 opacity-0"
          }`}
        >
          <nav className="flex flex-col gap-3">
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
        </div>

        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#730790] text-white shadow-lg shadow-[#730790]/30"
        >
          <span className="sr-only">
            {open ? "Fechar menu" : "Abrir menu"}
          </span>
          {open ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
            >
              <path d="M18 6L6 18" />
              <path d="M6 6l12 12" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
            >
              <path d="M3 6h18" />
              <path d="M3 12h18" />
              <path d="M3 18h18" />
            </svg>
          )}
        </button>
      </div>

      <a
        href={whatsappHref}
        onClick={() => trackEvent({ type: "site_whatsapp_click", page: window.location.pathname })}
        className={`fixed bottom-2 right-2 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#1fb66b] text-white shadow-2xl shadow-[#1fb66b]/40 transition hover:scale-105 sm:bottom-4 sm:right-4 ${visibilityClass} lg:bottom-6 lg:right-6 lg:opacity-100 lg:pointer-events-auto`}
        aria-label="WhatsApp Grupo Megabox"
      >
        <svg
          viewBox="0 0 32 32"
          fill="currentColor"
          className="h-7 w-7"
          aria-hidden="true"
        >
          <path d="M19.11 17.11c-.29-.14-1.7-.84-1.96-.93-.26-.1-.45-.14-.63.14-.18.29-.73.93-.89 1.12-.16.19-.33.21-.62.07-.29-.14-1.22-.45-2.33-1.43-.86-.77-1.44-1.72-1.61-2.01-.17-.29-.02-.45.12-.59.12-.12.29-.33.43-.5.14-.17.19-.29.29-.48.1-.19.05-.36-.02-.5-.07-.14-.63-1.52-.87-2.08-.23-.55-.46-.47-.63-.48-.16-.01-.35-.01-.53-.01-.19 0-.5.07-.77.36-.26.29-1 1-1 2.44 0 1.44 1.03 2.83 1.17 3.03.14.19 2.03 3.1 4.92 4.35.69.3 1.22.48 1.64.62.69.22 1.32.19 1.82.12.55-.08 1.7-.69 1.94-1.36.24-.67.24-1.24.17-1.36-.07-.12-.26-.19-.55-.33z" />
          <path d="M26.5 5.5C23.62 2.62 19.82 1 15.82 1 7.53 1 .82 7.71.82 16c0 2.56.67 5.06 1.95 7.28L1 31l7.94-1.73A14.9 14.9 0 0 0 15.82 31c8.28 0 15-6.71 15-15 0-4-1.62-7.82-4.32-10.5zM15.82 28.3c-2.3 0-4.55-.62-6.53-1.78l-.47-.28-4.71 1.03 1.02-4.59-.31-.47a12.34 12.34 0 0 1-1.89-6.56c0-6.82 5.55-12.37 12.37-12.37 3.3 0 6.4 1.29 8.73 3.61a12.3 12.3 0 0 1 3.62 8.76c0 6.82-5.55 12.35-12.37 12.35z" />
        </svg>
      </a>
    </>
  );
}


