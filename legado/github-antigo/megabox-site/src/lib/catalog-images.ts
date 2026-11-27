export const isWebp = (value: string) => value.toLowerCase().includes(".webp");

const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export function pickFallbackCatalogImage({
  type,
  name,
}: {
  type?: string;
  name?: string;
}) {
  const normalizedName = normalize(name ?? "");
  const hasUsed = normalizedName.includes("usado") || normalizedName.includes("usada");
  const hasNew = normalizedName.includes("novo") || normalizedName.includes("nova");

  if (normalizedName.includes("chapatex")) {
    return "/imagens_megabox/chapatex.png";
  }

  if (normalizedName.includes("metal")) {
    return "/imagens_megabox/palete_metal.png";
  }

  if (normalizedName.includes("plastico") || normalizedName.includes("plástico")) {
    return "/imagens_megabox/estrado_plastico.jpeg";
  }

  if (hasUsed) {
    return "/imagens_megabox/palete_madeira.png";
  }

  if (type === "servico" || normalizedName.includes("reforma")) {
    return "/imagens_megabox/empilhadeira.png";
  }

  return "/imagens_megabox/paletes-madeira.png";
}

export function rankCatalogItem(name?: string) {
  const normalizedName = normalize(name ?? "");
  const hasUsed = normalizedName.includes("usado") || normalizedName.includes("usada");
  const hasNew = normalizedName.includes("novo") || normalizedName.includes("nova");

  const rules: Array<{ rank: number; match: boolean }> = [
    { rank: 0, match: normalizedName.includes("palete") && hasUsed },
    { rank: 1, match: normalizedName.includes("palete") && hasNew },
    { rank: 2, match: normalizedName.includes("chapatex") && hasUsed },
    { rank: 3, match: normalizedName.includes("chapatex") && hasNew },
    { rank: 4, match: normalizedName.includes("reforma") && normalizedName.includes("palete") },
    { rank: 5, match: normalizedName.includes("palete") && normalizedName.includes("plastico") },
    { rank: 6, match: normalizedName.includes("palete") && normalizedName.includes("metal") },
  ];

  const found = rules.find((rule) => rule.match);
  return found ? found.rank : 99;
}
