export type MarketingNavItem = {
  label: string;
  href: string;
};

export const marketingNavItems: MarketingNavItem[] = [
  { label: "Home", href: "/#home" },
  { label: "Quem Somos", href: "/quem-somos/" },
  { label: "Produtos e Serviços", href: "/produtos-e-servicos/" },
  { label: "Cotação", href: "/#cotacao" },
  { label: "Contato", href: "/#contato" },
];

export const marketingWhatsAppHref =
  "https://wa.me/5562993837165";

export function marketingWhatsAppWithText(text: string) {
  const url = new URL(marketingWhatsAppHref);
  url.searchParams.set("text", text);
  return url.toString();
}
