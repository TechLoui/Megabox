import Image from "next/image";
import Link from "next/link";

type Partner = {
  name: string;
  city: string;
  status: "Ativo" | "Pendente";
  lastActivity: string;
};

type Shipment = {
  code: string;
  partner: string;
  eta: string;
  status: "Em trânsito" | "Aguardando confirmação" | "Problema reportado";
};

const partners: Partner[] = [
  {
    name: "Grupo Horizonte",
    city: "Goiânia, GO",
    status: "Ativo",
    lastActivity: "Atualizado há 2 horas",
  },
  {
    name: "Logística Delta",
    city: "Campinas, SP",
    status: "Ativo",
    lastActivity: "Atualizado ontem",
  },
  {
    name: "Operações Atlântico",
    city: "Recife, PE",
    status: "Pendente",
    lastActivity: "Convite enviado",
  },
];

const shipments: Shipment[] = [
  {
    code: "ENV-4021",
    partner: "Grupo Horizonte",
    eta: "02/02/2026",
    status: "Em trânsito",
  },
  {
    code: "ENV-3998",
    partner: "Logística Delta",
    eta: "01/02/2026",
    status: "Aguardando confirmação",
  },
  {
    code: "ENV-3977",
    partner: "Operações Atlântico",
    eta: "31/01/2026",
    status: "Problema reportado",
  },
];

const statusPill: Record<Shipment["status"], string> = {
  "Em trânsito": "bg-[#730790]/10 text-[#730790]",
  "Aguardando confirmação": "bg-[#f6b93b]/15 text-[#a46b00]",
  "Problema reportado": "bg-[#d63031]/15 text-[#b02728]",
};

export default function AdminPanelPage() {
  return (
    <div className="mesh-bg min-h-screen">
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
              Painel Administrativo
            </p>
            <p className="text-[11px] text-[#5f5668]">Gestão centralizada</p>
          </div>
        </Link>
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#5f5668]">
          <span className="rounded-full border border-[#730790]/20 bg-white/80 px-4 py-2 text-[#730790]">
            Admin Megabox
          </span>
          <Link
            href="/"
            className="rounded-full border border-[#730790]/20 bg-white/80 px-4 py-2 text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
          >
            Voltar ao site
          </Link>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl gap-8 px-6 pb-16 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-4">
          <div className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
              Navegação
            </p>
            <nav className="mt-4 flex flex-col gap-2 text-xs font-semibold uppercase tracking-wide text-[#5f5668]">
              {[
                "Visão geral",
                "Parceiros",
                "Documentos",
                "Envios",
                "Relatórios",
                "Configurações",
              ].map((item, index) => (
                <button
                  key={item}
                  type="button"
                  className={`rounded-2xl px-4 py-3 text-left transition ${
                    index === 0
                      ? "bg-[#730790] text-white shadow-lg shadow-[#730790]/30"
                      : "border border-[#730790]/15 bg-white/80 hover:border-[#730790]/50"
                  }`}
                >
                  {item}
                </button>
              ))}
            </nav>
          </div>
          <div className="rounded-3xl border border-white/70 bg-white/90 p-5 text-xs text-[#5f5668] shadow-lg shadow-[#2f173f]/10">
            Controle total sobre parceiros, documentos e registros de envio em um
            só lugar.
          </div>
        </aside>

        <section className="space-y-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                Visão geral
              </p>
              <h1 className="font-display text-3xl text-[#1d1824]">
                Painel Administrativo
              </h1>
              <p className="text-sm text-[#5a5263]">
                Centralize usuários parceiros, contratos e registros de entrega.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button className="rounded-full bg-[#730790] px-5 py-3 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-lg shadow-[#730790]/30 transition hover:-translate-y-0.5 hover:bg-[#5c0576]">
                Novo parceiro
              </button>
              <button className="rounded-full border border-[#730790]/25 bg-white/80 px-5 py-3 text-xs font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]">
                Registrar envio
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Parceiros ativos", value: "128" },
              { label: "Envios em trânsito", value: "24" },
              { label: "Pendências", value: "7" },
              { label: "Documentos anexados", value: "356" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  {item.label}
                </p>
                <p className="mt-3 text-2xl font-semibold text-[#1d1824]">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                  Parceiros recentes
                </h2>
                <button className="text-xs font-semibold uppercase tracking-[0.2em] text-[#730790]">
                  Ver todos
                </button>
              </div>
              <div className="mt-4 space-y-3">
                {partners.map((partner) => (
                  <div
                    key={partner.name}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#730790]/10 bg-white/80 px-4 py-3 text-sm text-[#4f475b]"
                  >
                    <div>
                      <p className="font-semibold text-[#2b2334]">
                        {partner.name}
                      </p>
                      <p className="text-xs text-[#6b6275]">{partner.city}</p>
                    </div>
                    <div className="text-right text-xs">
                      <span
                        className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] ${
                          partner.status === "Ativo"
                            ? "bg-[#730790]/10 text-[#730790]"
                            : "bg-[#f6b93b]/15 text-[#a46b00]"
                        }`}
                      >
                        {partner.status}
                      </span>
                      <p className="mt-1 text-[#6b6275]">
                        {partner.lastActivity}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
              <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                Ações rápidas
              </h2>
              <div className="mt-4 grid gap-4 text-sm text-[#4f475b]">
                {[
                  {
                    title: "Gerar link de cadastro",
                    text: "Compartilhe convites com novos parceiros.",
                  },
                  {
                    title: "Anexar documentos",
                    text: "Envie contratos, PDFs ou relatórios.",
                  },
                  {
                    title: "Registrar envio",
                    text: "Adicione foto, descrição e data estimada.",
                  },
                ].map((action) => (
                  <div
                    key={action.title}
                    className="rounded-2xl border border-[#730790]/10 bg-white/80 p-4"
                  >
                    <p className="font-semibold text-[#2b2334]">{action.title}</p>
                    <p className="mt-2 text-xs text-[#5f5668]">{action.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                Envios em aberto
              </h2>
              <button className="text-xs font-semibold uppercase tracking-[0.2em] text-[#730790]">
                Ver envios
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm text-[#4f475b]">
              {shipments.map((shipment) => (
                <div
                  key={shipment.code}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#730790]/10 bg-white/80 px-4 py-3"
                >
                  <div>
                    <p className="font-semibold text-[#2b2334]">
                      {shipment.code}
                    </p>
                    <p className="text-xs text-[#6b6275]">
                      {shipment.partner}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <span
                      className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] ${
                        statusPill[shipment.status]
                      }`}
                    >
                      {shipment.status}
                    </span>
                    <p className="mt-1 text-[#6b6275]">
                      Entrega: {shipment.eta}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
