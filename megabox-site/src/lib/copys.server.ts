import "server-only";

import { readContentFile } from "@/lib/content-files";

const COPYS_FILENAME = "COPYS.MD";

const normalizeNewlines = (value: string) => value.replace(/\r\n?/g, "\n");

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

type TopLevelHeading = {
  heading: string;
  slug: string;
  bodyStart: number;
  start: number;
};

function getTopLevelHeadings(markdown: string): TopLevelHeading[] {
  const normalized = normalizeNewlines(markdown);
  const matches: TopLevelHeading[] = [];
  const regex = /^#\s+(.+?)\s*$/gm;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(normalized))) {
    const heading = match[1]?.trim() ?? "";
    let bodyStart = match.index + match[0].length;
    if (normalized[bodyStart] === "\n") bodyStart += 1;
    matches.push({
      heading,
      slug: slugify(heading),
      bodyStart,
      start: match.index,
    });
  }

  return matches;
}

export function extractCopysTopLevelSection(
  copysMarkdown: string,
  headingOrSlug: string,
) {
  const normalized = normalizeNewlines(copysMarkdown);
  const targetSlug = slugify(headingOrSlug);
  const headings = getTopLevelHeadings(normalized);
  const foundIndex = headings.findIndex(
    (h) => h.heading.toLowerCase() === headingOrSlug.toLowerCase() || h.slug === targetSlug,
  );

  if (foundIndex === -1) return null;
  const found = headings[foundIndex];
  const end = headings[foundIndex + 1]?.start ?? normalized.length;
  return normalized.slice(found.bodyStart, end).trim();
}

export async function readCopysTopLevelSection(headingOrSlug: string) {
  const copys = await readContentFile(COPYS_FILENAME);
  const section = extractCopysTopLevelSection(copys, headingOrSlug);
  if (!section) {
    throw new Error(
      `Seção "# ${headingOrSlug}" não encontrada em content/${COPYS_FILENAME}.`,
    );
  }
  return section;
}

export function parseCopysBoldKeyValue(markdown: string, key: string) {
  const normalized = normalizeNewlines(markdown);
  const regex = new RegExp(
    `^\\s*\\*\\*${escapeRegExp(key)}:\\*\\*\\s*(.+?)\\s*$`,
    "im",
  );
  const match = normalized.match(regex);
  return match?.[1]?.trim() ?? null;
}

