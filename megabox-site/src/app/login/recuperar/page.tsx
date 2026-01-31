import Image from "next/image";
import Link from "next/link";
import { IntroOverlay } from "@/components/intro-overlay";

export default function RecoverPasswordPage() {
  return (
    <div className="mesh-bg flex min-h-screen flex-col">
      <IntroOverlay />
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/imagens_megabox/logo.png"
            alt="Grupo Megabox"
            width={48}
            height={48}
            className="h-12 w-12"
          />
          <div className="text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
              Megabox
            </p>
            <p className="text-[11px] text-[#5f5668]">Redefinir senha</p>
          </div>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/login/administrador"
            className="rounded-full border border-[#730790]/30 bg-white/80 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
          >
            Sou administrador
          </Link>
          <Link
            href="/login/parceiro"
            className="rounded-full border border-[#730790]/30 bg-white/80 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
          >
            Sou parceiro
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-6 pb-16">
        <section className="relative w-full max-w-md overflow-hidden rounded-[32px] border border-white/70 bg-white/90 p-8 shadow-2xl shadow-[#2f173f]/15">
          <div className="pointer-events-none absolute inset-0">
            <Image
              src="/imagens_megabox/hero-3.png"
              alt=""
              fill
              sizes="(max-width: 768px) 100vw, 420px"
              className="object-cover opacity-15"
            />
            <div className="absolute inset-0 bg-[#730790]/12" />
          </div>
          <div className="relative flex min-h-[560px] flex-col justify-between gap-8">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="rounded-full border border-white/70 bg-white/90 p-3 shadow-lg shadow-[#2f173f]/15">
                <Image
                  src="/imagens_megabox/logo.png"
                  alt="Grupo Megabox"
                  width={72}
                  height={72}
                  className="h-16 w-16"
                />
              </div>
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Redefinição de acesso
                </p>
                <h2 className="font-display text-2xl text-[#1d1824]">
                  Recuperar senha
                </h2>
                <p className="text-sm text-[#5f5668]">
                  Informe seu e-mail para receber o link de redefinição.
                </p>
              </div>
            </div>

            <form className="space-y-4">
              <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                E-mail
                <input
                  type="email"
                  name="email"
                  placeholder="seuemail@empresa.com.br"
                  autoComplete="email"
                  className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/85 px-4 py-3 text-sm text-[#2d2436] shadow-inner shadow-[#2f173f]/5 focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
                  required
                />
              </label>
              <button
                type="submit"
                className="w-full rounded-full bg-[#730790] px-6 py-3 text-xs font-semibold uppercase tracking-[0.3em] text-white shadow-lg shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
              >
                Enviar link de redefinição
              </button>
            </form>

            <Link
              href="/login/parceiro"
              className="text-center text-xs font-semibold uppercase tracking-[0.3em] text-[#730790] transition hover:text-[#5c0576]"
            >
              Voltar ao login
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
