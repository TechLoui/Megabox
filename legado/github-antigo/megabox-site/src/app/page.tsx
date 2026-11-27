import type { Metadata } from "next";

import HomeClient from "@/app/home-client";
import {
  parseCopysBoldKeyValue,
  readCopysTopLevelSection,
} from "@/lib/copys.server";
import { siteContent } from "@/lib/site-content";

export const metadata: Metadata = {
  title: "Megabox | Paletes, Racks e Chapatex",
  description:
    "Paletes industriais, racks e chapatex com atendimento nacional e cotação rápida. Solicite orçamento em minutos.",
};

export default async function HomePage() {
  const homeCopy = await readCopysTopLevelSection("Home");

  const heroTitle = parseCopysBoldKeyValue(homeCopy, "H1") ?? siteContent.hero.title;
  const heroTitleMobile =
    parseCopysBoldKeyValue(homeCopy, "H1 Mobile") ?? heroTitle;
  const heroSubtitle =
    parseCopysBoldKeyValue(homeCopy, "Subheadline") ?? siteContent.hero.subtitle;
  const heroSubtitleMobile =
    parseCopysBoldKeyValue(homeCopy, "Subheadline Mobile") ?? heroSubtitle;
  const heroCtaPrimary =
    parseCopysBoldKeyValue(homeCopy, "CTA Primary") ?? siteContent.hero.ctaPrimary;
  const heroCtaSecondary =
    parseCopysBoldKeyValue(homeCopy, "CTA Secondary") ?? siteContent.hero.ctaSecondary;

  return (
    <HomeClient
      heroTitle={heroTitle}
      heroTitleMobile={heroTitleMobile}
      heroSubtitle={heroSubtitle}
      heroSubtitleMobile={heroSubtitleMobile}
      heroCtaPrimary={heroCtaPrimary}
      heroCtaSecondary={heroCtaSecondary}
    />
  );
}

