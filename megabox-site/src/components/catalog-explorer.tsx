"use client";

import Image from "next/image";
import { useMemo, useState } from "react";

type Category = {
  name: string;
  products: string;
};

type CatalogExplorerProps = {
  title: string;
  eyebrow: string;
  supportingText: string;
  categories: Category[];
  selectedProduct?: string;
  onProductSelect?: (product: string) => void;
};

const categoryImages: Record<string, string> = {
  Paletes: "/imagens_megabox/paletes-madeira.png",
  "Embalagens e Proteção": "/imagens_megabox/chapatex.png",
  Armazenagem: "/imagens_megabox/paletes-madeira.png",
  "Serviços e Equipamentos": "/imagens_megabox/empilhadeira.png",
};

const productImages: Record<string, string> = {
  "Palete de madeira (Novos, usados e seminovos)":
    "/imagens_megabox/paletes-madeira.png",
  "Chapatex (Novas, usadas e seminovas)": "/imagens_megabox/chapatex.png",
  "Palete de plástico": "/imagens_megabox/estrado_plastico.jpeg",
  "Palete de Metal": "/imagens_megabox/palete_metal.png",
  "Porta Palete": "/imagens_megabox/solucoes-completas.png",
  "Rack Metálico": "/imagens_megabox/solucoes-completas.png",
  "Rack Aramado": "/imagens_megabox/solucoes-completas.png",
  "Gaiola Aramada": "/imagens_megabox/solucoes-completas.png",
  "Serviços (Reforma de paletes + Compra de paletes)":
    "/imagens_megabox/empilhadeira.png",
  "Reforma de paletes": "/imagens_megabox/empilhadeira.png",
  "Compra de paletes": "/imagens_megabox/empilhadeira.png",
};

const productDetails: Record<string, string[]> = {
  "Palete de madeira (Novos, usados e seminovos)": [
    "Modelos PBR, Europalete e sob medida.",
    "Tratamento ISPM 15 disponível.",
  ],
  "Chapatex (Novas, usadas e seminovas)": [
    "Proteção e isolamento para cargas.",
    "Opções novas, usadas e seminovas.",
  ],
  "Palete de plástico": [
    "Higiênico, leve e lavável.",
    "Alta resistência à umidade.",
  ],
  "Palete de Metal": [
    "Suporta cargas elevadas.",
    "Ideal para armazenagem pesada.",
  ],
  "Porta Palete": [
    "Estruturas modulares e seguras.",
    "Projetos sob medida.",
  ],
  "Rack Metálico": [
    "Organização e separação de estoque.",
    "Alta durabilidade.",
  ],
  "Rack Aramado": [
    "Ventilação e visibilidade.",
    "Movimentação rápida.",
  ],
  "Gaiola Aramada": [
    "Transporte seguro de mercadorias.",
    "Empilhável e resistente.",
  ],
  "Serviços (Reforma de paletes + Compra de paletes)": [
    "Reforma para prolongar a vida útil.",
    "Compra e reciclagem de paletes usados.",
  ],
  "Reforma de paletes": [
    "Reforço, troca e recuperação.",
    "Mais vida útil para os paletes.",
  ],
  "Compra de paletes": [
    "Compra de paletes usados.",
    "Reutilização e reciclagem.",
  ],
};

export function CatalogExplorer({
  title,
  eyebrow,
  supportingText,
  categories,
  selectedProduct,
  onProductSelect,
}: CatalogExplorerProps) {
  const [activeCategory, setActiveCategory] = useState(categories[0]?.name ?? "");
  const [expandedProduct, setExpandedProduct] = useState<string | null>(null);

  const selectedCategory = useMemo(
    () => categories.find((category) => category.name === activeCategory),
    [categories, activeCategory]
  );

  const productList = useMemo(() => {
    if (!selectedCategory) return [];
    return selectedCategory.products.split(",").map((item) => item.trim());
  }, [selectedCategory]);

  const toggleDetails = (item: string) => {
    setExpandedProduct((current) => (current === item ? null : item));
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-4 text-center lg:text-left">
        <span className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
          {eyebrow}
        </span>
        <h3 className="font-display text-2xl text-[#1d1824] md:text-3xl">
          {title}
        </h3>
        <p className="mx-auto max-w-3xl text-sm text-[#5a5263] md:text-base lg:mx-0">
          {supportingText}
        </p>
      </div>

      <div className="grid gap-8 xl:grid-cols-[220px_1fr]">
        <aside className="space-y-4">
          <div className="rounded-3xl border border-white/60 bg-white/85 p-5 shadow-lg shadow-[#2f173f]/10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
              Categorias
            </p>
            <div className="mt-4 flex flex-col gap-2">
              {categories.map((category) => {
                const count = category.products
                  .split(",")
                  .map((item) => item.trim())
                  .filter(Boolean).length;
                const isActive = activeCategory === category.name;
                return (
                  <button
                    key={category.name}
                    type="button"
                    onClick={() => setActiveCategory(category.name)}
                    className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide transition ${
                      isActive
                        ? "bg-[#730790] text-white shadow-lg shadow-[#730790]/30"
                        : "border border-[#730790]/15 bg-white/80 text-[#5d5466] hover:border-[#730790]/60"
                    }`}
                  >
                    <span>{category.name}</span>
                    <span
                      className={`rounded-full px-2 py-1 text-[10px] ${
                        isActive ? "bg-white/20" : "bg-[#730790]/10 text-[#730790]"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedCategory?.name && categoryImages[selectedCategory.name] ? (
            <div className="overflow-hidden rounded-3xl border border-white/60 bg-white/80 p-2 shadow-lg shadow-[#2f173f]/10">
              <div className="relative h-40 w-full overflow-hidden rounded-[22px]">
                <Image
                  src={categoryImages[selectedCategory.name]}
                  alt={selectedCategory.name}
                  fill
                  sizes="(max-width: 1280px) 100vw, 220px"
                  className="object-cover"
                />
              </div>
              <p className="px-3 pb-3 pt-4 text-[10px] font-semibold uppercase tracking-[0.3em] text-[#5d5466]">
                {selectedCategory.name}
              </p>
            </div>
          ) : null}
        </aside>

        <div className="space-y-6">
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {productList.map((item) => {
              const image =
                productImages[item] ?? categoryImages[selectedCategory?.name ?? ""];
              const details =
                productDetails[item] ?? ["Detalhes sob consulta.", "Atendimento nacional."];
              const isSelected = selectedProduct === item;
              const isExpanded = expandedProduct === item;
              return (
                <div
                  key={item}
                  className={`group flex h-full flex-col overflow-hidden rounded-3xl border bg-white/90 shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-1 ${
                    isSelected
                      ? "border-[#730790] ring-2 ring-[#730790]/20"
                      : "border-white/70"
                  }`}
                >
                  <div className="relative h-36 w-full">
                    {image ? (
                      <Image
                        src={image}
                        alt={item}
                        fill
                        sizes="(max-width: 1280px) 100vw, 240px"
                        className="object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : null}
                    {selectedCategory?.name ? (
                      <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#3a2f45] shadow">
                        {selectedCategory.name}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex h-full flex-col px-4 py-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#2b2334]">
                      {item}
                    </p>
                    <ul className="mt-3 space-y-2 text-xs text-[#5f5668] list-none p-0 m-0">
                      {details.map((detail) => (
                        <li key={detail} className="flex items-start gap-2">
                          <span className="mt-1 h-2 w-2 rounded-full bg-[#730790]" />
                          <span>{detail}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => toggleDetails(item)}
                        aria-expanded={isExpanded}
                        className="inline-flex items-center justify-center rounded-full border border-[#730790]/30 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#730790] transition hover:border-[#730790] hover:bg-[#730790]/5"
                      >
                        {isExpanded ? "Ocultar detalhes" : "Ver detalhes"}
                      </button>
                      <a
                        href="#cotacao"
                        onClick={() => onProductSelect?.(item)}
                        className="inline-flex items-center justify-center rounded-full bg-[#730790] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-white shadow-lg shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
                      >
                        Realizar cotação
                      </a>
                    </div>
                    {isExpanded ? (
                      <div className="mt-4 rounded-2xl border border-[#730790]/10 bg-white/80 p-4 text-xs text-[#4f475b]">
                        <p className="font-semibold text-[#2b2334]">
                          Detalhes cadastrados
                        </p>
                        <p className="mt-2">
                          Fotos, descrições e especificações são gerenciadas no painel
                          do vendedor e exibidas aqui.
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="rounded-3xl border border-[#730790]/15 bg-white/80 p-5 text-sm text-[#4f475b] shadow-lg shadow-[#2f173f]/10">
            <p className="font-semibold text-[#2d2436]">
              Visualize detalhes e avance para cotação
            </p>
            <p className="mt-2">
              Cada produto e serviço pode exibir informações completas, fotos e
              condições especiais direto no catálogo.
            </p>
          </div>
        </div>

      </div>

    </div>
  );
}
