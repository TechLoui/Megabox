"use client";

import { AuthGuard } from "@/components/auth/auth-guard";

export default function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard role="admin" fallback="/login/administrador">
      {children}
    </AuthGuard>
  );
}
