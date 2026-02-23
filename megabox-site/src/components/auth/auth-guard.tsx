"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";

type Role = "admin" | "seller" | "client";

type GuardProps = {
  role: Role;
  fallback: string;
  children: React.ReactNode;
};

export function AuthGuard({ role, fallback, children }: GuardProps) {
  const { user, role: userRole, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(fallback);
      return;
    }
    if (userRole === "unknown") {
      return;
    }
    if (userRole !== role) {
      if (userRole === "admin") {
        router.replace("/painel/administrador");
        return;
      }
      if (userRole === "seller" && role === "client") {
        router.replace("/painel/vendedor");
        return;
      }
      if (userRole === "seller" && role === "admin") {
        router.replace("/painel/vendedor");
        return;
      }
      if (userRole === "client" && (role === "seller" || role === "admin")) {
        router.replace("/painel/cliente");
        return;
      }
      router.replace(fallback);
    }
  }, [loading, user, userRole, role, fallback, router]);

  if (loading || !user || userRole === "unknown" || userRole !== role) {
    return null;
  }

  return <>{children}</>;
}
