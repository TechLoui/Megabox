"use client";

import { AuthProvider } from "@/components/auth/auth-provider";
import { AnalyticsProvider } from "@/components/analytics/analytics-provider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AnalyticsProvider>{children}</AnalyticsProvider>
    </AuthProvider>
  );
}
