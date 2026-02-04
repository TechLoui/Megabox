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
      setError("Convite invalido. Solicite um novo link ao administrador.");
      return;
    }
    if (form.password.length < 6) {
      setError("A senha precisa ter ao menos 6 caracteres.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("As senhas nao conferem.");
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
        let message = "Nao foi possivel concluir o cadastro.";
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
          setError("Este e-mail ja possui cadastro.");
          return;
        }
        if (err.code === "auth/invalid-email") {
          setError("Informe um e-mail valido.");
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
      setError("Nao foi possivel concluir o cadastro.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mesh-bg relative flex min-h-screen flex-col overflow-hidden">
      <IntroOverlay />
      <div className="pointer-events-none absolute inset-0">
        <Image
          src="/imagens_megabox/hero_megabox_1920x800.png"
          alt=""
          fill
          className="object-cover opacity-25"
          priority
        />
      </div>
      <main className="relative flex flex-1 items-center justify-center px-4 py-12">
        <section className="w-full max-w-4xl rounded-[48px] border border-white/40 bg-white/75 p-8 shadow-2xl shadow-black/20 backdrop-blur-xl md:p-12">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
            <div className="space-y-6">
              <Link href="/" className="inline-flex items-center gap-3">
                <Image
                  src="/imagens_megabox/logo_megabox.png"
                  alt="Megabox"
                  width={52}
                  height={52}
                  className="h-14 w-14 rounded-2xl object-contain"
                  priority
                />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                    Cadastro do cliente
                  </p>
                  <p className="mt-2 text-sm text-[#5f5668]">
                    Preencha os dados para concluir seu acesso ao portal.
                  </p>
                </div>
              </Link>

              <div className="rounded-3xl border border-[#730790]/10 bg-white/80 p-6 text-sm text-[#4f475b]">
                <p className="font-semibold text-[#2b2334]">Importante</p>
                <p className="mt-2 text-xs text-[#5f5668]">
                  Este link e temporario e funciona uma unica vez.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                  Responsavel
                  <input
                    type="text"
                    placeholder="Nome do responsavel"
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
                  Razao social
                  <input
                    type="text"
                    placeholder="Razao social"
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
                  Endereco
                  <input
                    type="text"
                    placeholder="Endereco completo"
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
                Ja tenho acesso
              </Link>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}
