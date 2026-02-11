"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LegacyAdminLoginPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/login/vendedor");
  }, [router]);

  return null;
}

