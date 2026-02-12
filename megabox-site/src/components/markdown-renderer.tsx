import type { ReactNode } from "react";

type Block =
  | { type: "heading"; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { type: "paragraph"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "table"; headers: string[]; rows: string[][] };

const normalizeNewlines = (value: string) => value.replace(/\r\n?/g, "\n");

const splitTableRow = (line: string) => {
  const trimmed = line.trim();
  const withoutEdges = trimmed.replace(/^\|/, "").replace(/\|$/, "");
  return withoutEdges.split("|").map((cell) => cell.trim());
};

const isTableSeparator = (line: string) => {
  const cells = splitTableRow(line);
  if (!cells.length) return false;
  return cells.every((cell) => /^:?-{3,}:?$/.test(cell.replace(/\s+/g, "")));
};

function parseMarkdown(markdown: string): Block[] {
  const lines = normalizeNewlines(markdown).split("\n");
  const blocks: Block[] = [];

  let i = 0;
  while (i < lines.length) {
    const raw = lines[i] ?? "";
    const line = raw.trimEnd();

    if (!line.trim()) {
      i += 1;
      continue;
    }

    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6;
      blocks.push({ type: "heading", level, text: headingMatch[2].trim() });
      i += 1;
      continue;
    }

    const nextLine = (lines[i + 1] ?? "").trimEnd();
    if (line.includes("|") && nextLine.includes("|") && isTableSeparator(nextLine)) {
      const headers = splitTableRow(line);
      i += 2; // skip header + separator
      const rows: string[][] = [];

      while (i < lines.length) {
        const rowLine = (lines[i] ?? "").trimEnd();
        if (!rowLine.trim()) break;
        if (!rowLine.includes("|")) break;
        if (/^(#{1,6})\s+/.test(rowLine)) break;
        const cells = splitTableRow(rowLine);
        rows.push(cells);
        i += 1;
      }

      blocks.push({ type: "table", headers, rows });
      continue;
    }

    const unorderedMatch = line.match(/^\s*[-*]\s+(.+)$/);
    if (unorderedMatch) {
      const items: string[] = [];
      while (i < lines.length) {
        const next = (lines[i] ?? "").trimEnd();
        const m = next.match(/^\s*[-*]\s+(.+)$/);
        if (!m) break;
        items.push(m[1].trim());
        i += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    const orderedMatch = line.match(/^\s*\d+\.\s+(.+)$/);
    if (orderedMatch) {
      const items: string[] = [];
      while (i < lines.length) {
        const next = (lines[i] ?? "").trimEnd();
        const m = next.match(/^\s*\d+\.\s+(.+)$/);
        if (!m) break;
        items.push(m[1].trim());
        i += 1;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    const paragraphLines: string[] = [];
    while (i < lines.length) {
      const next = (lines[i] ?? "").trimEnd();
      if (!next.trim()) break;
      if (/^(#{1,6})\s+/.test(next)) break;
      if (/^\s*[-*]\s+/.test(next)) break;
      if (/^\s*\d+\.\s+/.test(next)) break;
      if (next.includes("|") && (lines[i + 1] ?? "").includes("|") && isTableSeparator(lines[i + 1] ?? "")) {
        break;
      }
      paragraphLines.push(next.trim());
      i += 1;
    }

    if (paragraphLines.length) {
      blocks.push({ type: "paragraph", text: paragraphLines.join(" ") });
      continue;
    }

    i += 1;
  }

  return blocks;
}

function isExternalUrl(url: string) {
  return /^https?:\/\//i.test(url);
}

function renderInline(text: string) {
  const nodes: ReactNode[] = [];
  let remaining = text;
  let key = 0;

  while (remaining) {
    const link = remaining.match(/\[([^\]]+)\]\(([^)]+)\)/);
    const bold = remaining.match(/\*\*([^*]+)\*\*/);
    const italic = remaining.match(/\*([^*]+)\*/);

    const candidates = [
      { type: "link" as const, match: link, index: link?.index ?? Number.POSITIVE_INFINITY },
      { type: "bold" as const, match: bold, index: bold?.index ?? Number.POSITIVE_INFINITY },
      { type: "italic" as const, match: italic, index: italic?.index ?? Number.POSITIVE_INFINITY },
    ].sort((a, b) => a.index - b.index);

    const first = candidates[0];
    if (!first.match || first.index === Number.POSITIVE_INFINITY) {
      nodes.push(remaining);
      break;
    }

    if (first.index > 0) {
      nodes.push(remaining.slice(0, first.index));
    }

    const full = first.match[0];
    const start = first.index;
    const end = start + full.length;

    if (first.type === "link") {
      const label = first.match[1] ?? "";
      const url = first.match[2] ?? "";
      const external = isExternalUrl(url);
      nodes.push(
        <a
          key={`md-link-${key++}`}
          href={url}
          target={external ? "_blank" : undefined}
          rel={external ? "noreferrer" : undefined}
          className="font-semibold text-[#730790] underline underline-offset-4 transition hover:text-[#5c0576]"
        >
          {label}
        </a>,
      );
    } else if (first.type === "bold") {
      nodes.push(
        <strong key={`md-strong-${key++}`} className="font-semibold text-[#2b2334]">
          {first.match[1] ?? ""}
        </strong>,
      );
    } else {
      nodes.push(
        <em key={`md-em-${key++}`} className="italic">
          {first.match[1] ?? ""}
        </em>,
      );
    }

    remaining = remaining.slice(end);
  }

  return nodes;
}

function Heading({
  level,
  children,
}: {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  children: string;
}) {
  const base = "break-words font-display tracking-tight text-[#1d1824]";
  if (level === 1) return <h1 className={`${base} text-3xl md:text-4xl`}>{children}</h1>;
  if (level === 2) return <h2 className={`${base} text-2xl md:text-3xl`}>{children}</h2>;
  if (level === 3) return <h3 className={`${base} text-xl md:text-2xl`}>{children}</h3>;
  return <h4 className={`${base} text-lg md:text-xl`}>{children}</h4>;
}

export function MarkdownRenderer({ markdown }: { markdown: string }) {
  const blocks = parseMarkdown(markdown);

  return (
    <div className="space-y-6">
      {blocks.map((block, idx) => {
        if (block.type === "heading") {
          return (
            <Heading key={`md-h-${idx}`} level={block.level}>
              {block.text}
            </Heading>
          );
        }

        if (block.type === "paragraph") {
          return (
            <p
              key={`md-p-${idx}`}
              className="break-words whitespace-pre-wrap text-sm leading-relaxed text-[#5f5668] md:text-base"
            >
              {renderInline(block.text)}
            </p>
          );
        }

        if (block.type === "ul") {
          return (
            <ul
              key={`md-ul-${idx}`}
              className="list-disc space-y-2 pl-6 text-sm leading-relaxed text-[#5f5668] md:text-base"
            >
              {block.items.map((item, itemIdx) => (
                <li key={`md-ul-${idx}-${itemIdx}`}>{renderInline(item)}</li>
              ))}
            </ul>
          );
        }

        if (block.type === "ol") {
          return (
            <ol
              key={`md-ol-${idx}`}
              className="list-decimal space-y-2 pl-6 text-sm leading-relaxed text-[#5f5668] md:text-base"
            >
              {block.items.map((item, itemIdx) => (
                <li key={`md-ol-${idx}-${itemIdx}`}>{renderInline(item)}</li>
              ))}
            </ol>
          );
        }

        const headers = block.headers;
        const rows = block.rows;
        return (
          <div key={`md-table-${idx}`} className="space-y-4">
            <div className="grid gap-4 sm:hidden">
              {rows.map((row, rowIdx) => (
                <div
                  key={`md-table-card-${idx}-${rowIdx}`}
                  className="rounded-2xl border border-[#730790]/10 bg-white/70 p-4 shadow-sm shadow-[#2f173f]/5"
                >
                  <dl className="space-y-3">
                    {headers.map((header, cellIdx) => (
                      <div key={`md-table-card-row-${idx}-${rowIdx}-${cellIdx}`} className="grid gap-1">
                        <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#3a2f45]">
                          {renderInline(header)}
                        </dt>
                        <dd className="text-sm leading-relaxed text-[#5f5668]">
                          {renderInline(row[cellIdx] ?? "")}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#730790]/20">
                    {headers.map((header, headerIdx) => (
                      <th
                        key={`md-th-${idx}-${headerIdx}`}
                        className="px-3 py-2 font-semibold uppercase tracking-[0.2em] text-[10px] text-[#3a2f45]"
                      >
                        {renderInline(header)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, rowIdx) => (
                    <tr key={`md-tr-${idx}-${rowIdx}`} className="border-b border-[#730790]/10">
                      {headers.map((_, cellIdx) => (
                        <td key={`md-td-${idx}-${rowIdx}-${cellIdx}`} className="px-3 py-3 align-top text-[#5f5668]">
                          {renderInline(row[cellIdx] ?? "")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}
