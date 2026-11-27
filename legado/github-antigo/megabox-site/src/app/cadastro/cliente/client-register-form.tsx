"use client";

import Image from "next/image";
import Link from "next/link";
import { IntroOverlay } from "@/components/intro-overlay";
import { firebaseAuth } from "@/lib/firebase-client";
import { createUserWithEmailAndPassword, deleteUser, signOut } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function ClientRegisterForm() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [form, setForm] = useState({
    responsavel: "",
    email: "",
    telefone: "",
    razaoSocial: "",
    cnpj: "",
    endereco: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8080";

  useEffect(() => {
    document.documentElement.dataset.theme = "light";
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      setToken(params.get("token"));
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    fetch(`${apiBase}/api/invites/open`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    }).catch(() => {});
  }, [token, apiBase]);

  const maskCnpj = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 14);
    if (!digits) return "";
    const part1 = digits.slice(0, 2);
    const part2 = digits.slice(2, 5);
    const part3 = digits.slice(5, 8);
    const part4 = digits.slice(8, 12);
    const part5 = digits.slice(12, 14);
    let result = part1;
    if (part2) result += `.${part2}`;
    if (part3) result += `.${part3}`;
    if (part4) result += `/${part4}`;
    if (part5) result += `-${part5}`;
    return result;
  };

  const maskPhone = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 11);
    if (!digits) return "";
    const ddd = digits.slice(0, 2);
    const rest = digits.slice(2);
    let result = `(${ddd}`;
    if (digits.length >= 2) result += ")";
    if (rest) result += " ";
    if (rest.length <= 4) return result + rest;
    if (rest.length <= 8) return result + `${rest.slice(0, 4)}-${rest.slice(4)}`;
    return result + `${rest.slice(0, 5)}-${rest.slice(5)}`;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!token) {
      setError("Convite inválido. Solicite um novo link ao vendedor.");
      return;
    }
    if (form.password.length < 6) {
      setError("A senha precisa ter ao menos 6 caracteres.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("As senhas não conferem.");
      return;
    }

    setLoading(true);
    try {
      const credential = await createUserWithEmailAndPassword(
        firebaseAuth,
        form.email,
        form.password
      );
      const idToken = await credential.user.getIdToken();

      const response = await fetch(`${apiBase}/api/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          token,
          responsavel: form.responsavel,
          razaoSocial: form.razaoSocial,
          cnpj: form.cnpj,
          endereco: form.endereco,
          telefone: form.telefone,
        }),
      });

      if (!response.ok) {
        let message = "Não foi possível concluir o cadastro.";
        try {
          const data = await response.json();
          if (data?.message) {
            message = data.message;
          }
        } catch {
          // ignore
        }
        await deleteUser(credential.user);
        throw new Error(message);
      }

      await credential.user.getIdToken(true);
      await signOut(firebaseAuth);
      router.replace("/login/cliente");
    } catch (err) {
      if (err instanceof FirebaseError) {
        if (err.code === "auth/email-already-in-use") {
          setError("Este e-mail já possui cadastro.");
          return;
        }
        if (err.code === "auth/invalid-email") {
          setError("Informe um e-mail válido.");
          return;
        }
        if (err.code === "auth/weak-password") {
          setError("A senha precisa ser mais forte.");
          return;
        }
      }
      if (err instanceof Error) {
        setError(err.message);
        return;
      }
      setError("Não foi possível concluir o cadastro.");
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
            priority
          />
          <div className="text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
              Portal Megabox
            </p>
            <p className="text-[11px] text-[#5f5668]">Cadastro do cliente</p>
          </div>
        </Link>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-6 pb-16 pt-4">
        <section className="w-full max-w-4xl overflow-hidden rounded-[32px] border border-white/70 bg-white/90 p-6 shadow-2xl shadow-[#2f173f]/15 sm:p-8 md:p-10">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
            <div className="flex flex-col items-center gap-6 text-center lg:items-start lg:text-left">
              <div className="rounded-full border border-white/70 bg-white/90 p-3 shadow-lg shadow-[#2f173f]/15">
                <Image
                  src="/imagens_megabox/logo.svg"
                  alt="Grupo Megabox"
                  width={72}
                  height={72}
                  className="h-16 w-16"
                  priority
                />
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Cadastro do cliente
                </p>
                <h1 className="font-display text-2xl text-[#1d1824]">
                  Concluir acesso ao portal
                </h1>
                <p className="text-sm text-[#5f5668]">
                  Preencha os dados abaixo para ativar seu login.
                </p>
              </div>

              <div className="w-full rounded-3xl border border-[#730790]/10 bg-white/80 p-6 text-sm text-[#4f475b]">
                <p className="font-semibold text-[#2b2334]">Importante</p>
                <p className="mt-2 text-xs text-[#5f5668]">
                  Este link é temporário e funciona uma única vez.
                </p>
                {!token ? (
                  <p className="mt-3 text-xs font-semibold text-red-600">
                    Convite inválido. Solicite um novo link ao vendedor.
                  </p>
                ) : null}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                  Responsável
                  <input
                    type="text"
                    placeholder="Nome do responsável"
                    value={form.responsavel}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        responsavel: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/85 px-4 py-3 text-sm text-[#2d2436] shadow-inner shadow-[#2f173f]/5 focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
                    required
                  />
                </label>
                <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                  E-mail
                  <input
                    type="email"
                    placeholder="email@empresa.com"
                    value={form.email}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, email: event.target.value }))
                    }
                    className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/85 px-4 py-3 text-sm text-[#2d2436] shadow-inner shadow-[#2f173f]/5 focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
                    required
                  />
                </label>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                  Razão social
                  <input
                    type="text"
                    placeholder="Razão social"
                    value={form.razaoSocial}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        razaoSocial: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/85 px-4 py-3 text-sm text-[#2d2436] shadow-inner shadow-[#2f173f]/5 focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
                    required
                  />
                </label>
                <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                  CNPJ
                  <input
                    type="text"
                    placeholder="00.000.000/0000-00"
                    value={form.cnpj}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        cnpj: maskCnpj(event.target.value),
                      }))
                    }
                    inputMode="numeric"
                    className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/85 px-4 py-3 text-sm text-[#2d2436] shadow-inner shadow-[#2f173f]/5 focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
                    required
                  />
                </label>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                  Telefone
                  <input
                    type="tel"
                    placeholder="(00) 00000-0000"
                    value={form.telefone}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        telefone: maskPhone(event.target.value),
                      }))
                    }
                    inputMode="numeric"
                    className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/85 px-4 py-3 text-sm text-[#2d2436] shadow-inner shadow-[#2f173f]/5 focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
                    required
                  />
                </label>
                <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                  Endereço
                  <input
                    type="text"
                    placeholder="Endereço completo"
                    value={form.endereco}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        endereco: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/85 px-4 py-3 text-sm text-[#2d2436] shadow-inner shadow-[#2f173f]/5 focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
                    required
                  />
                </label>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                  Senha
                  <input
                    type="password"
                    placeholder="Crie sua senha"
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        password: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/85 px-4 py-3 text-sm text-[#2d2436] shadow-inner shadow-[#2f173f]/5 focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
                    required
                  />
                </label>
                <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                  Confirmar senha
                  <input
                    type="password"
                    placeholder="Repita a senha"
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        confirmPassword: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/85 px-4 py-3 text-sm text-[#2d2436] shadow-inner shadow-[#2f173f]/5 focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
                    required
                  />
                </label>
              </div>

              {error ? <p className="text-xs font-semibold text-red-600">{error}</p> : null}

              <button
                type="submit"
                disabled={loading || !token}
                className="w-full rounded-full bg-[#730790] px-6 py-3 text-xs font-semibold uppercase tracking-[0.3em] text-white shadow-lg shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? "Enviando..." : "Concluir cadastro"}
              </button>

              <Link
                href="/login/cliente"
                className="inline-flex w-full items-center justify-center rounded-full border border-[#730790]/30 bg-white/90 px-6 py-3 text-xs font-semibold uppercase tracking-[0.3em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
              >
                Já tenho acesso
              </Link>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}
