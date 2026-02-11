"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LegacyAdminPanelPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/painel/vendedor");
  }, [router]);

  return null;
}

