import Link from "next/link";
import type { ReactNode } from "react";

type MegaboxBrandProps = {
  href?: string;
  className?: string;
  variant?: "light" | "inverse";
  size?: "sm" | "md" | "lg";
  tagline?: ReactNode;
};

const sizeMap = {
  sm: { icon: 34, title: "text-lg", subtitle: "text-[10px]", tagline: "text-[11px]" },
  md: { icon: 40, title: "text-xl", subtitle: "text-[11px]", tagline: "text-xs" },
  lg: { icon: 46, title: "text-2xl", subtitle: "text-xs", tagline: "text-sm" },
} as const;

function MegaboxMark({
  size,
  variant,
}: {
  size: number;
  variant: "light" | "inverse";
}) {
  const stroke = variant === "inverse" ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.9)";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="megabox-grad" x1="10" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#730790" />
          <stop offset="1" stopColor="#8c1aa6" />
        </linearGradient>
        <linearGradient id="megabox-glow" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop stopColor="rgba(255,255,255,0.18)" />
          <stop offset="1" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>

      <rect x="6" y="6" width="52" height="52" rx="16" fill="url(#megabox-grad)" />
      <rect x="6" y="6" width="52" height="52" rx="16" fill="url(#megabox-glow)" />

      {/* Minimal cube/box mark */}
      <path
        d="M20 27.5L32 21l12 6.5-12 6.5-12-6.5Z"
        fill="rgba(255,255,255,0.20)"
      />
      <path
        d="M20 27.5v12.5L32 46.5V34"
        fill="rgba(255,255,255,0.12)"
      />
      <path
        d="M44 27.5v12.5L32 46.5V34"
        fill="rgba(0,0,0,0.10)"
      />
      <path
        d="M20 27.5L32 34l12-6.5M20 27.5L32 21l12 6.5M20 27.5v12.5L32 46.5l12-6.5V27.5"
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MegaboxBrand({
  href = "/",
  className = "",
  variant = "light",
  size = "md",
  tagline,
}: MegaboxBrandProps) {
  const styles = sizeMap[size];
  const titleColor = variant === "inverse" ? "text-white" : "text-[#1d1824]";
  const subtitleColor = variant === "inverse" ? "text-white/70" : "text-[#730790]";
  const taglineColor = variant === "inverse" ? "text-white/70" : "text-[#5f5668]";

  return (
    <Link href={href} className={`group inline-flex items-center gap-3 ${className}`}>
      <MegaboxMark size={styles.icon} variant={variant} />
      <div className="leading-tight">
        <div
          className={`${styles.subtitle} font-semibold uppercase tracking-[0.3em] ${subtitleColor}`}
        >
          Grupo
        </div>
        <div
          className={`${styles.title} font-display ${titleColor} transition group-hover:text-[#730790]`}
        >
          Megabox
        </div>
        {tagline ? (
          <div className={`${styles.tagline} font-medium ${taglineColor}`}>{tagline}</div>
        ) : null}
      </div>
    </Link>
  );
}

