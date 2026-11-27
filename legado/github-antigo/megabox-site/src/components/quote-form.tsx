"use client";

import { useEffect, useMemo, useState } from "react";
import { trackEvent } from "@/lib/analytics";

type QuoteFormProps = {
  ctaLabel: string;
  productOptions: string[];
  selectedProduct?: string;
};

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

const brazilStates = [
  {
    code: "AC",
    name: "Acre",
    cities: ["Rio Branco", "Cruzeiro do Sul", "Sena Madureira"],
  },
  {
    code: "AL",
    name: "Alagoas",
    cities: ["Maceió", "Arapiraca", "Palmeira dos Índios"],
  },
  {
    code: "AP",
    name: "Amapá",
    cities: ["Macapá", "Santana", "Laranjal do Jari"],
  },
  {
    code: "AM",
    name: "Amazonas",
    cities: ["Manaus", "Parintins", "Itacoatiara"],
  },
  {
    code: "BA",
    name: "Bahia",
    cities: ["Salvador", "Feira de Santana", "Vitória da Conquista"],
  },
  {
    code: "CE",
    name: "Ceará",
    cities: ["Fortaleza", "Caucaia", "Juazeiro do Norte"],
  },
  {
    code: "DF",
    name: "Distrito Federal",
    cities: ["Brasília", "Ceilândia", "Taguatinga"],
  },
  {
    code: "ES",
    name: "Espírito Santo",
    cities: ["Vitória", "Vila Velha", "Serra"],
  },
  {
    code: "GO",
    name: "Goiás",
    cities: ["Goiânia", "Anápolis", "Aparecida de Goiânia"],
  },
  {
    code: "MA",
    name: "Maranhão",
    cities: ["São Luís", "Imperatriz", "Caxias"],
  },
  {
    code: "MT",
    name: "Mato Grosso",
    cities: ["Cuiabá", "Várzea Grande", "Rondonópolis"],
  },
  {
    code: "MS",
    name: "Mato Grosso do Sul",
    cities: ["Campo Grande", "Dourados", "Três Lagoas"],
  },
  {
    code: "MG",
    name: "Minas Gerais",
    cities: ["Belo Horizonte", "Uberlândia", "Contagem"],
  },
  {
    code: "PA",
    name: "Pará",
    cities: ["Belém", "Ananindeua", "Santarém"],
  },
  {
    code: "PB",
    name: "Paraíba",
    cities: ["João Pessoa", "Campina Grande", "Santa Rita"],
  },
  {
    code: "PR",
    name: "Paraná",
    cities: ["Curitiba", "Londrina", "Maringá"],
  },
  {
    code: "PE",
    name: "Pernambuco",
    cities: ["Recife", "Jaboatão dos Guararapes", "Caruaru"],
  },
  {
    code: "PI",
    name: "Piauí",
    cities: ["Teresina", "Parnaíba", "Picos"],
  },
  {
    code: "RJ",
    name: "Rio de Janeiro",
    cities: ["Rio de Janeiro", "Niterói", "Duque de Caxias"],
  },
  {
    code: "RN",
    name: "Rio Grande do Norte",
    cities: ["Natal", "Mossoró", "Parnamirim"],
  },
  {
    code: "RS",
    name: "Rio Grande do Sul",
    cities: ["Porto Alegre", "Caxias do Sul", "Pelotas"],
  },
  {
    code: "RO",
    name: "Rondônia",
    cities: ["Porto Velho", "Ji-Paraná", "Ariquemes"],
  },
  {
    code: "RR",
    name: "Roraima",
    cities: ["Boa Vista", "Rorainópolis", "Caracaraí"],
  },
  {
    code: "SC",
    name: "Santa Catarina",
    cities: ["Florianópolis", "Joinville", "Blumenau"],
  },
  {
    code: "SP",
    name: "São Paulo",
    cities: ["São Paulo", "Campinas", "Santos"],
  },
  {
    code: "SE",
    name: "Sergipe",
    cities: ["Aracaju", "Nossa Senhora do Socorro", "Lagarto"],
  },
  {
    code: "TO",
    name: "Tocantins",
    cities: ["Palmas", "Araguaína", "Gurupi"],
  },
];

export function QuoteForm({
  ctaLabel,
  productOptions,
  selectedProduct,
}: QuoteFormProps) {
  const [stateValue, setStateValue] = useState("");
  const [cityValue, setCityValue] = useState("");
  const [product, setProduct] = useState(productOptions[0] ?? "");

  useEffect(() => {
    if (!selectedProduct) return;
    if (productOptions.includes(selectedProduct)) {
      setProduct(selectedProduct);
    }
  }, [selectedProduct, productOptions]);

  const selectedState = useMemo(() => {
    const normalized = stateValue.trim().toLowerCase();
    if (!normalized) return undefined;
    return brazilStates.find(
      (item) =>
        item.name.toLowerCase() === normalized ||
        item.code.toLowerCase() === normalized
    );
  }, [stateValue]);

  const cities = useMemo(() => selectedState?.cities ?? [], [selectedState]);
  const isStateValid = Boolean(selectedState);

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();

        const formEl = event.currentTarget;
        const formData = new FormData(formEl);

        const nome = String(formData.get("nome") ?? "").trim();
        const empresa = String(formData.get("empresa") ?? "").trim();
        const telefone = String(formData.get("telefone") ?? "").trim();
        const email = String(formData.get("email") ?? "").trim();
        const cnpj = String(formData.get("cnpj") ?? "").trim();
        const estado = String(formData.get("estado") ?? stateValue).trim();
        const cidade = String(formData.get("cidade") ?? cityValue).trim();
        const produto = String(formData.get("produto") ?? product).trim();
        const mensagem = String(formData.get("mensagem") ?? "").trim();
        const anexos = formData
          .getAll("anexos")
          .filter((item) => item instanceof File && item.size > 0) as File[];

        const page = typeof window !== "undefined" ? window.location.pathname : "/";

        trackEvent({
          type: "quote_form_submit",
          page,
          itemName: produto,
          lead: {
            name: nome,
            company: empresa,
            phone: telefone,
            email,
            cnpj,
            state: estado,
            city: cidade,
            message: mensagem,
            attachmentsCount: anexos.length,
          },
        });

        const message = [
          "Olá! Gostaria de uma cotação.",
          "",
          `Produto/Serviço: ${produto}`,
          `Nome: ${nome}`,
          `Empresa: ${empresa}`,
          `Telefone: ${telefone}`,
          `Email: ${email}`,
          `CNPJ: ${cnpj}`,
          `Local: ${cidade} - ${estado}`,
          ...(mensagem ? [`Detalhes: ${mensagem}`] : []),
          ...(anexos.length
            ? [
                `Anexos: ${anexos.length} arquivo(s) (envio na conversa do WhatsApp)`,
              ]
            : []),
        ].join("\n");

        const whatsappNumber = "5562993837165";
        const url = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;

        trackEvent({
          type: "quote_form_whatsapp_click",
          page,
          itemName: produto,
        });

        window.open(url, "_blank", "noopener");
      }}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2 text-sm font-medium text-[#2c2335]">
          Nome
          <input
            type="text"
            name="nome"
            required
            placeholder="Seu nome completo"
            className="h-12 rounded-2xl border border-white/60 bg-white/70 px-4 text-sm text-[#1f1827] shadow-sm focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
          />
        </label>
        <label className="grid gap-2 text-sm font-medium text-[#2c2335]">
          Nome da empresa
          <input
            type="text"
            name="empresa"
            required
            placeholder="Razão social"
            className="h-12 rounded-2xl border border-white/60 bg-white/70 px-4 text-sm text-[#1f1827] shadow-sm focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
          />
        </label>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2 text-sm font-medium text-[#2c2335]">
          Telefone
          <input
            type="tel"
            name="telefone"
            required
            placeholder="(00) 00000-0000"
            className="h-12 rounded-2xl border border-white/60 bg-white/70 px-4 text-sm text-[#1f1827] shadow-sm focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
          />
        </label>
        <label className="grid gap-2 text-sm font-medium text-[#2c2335]">
          Email
          <input
            type="email"
            name="email"
            required
            placeholder="voce@empresa.com"
            className="h-12 rounded-2xl border border-white/60 bg-white/70 px-4 text-sm text-[#1f1827] shadow-sm focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
          />
        </label>
      </div>
      <label className="grid gap-2 text-sm font-medium text-[#2c2335]">
        CNPJ
        <input
          type="text"
          name="cnpj"
          required
          inputMode="numeric"
          maxLength={18}
          placeholder="00.000.000/0000-00"
          onChange={(event) => {
            event.currentTarget.value = maskCnpj(event.currentTarget.value);
          }}
          className="h-12 rounded-2xl border border-white/60 bg-white/70 px-4 text-sm text-[#1f1827] shadow-sm focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
        />
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2 text-sm font-medium text-[#2c2335]">
          Estado
          <input
            type="text"
            name="estado"
            required
            value={stateValue}
            list="estado-list"
            placeholder="Digite o estado"
            onChange={(event) => {
              setStateValue(event.target.value);
              setCityValue("");
            }}
            className="h-12 rounded-2xl border border-white/60 bg-white/70 px-4 text-sm text-[#1f1827] shadow-sm focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
          />
          <datalist id="estado-list">
            {brazilStates.map((state) => (
              <option key={state.code} value={state.name} />
            ))}
          </datalist>
        </label>
        <label className="grid gap-2 text-sm font-medium text-[#2c2335]">
          Cidade
          <input
            type="text"
            name="cidade"
            required
            value={cityValue}
            list="cidade-list"
            placeholder={isStateValid ? "Digite a cidade" : "Selecione o estado primeiro"}
            onChange={(event) => setCityValue(event.target.value)}
            className="h-12 rounded-2xl border border-white/60 bg-white/70 px-4 text-sm text-[#1f1827] shadow-sm focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
            disabled={!isStateValid}
          />
          <datalist id="cidade-list">
            {cities.map((cityOption) => (
              <option key={cityOption} value={cityOption} />
            ))}
          </datalist>
        </label>
      </div>
      <label className="grid gap-2 text-sm font-medium text-[#2c2335]">
        Qual produto/serviço está interessado?
        <select
          name="produto"
          required
          value={product}
          onChange={(event) => setProduct(event.target.value)}
          className="h-12 rounded-2xl border border-white/60 bg-white/70 px-4 text-sm text-[#1f1827] shadow-sm focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
        >
          {productOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-2 text-sm font-medium text-[#2c2335]">
        Detalhes / especificações (opcional)
        <textarea
          name="mensagem"
          rows={4}
          placeholder="Informe quantidade, medidas, tipo/estado do item e prazo desejado."
          className="rounded-2xl border border-white/60 bg-white/70 px-4 py-3 text-sm text-[#1f1827] shadow-sm focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
        />
      </label>
      <label className="grid gap-2 text-sm font-medium text-[#2c2335]">
        Anexar fotos ou especificações (opcional)
        <input
          type="file"
          name="anexos"
          multiple
          accept="image/*,.pdf"
          className="rounded-2xl border border-white/60 bg-white/70 px-4 py-3 text-sm text-[#1f1827] shadow-sm file:mr-4 file:rounded-full file:border-0 file:bg-[#730790]/10 file:px-4 file:py-2 file:text-[11px] file:font-semibold file:uppercase file:tracking-[0.2em] file:text-[#730790] hover:file:bg-[#730790]/15 focus:border-[#730790] focus:outline-none focus:ring-2 focus:ring-[#730790]/20"
        />
        <span className="text-xs font-normal text-[#6b6275]">
          Os arquivos não são enviados automaticamente. Após abrir o WhatsApp, envie os anexos na
          conversa.
        </span>
      </label>
      <button
        type="submit"
        className="mt-2 h-12 rounded-full bg-[#730790] px-6 text-sm font-semibold uppercase tracking-wide text-white shadow-lg shadow-[#730790]/30 transition hover:translate-y-[-1px] hover:bg-[#5c0576]"
      >
        {ctaLabel}
      </button>
    </form>
  );
}
