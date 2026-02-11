"use client";

import { AuthGuard } from "@/components/auth/auth-guard";

export default function SellerPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard role="seller" fallback="/login/vendedor">
      {children}
    </AuthGuard>
  );
}

