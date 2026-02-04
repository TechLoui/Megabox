"use client";

import { AuthGuard } from "@/components/auth/auth-guard";

export default function ClientPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard role="client" fallback="/login/cliente">
      {children}
    </AuthGuard>
  );
}
