type BrazilFlagIconProps = {
  className?: string;
  animated?: boolean;
};

export function BrazilFlagIcon({ className = "", animated = false }: BrazilFlagIconProps) {
  return (
    <span
      className={`inline-flex h-5 w-7 items-center justify-center overflow-hidden rounded-[3px] border border-black/10 bg-[#009c3b] shadow-sm ${
        animated ? "megabox-flag-wave origin-left" : ""
      } ${className}`}
      aria-label="Bandeira do Brasil"
      role="img"
    >
      <svg viewBox="0 0 28 20" className="h-full w-full" aria-hidden="true">
        <rect width="28" height="20" fill="#009c3b" />
        <polygon points="14,2.4 25,10 14,17.6 3,10" fill="#ffdf00" />
        <circle cx="14" cy="10" r="4.2" fill="#002776" />
      </svg>
    </span>
  );
}
