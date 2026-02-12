import Image from "next/image";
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

function MegaboxMark({ size }: { size: number }) {
  return (
    <Image
      src="/imagens_megabox/logo.svg"
      alt="Logo Grupo Megabox"
      width={size}
      height={size}
      className="shrink-0 object-contain"
      priority
    />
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
      <MegaboxMark size={styles.icon} />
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
