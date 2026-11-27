"use client";

import {
  User,
  getIdTokenResult,
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { firebaseAuth } from "@/lib/firebase-client";

export type AuthRole = "admin" | "seller" | "client" | "unknown";

type AuthState = {
  user: User | null;
  role: AuthRole;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  getToken: (force?: boolean) => Promise<string | null>;
};

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AuthRole>("unknown");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onIdTokenChanged(firebaseAuth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setRole("unknown");
        setLoading(false);
        return;
      }
      try {
        const tokenResult = await getIdTokenResult(nextUser, true);
        const rawRole = tokenResult.claims.role as string | undefined;
        if (rawRole === "partner" || rawRole === "client") {
          setRole("client");
        } else if (rawRole === "admin") {
          setRole("admin");
        } else if (rawRole === "seller") {
          setRole("seller");
        } else {
          setRole("unknown");
        }
      } catch {
        setRole("unknown");
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    await signInWithEmailAndPassword(firebaseAuth, email, password);
  };

  const signOutUser = async () => {
    await signOut(firebaseAuth);
  };

  const getToken = async (force = false) => {
    if (!firebaseAuth.currentUser) return null;
    return firebaseAuth.currentUser.getIdToken(force);
  };

  const value = useMemo(
    () => ({ user, role, loading, signIn, signOutUser, getToken }),
    [user, role, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
