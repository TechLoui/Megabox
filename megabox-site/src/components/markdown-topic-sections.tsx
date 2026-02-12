import Image from "next/image";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { CatalogRotatingImage } from "@/components/catalog-rotating-image";
import { RotatingImage, type RotatingImageItem } from "@/components/rotating-image";

type SectionMedia = {
  src?: string;
  alt?: string;
  label?: string;
  fit?: "cover" | "contain";
  catalogRotate?: {
    type?: "produto" | "servico";
    search?: string;
    intervalMs?: number;
    transitionMs?: number;
    maxItems?: number;
  };
  rotate?: {
    items: Array<{
      src: string;
      alt?: string;
      label?: string;
    }>;
    intervalMs?: number;
    transitionMs?: number;
  };
};

type MarkdownSection = {
  heading: string;
  body: string;
};

const normalizeNewlines = (value: string) => value.replace(/\r\n?/g, "\n");

function splitByH2(markdown: string): MarkdownSection[] {
  const lines = normalizeNewlines(markdown).split("\n");
  const sections: MarkdownSection[] = [];

  let current: MarkdownSection | null = null;

  for (const line of lines) {
    const match = line.match(/^##\s+(.+)\s*$/);
    if (match) {
      if (current) {
        current.body = current.body.trim();
        if (current.heading || current.body) sections.push(current);
      }
      current = { heading: match[1]?.trim() ?? "", body: "" };
      continue;
    }

    if (!current) continue;
    current.body += `${line}\n`;
  }

  if (current) {
    current.body = current.body.trim();
    if (current.heading || current.body) sections.push(current);
  }

  return sections;
}

function parseHeading(heading: string) {
  const match = heading.match(/^\s*(\d+)\.\s*(.+)\s*$/);
  if (!match) return { step: undefined as string | undefined, title: heading.trim() };
  const step = match[1]?.padStart(2, "0");
  const title = match[2]?.trim() ?? heading.trim();
  return { step, title };
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function MarkdownTopicSections({
  markdown,
  media = [],
  skip = 0,
  interleaved = true,
}: {
  markdown: string;
  media?: SectionMedia[];
  skip?: number;
  interleaved?: boolean;
}) {
  const sections = splitByH2(markdown).slice(skip);
  const shownMedia = media.slice(0, sections.length);

  return (
    <div className="space-y-7 sm:space-y-8">
      {sections.map((section, index) => {
        const { step, title } = parseHeading(section.heading);
        const id = slugify(title) || `sec-${index + 1}`;
        const mediaItem = shownMedia[index];
        const mediaLabel = mediaItem?.label?.trim();
        const reversed = interleaved && index % 2 === 1;

        const gridClass = reversed
          ? "lg:grid-cols-[440px_minmax(0,1fr)]"
          : "lg:grid-cols-[minmax(0,1fr)_440px]";
        const textOrderClass = reversed ? "lg:order-2" : "lg:order-1";
        const mediaOrderClass = reversed ? "lg:order-1" : "lg:order-2";

        return (
          <section key={`${id}-${index}`} id={id} className="scroll-mt-28">
            <div className={`grid gap-5 sm:gap-6 lg:items-start ${gridClass}`}>
              <div
                className={`rounded-[28px] border border-white/60 bg-white/90 p-5 shadow-xl shadow-[#2f173f]/10 sm:p-6 md:p-10 ${textOrderClass}`}
              >
                <div className="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                  {step ? (
                    <span className="rounded-full bg-[#730790]/10 px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#730790] sm:text-[10px] sm:tracking-[0.25em]">
                      {step}
                    </span>
                  ) : null}
                  <h2 className="break-words font-display text-xl leading-tight text-[#1d1824] sm:text-2xl md:text-3xl">
                    {title}
                  </h2>
                </div>

                <div className="mt-5 sm:mt-6">
                  <MarkdownRenderer markdown={section.body} />
                </div>
              </div>

              <div
                className={`relative overflow-hidden rounded-[28px] border border-white/60 bg-white/70 shadow-xl shadow-[#2f173f]/10 ${mediaOrderClass}`}
              >
                {mediaItem?.rotate?.items?.length ? (
                 <>
                    <div className="relative aspect-[3/2] w-full">
                      <RotatingImage
                        items={mediaItem.rotate.items.map(
                          (item): RotatingImageItem => ({
                            src: item.src,
                            alt: item.alt ?? mediaItem.alt ?? "Imagem ilustrativa",
                            label: item.label,
                          }),
                        )}
                        intervalMs={mediaItem.rotate.intervalMs}
                        transitionMs={mediaItem.rotate.transitionMs}
                        sizes="(max-width: 1024px) 100vw, 440px"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-black/15" />
                    </div>
                    {mediaLabel ? (
                      <div className="absolute bottom-4 left-4 max-w-[calc(100%-2rem)] rounded-full bg-black/45 px-4 py-2 text-center text-[9px] font-semibold uppercase leading-tight tracking-[0.2em] text-white backdrop-blur sm:text-[10px] sm:tracking-[0.25em]">
                        {mediaLabel}
                      </div>
                    ) : null}
                  </>
                ) : mediaItem?.catalogRotate ? (
                  <>
                    <div className="relative aspect-[3/2] w-full">
                      <CatalogRotatingImage
                        type={mediaItem.catalogRotate.type}
                        search={mediaItem.catalogRotate.search}
                        intervalMs={mediaItem.catalogRotate.intervalMs}
                        transitionMs={mediaItem.catalogRotate.transitionMs}
                        maxItems={mediaItem.catalogRotate.maxItems}
                        sizes="(max-width: 1024px) 100vw, 440px"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-black/15" />
                    </div>
                    {mediaLabel ? (
                      <div className="absolute bottom-4 left-4 max-w-[calc(100%-2rem)] rounded-full bg-black/45 px-4 py-2 text-center text-[9px] font-semibold uppercase leading-tight tracking-[0.2em] text-white backdrop-blur sm:text-[10px] sm:tracking-[0.25em]">
                        {mediaLabel}
                      </div>
                    ) : null}
                  </>
                ) : mediaItem?.src ? (
                  <>
                    <div className="relative aspect-[3/2] w-full">
                      <Image
                        src={mediaItem.src}
                        alt={mediaItem.alt ?? "Imagem ilustrativa"}
                        fill
                        sizes="(max-width: 1024px) 100vw, 440px"
                        className={mediaItem.fit === "contain" ? "object-contain" : "object-cover"}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-black/15" />
                    </div>
                    {mediaLabel ? (
                      <div className="absolute bottom-4 left-4 max-w-[calc(100%-2rem)] rounded-full bg-black/45 px-4 py-2 text-center text-[9px] font-semibold uppercase leading-tight tracking-[0.2em] text-white backdrop-blur sm:text-[10px] sm:tracking-[0.25em]">
                        {mediaLabel}
                      </div>
                    ) : null}
                  </>
                ) : (
                  <div className="flex aspect-[3/2] items-center justify-center p-6 text-center text-sm text-[#5f5668]">
                    Campo para foto (substituir por imagem real)
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
