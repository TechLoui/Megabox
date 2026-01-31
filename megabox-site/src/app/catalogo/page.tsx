import Image from "next/image";
import Link from "next/link";
import { IntroOverlay } from "@/components/intro-overlay";
import { siteContent } from "@/lib/site-content";

type CatalogItem = {
  name: string;
  type: "Produto" | "Serviço";
  category: string;
  image: string;
  description: string;
};

const productImages: Record<string, string> = {
  "Palete de madeira (Novos, usados e seminovos)":
    "/imagens_megabox/palete_madeira.png",
  "Chapatex (Novas, usadas e seminovas)": "/imagens_megabox/chapatex.png",
  "Palete de plástico": "/imagens_megabox/palete_plastico.webp",
  "Palete de Metal": "/imagens_megabox/palete_metal.webp",
  "Porta Palete": "/imagens_megabox/palete_metal.webp",
  "Rack Metálico": "/imagens_megabox/palete_metal.webp",
  "Rack Aramado": "/imagens_megabox/palete_metal.webp",
  "Gaiola Aramada": "/imagens_megabox/palete_metal.webp",
};

const getServiceImage = (title: string) => {
  const lower = title.toLowerCase();
  if (lower.includes("chapatex")) return "/imagens_megabox/chapatex.png";
  if (lower.includes("paleteira") || lower.includes("empilhadeira")) {
    return "/imagens_megabox/empilhadeira.png";
  }
  if (lower.includes("rack")) return "/imagens_megabox/palete_metal.webp";
  if (lower.includes("porta palete")) return "/imagens_megabox/palete_metal.webp";
  if (lower.includes("tratamento")) return "/imagens_megabox/palete_madeira.png";
  if (lower.includes("palete")) return "/imagens_megabox/palete_madeira.png";
  if (lower.includes("brasil")) return "/imagens_megabox/galpao_logistica.webp";
  return "/imagens_megabox/galpao_logistica.webp";
};

const getCategoryCount = (products: string) =>
  products
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean).length;

const truncate = (text: string, max = 120) => {
  if (text.length <= max) return text;
  return `${text.slice(0, max).trim()}...`;
};

const productItems: CatalogItem[] = siteContent.products.categories.flatMap(
  (category) =>
    category.products
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((name) => ({
        name,
        type: "Produto",
        category: category.name,
        image:
          productImages[name] ??
          "/imagens_megabox/galpao_logistica.webp",
        description:
          "Detalhes e especificações serão exibidos conforme cadastro no painel.",
      }))
);

const serviceItems: CatalogItem[] = siteContent.services.items.map((service) => ({
  name: service.title,
  type: "Serviço",
  category: "Serviços",
  image: getServiceImage(service.title),
  description: truncate(service.description, 140),
}));

const catalogItems = [...productItems, ...serviceItems];

export default function CatalogoPage() {
  return (
    <div className="mesh-bg min-h-screen">
      <IntroOverlay />
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/imagens_megabox/logo.png"
            alt="Grupo Megabox"
            width={48}
            height={48}
            className="h-12 w-12"
          />
          <div className="text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
              Catálogo Megabox
            </p>
            <p className="text-[11px] text-[#5f5668]">Produtos e serviços</p>
          </div>
        </Link>
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#5f5668]">
          <Link
            href="/"
            className="rounded-full border border-[#730790]/20 bg-white/80 px-4 py-2 text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
          >
            Voltar ao site
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-6 pb-20">
        <section className="mb-10 grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div className="space-y-4 text-center lg:text-left">
            <span className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
              Catálogo completo
            </span>
            <h1 className="font-display text-3xl text-[#1d1824] md:text-4xl">
              {siteContent.products.title}
            </h1>
            <p className="text-sm text-[#5a5263] md:text-base">
              {siteContent.products.supportingText}
            </p>
            <div className="flex flex-wrap justify-center gap-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668] lg:justify-start">
              <div className="rounded-full border border-[#730790]/15 bg-white/80 px-4 py-2">
                {productItems.length} produtos
              </div>
              <div className="rounded-full border border-[#730790]/15 bg-white/80 px-4 py-2">
                {serviceItems.length} serviços
              </div>
              <div className="rounded-full border border-[#730790]/15 bg-white/80 px-4 py-2">
                Atendimento nacional
              </div>
            </div>
          </div>
          <div className="relative overflow-hidden rounded-[28px] border border-white/60 bg-white/80 p-4 shadow-xl shadow-[#2f173f]/10">
            <Image
              src="/imagens_megabox/hero-1.jpg"
              alt="Catálogo de soluções logísticas Megabox"
              width={520}
              height={420}
              className="h-full w-full rounded-[20px] object-cover"
            />
          </div>
        </section>

        <section className="grid gap-8 lg:grid-cols-[260px_1fr]">
          <aside className="space-y-6">
            <div className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10">
              <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                Buscar
              </p>
              <input
                type="search"
                placeholder="Digite para filtrar"
                className="mt-3 w-full rounded-2xl border border-[#730790]/20 bg-white/80 px-4 py-3 text-sm text-[#2d2436] shadow-inner shadow-[#2f173f]/5 focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
              />
            </div>

            <div className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10">
              <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                Tipo
              </p>
              <div className="mt-4 flex flex-col gap-2 text-xs font-semibold uppercase tracking-wide text-[#5f5668]">
                {[
                  `Produtos (${productItems.length})`,
                  `Serviços (${serviceItems.length})`,
                ].map((label) => (
                  <label
                    key={label}
                    className="flex items-center justify-between rounded-2xl border border-[#730790]/10 bg-white/80 px-3 py-2"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-[#730790]/40 text-[#730790]"
                      defaultChecked
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10">
              <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                Categorias
              </p>
              <div className="mt-4 flex flex-col gap-2 text-xs font-semibold uppercase tracking-wide text-[#5f5668]">
                {siteContent.products.categories.map((category) => (
                  <label
                    key={category.name}
                    className="flex items-center justify-between rounded-2xl border border-[#730790]/10 bg-white/80 px-3 py-2"
                  >
                    <span>{category.name}</span>
                    <span className="rounded-full bg-[#730790]/10 px-2 py-1 text-[10px] text-[#730790]">
                      {getCategoryCount(category.products)}
                    </span>
                  </label>
                ))}
              </div>
            </div>

          </aside>

          <div className="space-y-6">
            <div className="flex flex-col gap-2 rounded-3xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Resultados
                </p>
                <p className="text-sm text-[#5f5668]">
                  Exibindo {catalogItems.length} itens do catálogo.
                </p>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                <button className="rounded-full border border-[#730790]/20 bg-white px-4 py-2 text-[#730790]">
                  Mais recentes
                </button>
                <button className="rounded-full border border-[#730790]/20 bg-white px-4 py-2 text-[#730790]">
                  A-Z
                </button>
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {catalogItems.map((item) => (
                <div
                  key={`${item.type}-${item.name}`}
                  className="flex h-full flex-col overflow-hidden rounded-3xl border border-white/70 bg-white/90 shadow-lg shadow-[#2f173f]/10"
                >
                  <div className="relative h-40 w-full">
                    <Image
                      src={item.image}
                      alt={item.name}
                      fill
                      sizes="(max-width: 1024px) 100vw, 320px"
                      className="object-cover"
                    />
                    <div className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#3a2f45] shadow">
                      {item.type}
                    </div>
                  </div>
                  <div className="flex h-full flex-col gap-3 px-4 py-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#730790]">
                        {item.category}
                      </p>
                      <h3 className="mt-2 text-sm font-semibold text-[#2b2334]">
                        {item.name}
                      </h3>
                    </div>
                    <p className="text-xs text-[#5f5668]">{item.description}</p>
                    <div className="mt-auto flex flex-col gap-2">
                      <button
                        type="button"
                        className="rounded-full border border-[#730790]/30 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#730790] transition hover:border-[#730790] hover:bg-[#730790]/5"
                      >
                        Ver detalhes
                      </button>
                      <Link
                        href="/#cotacao"
                        className="rounded-full bg-[#730790] px-4 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.25em] text-white shadow-lg shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
                      >
                        Solicitar cotação
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
