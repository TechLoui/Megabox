export type MarketingNavItem = {
  label: string;
  href: string;
};

export const marketingNavItems: MarketingNavItem[] = [
  { label: "Home", href: "/#home" },
  { label: "Paletes", href: "/paletes/" },
  { label: "Chapatex", href: "/chapatex/" },
  { label: "Soluções", href: "/produtos-e-servicos/" },
  { label: "Sobre", href: "/sobre/" },
  { label: "Cotação", href: "/#cotacao" },
];

export const marketingWhatsAppHref = "https://wa.me/5562993837165";

export function marketingWhatsAppWithText(text: string) {
  const url = new URL(marketingWhatsAppHref);
  url.searchParams.set("text", text);
  return url.toString();
}
