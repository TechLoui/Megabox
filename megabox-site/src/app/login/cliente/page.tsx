"use client";

import Image from "next/image";
import Link from "next/link";
import { IntroOverlay } from "@/components/intro-overlay";
import { useAuth } from "@/components/auth/auth-provider";
import { firebaseAuth } from "@/lib/firebase-client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function ClientLoginPage() {
  const { signIn, getToken } = useAuth();
  const router = useRouter();
  const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8080";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = "light";
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await signIn(email, password);
      const token = await getToken(true);
      if (!token) {
        throw new Error("Sem token");
      }

      const branchesRes = await fetch(`${apiBase}/api/clients/me/branches`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (branchesRes.ok) {
        const data = await branchesRes.json();
        const items = Array.isArray(data?.items) ? data.items : [];
        const uid = firebaseAuth.currentUser?.uid;
        if (uid && items.length === 1 && typeof items[0]?.id === "string") {
          try {
            localStorage.setItem(`megabox:selected-branch:${uid}`, items[0].id);
          } catch {
            // ignore
          }
        }
        router.replace(items.length > 1 ? "/painel/cliente?selectBranch=1" : "/painel/cliente");
        return;
      }

      router.replace("/painel/cliente");
    } catch (err) {
      setError("Falha no login. Verifique seus dados.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mesh-bg relative flex min-h-screen flex-col overflow-hidden">
      <IntroOverlay />
      <div className="pointer-events-none absolute inset-0">
        <Image
          src="/imagens_megabox/hero-2.png"
          alt=""
          fill
          sizes="100vw"
          className="object-cover opacity-15"
        />
        <div className="absolute inset-0 bg-[#730790]/15" />
      </div>
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/imagens_megabox/logo.svg"
            alt="Grupo Megabox"
            width={48}
            height={48}
            className="h-12 w-12"
          />
          <div className="text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
              Portal Megabox
            </p>
            <p className="text-[11px] text-[#5f5668]">Clientes</p>
          </div>
        </Link>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-6 pb-16 pt-4">
        <section className="w-full max-w-md overflow-hidden rounded-[32px] border border-white/70 bg-white/90 p-6 shadow-2xl shadow-[#2f173f]/15 sm:p-8">
          <div className="flex flex-col gap-8">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="rounded-full border border-white/70 bg-white/90 p-3 shadow-lg shadow-[#2f173f]/15">
                <Image
                  src="/imagens_megabox/logo.svg"
                  alt="Grupo Megabox"
                  width={72}
                  height={72}
                  className="h-16 w-16"
                />
              </div>
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Acesso do cliente
                </p>
                <h2 className="font-display text-2xl text-[#1d1824]">
                  Entrar no portal
                </h2>
              </div>
            </div>

            <div className="space-y-5">
              <form className="space-y-4" onSubmit={handleSubmit}>
                <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                  E-mail
                  <input
                    type="email"
                    name="email"
                    placeholder="cliente@empresa.com.br"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/85 px-4 py-3 text-sm text-[#2d2436] shadow-inner shadow-[#2f173f]/5 focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
                    required
                  />
                </label>
                <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                  Senha
                  <input
                    type="password"
                    name="password"
                    placeholder="Digite sua senha"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/85 px-4 py-3 text-sm text-[#2d2436] shadow-inner shadow-[#2f173f]/5 focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
                    required
                  />
                </label>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#6b6275]">Acesso exclusivo para clientes.</span>
                  <Link
                    href="/login/recuperar"
                    className="font-semibold text-[#730790] hover:text-[#5c0576]"
                  >
                    Esqueci minha senha
                  </Link>
                </div>
                {error ? (
                  <p className="text-xs font-semibold text-red-600">{error}</p>
                ) : null}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-full bg-[#730790] px-6 py-3 text-xs font-semibold uppercase tracking-[0.3em] text-white shadow-lg shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {loading ? "Entrando..." : "Entrar"}
                </button>
              </form>
              <Link
                href="/login/vendedor"
                className="inline-flex w-full items-center justify-center rounded-full border border-[#730790]/30 bg-white/90 px-6 py-3 text-xs font-semibold uppercase tracking-[0.3em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
              >
                Sou vendedor
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
