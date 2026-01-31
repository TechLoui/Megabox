import Image from "next/image";
import Link from "next/link";

type PartnerShipment = {
  code: string;
  status: "Em trânsito" | "Aguardando confirmação" | "Entregue";
  eta: string;
  description: string;
};

type Document = {
  name: string;
  type: string;
  date: string;
};

const shipments: PartnerShipment[] = [
  {
    code: "ENV-4021",
    status: "Em trânsito",
    eta: "02/02/2026",
    description: "Paletes de madeira PBR + chapatex.",
  },
  {
    code: "ENV-3998",
    status: "Aguardando confirmação",
    eta: "01/02/2026",
    description: "Rack metálico sob medida.",
  },
  {
    code: "ENV-3982",
    status: "Entregue",
    eta: "29/01/2026",
    description: "Paletes plásticos para logística frigorificada.",
  },
];

const documents: Document[] = [
  { name: "Contrato Comercial", type: "PDF", date: "28/01/2026" },
  { name: "Termo de Entrega", type: "PDF", date: "26/01/2026" },
  { name: "Checklist de Recebimento", type: "DOCX", date: "20/01/2026" },
];

const statusColors: Record<PartnerShipment["status"], string> = {
  "Em trânsito": "bg-[#730790]/10 text-[#730790]",
  "Aguardando confirmação": "bg-[#f6b93b]/15 text-[#a46b00]",
  Entregue: "bg-[#2ecc71]/15 text-[#217a46]",
};

export default function PartnerPanelPage() {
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
              Portal do Parceiro
            </p>
            <p className="text-[11px] text-[#5f5668]">Acompanhamento de envios</p>
          </div>
        </Link>
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#5f5668]">
          <span className="rounded-full border border-[#730790]/20 bg-white/80 px-4 py-2 text-[#730790]">
            Parceiro Megabox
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
                "Resumo",
                "Envios",
                "Documentos",
                "Relatar problema",
                "Perfil",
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
            Acompanhe entregas, confirme recebimentos e mantenha seu histórico
            atualizado.
          </div>
        </aside>

        <section className="space-y-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                Resumo
              </p>
              <h1 className="font-display text-3xl text-[#1d1824]">
                Painel do Parceiro
              </h1>
              <p className="text-sm text-[#5a5263]">
                Visualize seus envios e documentos em tempo real.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button className="rounded-full bg-[#730790] px-5 py-3 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-lg shadow-[#730790]/30 transition hover:-translate-y-0.5 hover:bg-[#5c0576]">
                Confirmar entrega
              </button>
              <button className="rounded-full border border-[#730790]/25 bg-white/80 px-5 py-3 text-xs font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]">
                Relatar problema
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Envios em andamento", value: "3" },
              { label: "Aguardando confirmação", value: "1" },
              { label: "Documentos ativos", value: "6" },
              { label: "Última atualização", value: "Hoje" },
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
                  Envios recentes
                </h2>
                <button className="text-xs font-semibold uppercase tracking-[0.2em] text-[#730790]">
                  Ver histórico
                </button>
              </div>
              <div className="mt-4 space-y-3 text-sm text-[#4f475b]">
                {shipments.map((shipment) => (
                  <div
                    key={shipment.code}
                    className="rounded-2xl border border-[#730790]/10 bg-white/80 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#2b2334]">
                          {shipment.code}
                        </p>
                        <p className="text-xs text-[#6b6275]">
                          {shipment.description}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] ${
                          statusColors[shipment.status]
                        }`}
                      >
                        {shipment.status}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6b6275]">
                      <span>Entrega estimada: {shipment.eta}</span>
                      <div className="flex gap-2">
                        <button className="rounded-full border border-[#730790]/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                          Confirmar
                        </button>
                        <button className="rounded-full border border-[#730790]/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                          Reportar
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
              <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                Documentos disponíveis
              </h2>
              <div className="mt-4 space-y-3 text-sm text-[#4f475b]">
                {documents.map((doc) => (
                  <div
                    key={doc.name}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#730790]/10 bg-white/80 px-4 py-3"
                  >
                    <div>
                      <p className="font-semibold text-[#2b2334]">{doc.name}</p>
                      <p className="text-xs text-[#6b6275]">
                        {doc.type} • {doc.date}
                      </p>
                    </div>
                    <button className="rounded-full border border-[#730790]/20 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                      Download
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
