"use client";

import { AuthGuard } from "@/components/auth/auth-guard";

export default function AdminPanelLayout({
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
