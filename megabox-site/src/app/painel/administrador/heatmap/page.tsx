"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LegacyAdminHeatmapPage() {
  const router = useRouter();

  useEffect(() => {
    const search = typeof window !== "undefined" ? window.location.search : "";
    router.replace(`/painel/vendedor/heatmap${search}`);
  }, [router]);

  return null;
}

