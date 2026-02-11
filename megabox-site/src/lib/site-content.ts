export const siteContent = {
  hero: {
    title: "Paletes Industriais, Racks e Chapatex para Logística em Todo o Brasil",
    titleMobile: "Paletes, Racks e Chapatex para Todo o Brasil",
    subtitle:
      "Fornecimento completo de paletes de madeira, plástico e metal, além de racks metálicos, gaiolas aramadas e chapatex, com atendimento rápido para empresas e indústrias.",
    subtitleMobile:
      "Paletes de madeira, plástico e metal, racks, gaiolas aramadas e chapatex com atendimento rápido para empresas e indústrias.",
    ctaPrimary: "Cotação Rápida",
    ctaSecondary: "Falar no WhatsApp",
  },
  stats: {
    title: "Resultados que Sustentam Operações Logísticas em Todo o Brasil",
    supportingText:
      "A confiança dos nossos clientes e a consistência operacional do Grupo Megabox nos permitiram alcançar marcos relevantes no fornecimento de paletes, chapatex e estruturas industriais. Cada entrega reforça nosso compromisso com qualidade, agilidade e relacionamento de longo prazo.",
    items: [
      { value: "+5 anos", label: "De Experiência no Mercado" },
      { value: "+8 milhões", label: "De produtos logísticos entregues" },
      { value: "+400 unidades", label: "Distribuídas em todo o Brasil" },
    ],
  },
  about: {
    title: "Quem Somos",
    summary:
      "O Grupo Megabox é especializado em soluções para logística, armazenagem e transporte de cargas, oferecendo uma linha completa de paletes industriais, racks metálicos e chapatex.",
    detail:
      "Com atuação nacional e atendimento consultivo, conectamos empresas às melhores soluções em paletes de madeira (novos, usados e reformados), paletes de plástico e metal, além de estruturas como gaiolas aramadas e racks para armazenagem.\nNosso foco é entregar eficiência logística do orçamento à entrega final.",
    cta: "Saiba Mais Sobre Nós",
  },
  featured: {
    items: [
      {
        id: "madeira",
        title:
          "Paletes de Madeira: A Solução Logística Mais Inteligente e Versátil",
        text: "O Palete de Madeira é a escolha preferida do mercado por sua resistência, versatilidade e excelente custo-benefício. No Grupo Megabox, oferecemos a solução ideal para cada necessidade, garantindo que sua operação nunca pare.",
        highlights: [
          "Opções para Cada Orçamento: Paletes Novos, Seminovos ou Usados.",
          "Pronto para o Mundo: Paletes Fumigados (ISPM 15) para exportação.",
          "Versatilidade Operacional: Padrões PBR, Europalete e estruturas de quatro entradas.",
        ],
        image: "/imagens_megabox/palete_madeira.png",
      },
      {
        id: "plastico",
        title: "Paletes de Plástico: Leves, Higiênicos e Resistentes",
        text: "Os paletes de plástico vêm ganhando cada vez mais espaço no mercado por serem leves, duráveis, higiênicos e altamente resistentes, ideais para logística, indústria e exportação.",
        highlights: [
          "Higienização Total: 100% laváveis e sem absorção de umidade.",
          "Alta Resistência: Suportam cargas elevadas conforme o modelo.",
          "Estabilidade Térmica: Excelente desempenho em temperaturas extremas.",
        ],
        image: "/imagens_megabox/palete_plastico.webp",
      },
    ],
    cta: "VER CATÁLOGO COMPLETO",
  },
  otherProducts: {
    title: "Produtos e soluções essenciais para sua operação",
    description:
      "Uma visão rápida do nosso portfólio completo, desenvolvido para garantir armazenagem segura, movimentação eficiente e suporte logístico industrial.",
    productsLabel: "Produtos",
    servicesLabel: "Serviços",
    ctaLabel: "Ver catálogo completo",
    ctaHref: "/catalogo",
  },
  products: {
    title: "Nosso Catálogo Completo de Soluções Logísticas",
    categoriesTitle: "Produtos para Otimizar Sua Logística",
    supportingText:
      "Cada produto e serviço terá detalhes, fotos e opção de cotação gerenciados no painel do vendedor.",
    categories: [
      {
        name: "Paletes",
        products:
          "Palete de madeira (Novos, usados e seminovos), Palete de plástico, Palete de Metal",
      },
      {
        name: "Embalagens e Proteção",
        products: "Chapatex (Novas, usadas e seminovas)",
      },
      {
        name: "Armazenagem",
        products: "Porta Palete, Rack Metálico, Rack Aramado, Gaiola Aramada",
      },
      {
        name: "Serviços e Equipamentos",
        products: "Reforma de paletes, Compra de paletes",
      },
    ],
    palletVariants: [
      {
        id: "madeira",
        label: "Madeira",
        title:
          "Paletes de Madeira: A Base Sustentável e Versátil da Sua Logística",
        intro:
          "Os paletes de madeira são os mais utilizados no mercado por serem econômicos, sustentáveis, resistentes e versáteis, atendendo desde a logística até decoração. No Grupo Megabox, oferecemos a solução ideal para cada necessidade, garantindo que sua operação nunca pare.",
        sections: [
          {
            id: "especificacoes",
            label: "Especificações",
            type: "filters" as const,
            filters: [
              {
                attribute: "Estado",
                options: [
                  "Novo (aplainado/lixado ou corte bruto)",
                  "Seminovo (revisado)",
                  "Usado",
                ],
                description:
                  "Novo: nunca utilizado; pode ser aplainado (lixado) ou em corte bruto. Seminovo: já utilizado, revisado e em ótimo estado. Usado: reutilizado, com menor custo-benefício.",
              },
              {
                attribute: "Tipo de Madeira",
                options: [
                  "Pinus (reflorestamento)",
                  "Eucalipto (reflorestamento)",
                  "Madeira de lei (peroba, sucupira, ipê, entre outras)",
                ],
                description:
                  "Madeiras legalizadas e sustentáveis, conforme normas ambientais (IBAMA).",
              },
              {
                attribute: "Tratamento",
                options: [
                  "Madeira verde (com umidade)",
                  "Seco em estufa",
                  "Fumigado/tratado (ISPM 15)",
                ],
                description:
                  "Tratamento fitossanitário indicado para exportação, conforme normas internacionais ISPM 15.",
              },
              {
                attribute: "Modelo / Padrão",
                options: [
                  "Europalete",
                  "PBR (Palete Brasileiro Retornável)",
                  "Retornável",
                  "Descartável (One Way)",
                ],
                description:
                  "Europalete: padrão europeu, resistente e compacto. PBR: reutilizável, baixo custo e muito usado na indústria. Retornável: múltiplos usos. Descartável: uso único, leve e econômico.",
              },
              {
                attribute: "Estrutura",
                options: [
                  "Duas Entradas",
                  "Quatro Entradas",
                  "Uma Face",
                  "Dupla Face Reversível",
                  "Dupla Face Não Reversível (reforçada)",
                ],
                description:
                  "Define o acesso por empilhadeira e a robustez para diferentes capacidades de carga.",
              },
              {
                attribute: "Aplicação Principal",
                options: [
                  "Logística e Armazenagem",
                  "Exportação",
                  "Decoração e Design",
                ],
                description:
                  "Transporte e estocagem, exportação com tratamento fitossanitário, ou projetos de decoração.",
              },
            ],
          },
          {
            id: "conformidade",
            label: "Conformidade",
            type: "compliance" as const,
            items: [
              "Todas as nossas madeiras são legalizadas e sustentáveis, em conformidade com as normas ambientais (IBAMA).",
              "Para exportação, o tratamento Fumigado / Tratado (fitossanitário) é obrigatório, seguindo as normas internacionais ISPM 15. Oferecemos paletes já tratados e certificados.",
            ],
          },
          {
            id: "aplicacoes",
            label: "Aplicações",
            type: "compliance" as const,
            items: [
              "Logística e armazenagem: transporte de cargas, empilhadeiras e estocagem.",
              "Exportação: com tratamento fitossanitário.",
              "Decoração e design: móveis, painéis, camas, sofás, mesas e projetos rústicos.",
            ],
          },
          {
            id: "servicos",
            label: "Serviços",
            type: "services" as const,
            title: "Soluções Completas para a Movimentação de Cargas",
            items: [
              {
                name: "Reforma de paletes",
                icon: "reuse",
                description:
                  "Serviço de reforma de paletes para prolongar sua vida útil.",
              },
              {
                name: "Compra de paletes",
                icon: "money",
                description:
                  "Serviço de compra de paletes usados para reciclagem e reutilização.",
              },
            ],
          },
        ],
      },
      {
        id: "plastico",
        label: "Plástico",
        title: "Paletes de Plástico: Leves, Higiênicos e Resistentes",
        intro:
          "Os paletes de plástico vêm ganhando cada vez mais espaço no mercado por serem leves, duráveis, higiênicos e altamente resistentes, ideais para logística, indústria e exportação.",
        sections: [
          {
            id: "especificacoes",
            label: "Especificações",
            type: "details" as const,
            items: [
              {
                title: "Estado",
                description: [
                  "Palete de plástico novo.",
                  "Palete de plástico seminovo.",
                  "Palete de plástico usado.",
                  "Disponíveis em todos os modelos, dimensões e capacidades de carga.",
                ],
              },
              {
                title: "Materiais",
                description: [
                  "PVC: leve, impermeável e reciclável; resistente a agentes químicos e pragas; isolante térmico/elétrico/acústico.",
                  "PEAD: alta resistência a compressão, impacto e temperatura; atóxico e impermeável; ideal para indústrias alimentícias, cosméticas e farmacêuticas.",
                  "PP: mais econômico; excelente desempenho em baixas temperaturas (até -50 °C).",
                  "HDPE: suporta grandes cargas e variações térmicas.",
                  "Madeira plástica: aparência semelhante à madeira; produzido com plástico reciclado; lavável, impermeável, resistente e durável.",
                ],
              },
              {
                title: "Modelos / Processo de Fabricação",
                description: [
                  "Rotomoldado: face lisa e fácil higienização; segue normas ABNT NBR 16242; alta resistência para carga parada, movimentação e porta-palete.",
                  "Monobloco: peça única, sem emendas; sem rebarbas, ideal para ambientes com higiene rigorosa.",
                  "Injetado: leve, resistente e durável; reutilizável e de fácil limpeza.",
                  "Termoformado: estrutura leve, indicado para cargas médias.",
                  "Contenção: bacia de contenção para produtos químicos ou inflamáveis; evita vazamentos e contaminação ambiental.",
                ],
              },
              {
                title: "Outros Produtos em Plástico",
                description: ["Caixa palete", "Caixa plástica", "Estrados plásticos"],
              },
            ],
          },
          {
            id: "conformidade",
            label: "Conformidade",
            type: "compliance" as const,
            items: [
              "Suporta cargas elevadas (até 10.000 kg, conforme modelo).",
              "Resiste a temperaturas extremas (até -35 °C ou -50 °C).",
              "100% higiênico e lavável.",
              "Não absorve umidade.",
              "Não necessita tratamento fitossanitário.",
              "Ideal para alimentos, bebidas, indústrias químicas, farmacêuticas, cosméticos, hospitais e exportação.",
            ],
          },
          {
            id: "aplicacoes",
            label: "Aplicações",
            type: "compliance" as const,
            items: [
              "Logística e armazenagem.",
              "Porta-paletes e racks metálicos.",
              "Indústrias alimentícias e farmacêuticas.",
              "Câmaras frias e geladeiras.",
              "Exportação de mercadorias.",
            ],
          },
          {
            id: "servicos",
            label: "Serviços",
            type: "services" as const,
            title: "Soluções Completas para a Movimentação de Cargas",
            items: [
              {
                name: "Reforma de paletes",
                icon: "reuse",
                description:
                  "Serviço de reforma de paletes para prolongar sua vida útil.",
              },
              {
                name: "Compra de paletes",
                icon: "money",
                description:
                  "Serviço de compra de paletes usados para reciclagem e reutilização.",
              },
            ],
          },
        ],
      },
    ],
  },
  services: {
    badge: "Serviços",
    title: "Serviços completos para armazenagem e movimentação",
    subtitle:
      "Compra, venda, locação e suporte logístico com atendimento nacional para manter sua operação eficiente.",
    items: [
      {
        title: "Compras — Paletes / Chapatex / Gaiolas Aramadas / Porta Paletes",
        description:
          "Precisa comprar materiais para armazenagem com segurança e custo justo? Aqui você encontra paletes, chapatex, gaiolas aramadas e porta paletes para logística, indústria e comércio. Soluções para organização, movimentação e eficiência no seu estoque. Fale no WhatsApp e peça seu orçamento.",
      },
      {
        title: "Venda e Locação — Paleteira e Empilhadeira",
        description:
          "Sua operação não pode parar. Temos venda e locação de paleteiras e empilhadeiras para facilitar a movimentação de cargas e aumentar a produtividade. Atendemos diferentes demandas e prazos. Fale no WhatsApp e solicite condições.",
      },
      {
        title: "Rack Metálico — Faça seu orçamento",
        description:
          "Quer mais espaço e organização no galpão? O rack metálico é ideal para armazenagem vertical, melhor aproveitamento de área e mais segurança no estoque. Projeto e fornecimento conforme sua necessidade. Peça seu orçamento.",
      },
      {
        title: "Paletes — Locação, Reforma e Coleta",
        description:
          "Palete é custo e dá para otimizar. Trabalhamos com locação, reforma e coleta de paletes para reduzir desperdício e manter o giro da operação. Informe quantidade, tipo e região para cotação. Chame no WhatsApp.",
      },
      {
        title: "Paletes novos com tratamento (fitossanitário / térmico / fumigação)",
        description:
          "Vai enviar ou receber mercadoria com exigência de tratamento? Fornecemos paletes novos com tratamento fitossanitário (térmico/fumigação), com conformidade para trânsito nacional e internacional. Atendimento com documentação e suporte. Solicite cotação e prazo de entrega.",
      },
      {
        title: "Porta Paletes (sistema de armazenagem)",
        description:
          "Seu armazém precisa de acesso rápido e organização por níveis? O porta paletes é a solução ideal para armazenagem com acesso direto por posição, melhorando fluxo, separação e produtividade. Projeto conforme altura do galpão, tipo de empilhadeira e volume armazenado. Fale com a equipe e faça seu orçamento.",
      },
      {
        title: "Reforma de Paletes (in loco ou em unidade)",
        description:
          "Palete quebrado não precisa virar prejuízo. Fazemos reforma de paletes in loco ou em uma de nossas unidades: buscamos, recuperamos e devolvemos pronto para uso. Reduza custo com reposição e padronize seu estoque. Solicite avaliação e orçamento.",
      },
      {
        title: "Atendemos todos os estados brasileiros",
        description:
          "Atendemos todo o Brasil. Da compra à entrega, oferecemos soluções para sua operação com alcance nacional e atendimento ágil. Informe sua cidade e o que você precisa (paletes, chapatex, racks, porta paletes). Chame no WhatsApp.",
      },
      {
        title: "Chapatex — Novos e Usados",
        description:
          "Precisa de chapatex para proteção, piso, separação de carga ou reforço de armazenagem? Temos chapatex novos e usados com ótimo custo-benefício para indústria, logística e estoque. Peça orçamento e disponibilidade no WhatsApp.",
      },
    ],
  },
  contact: {
    title: "Solicite uma Cotação de Paletes e Estruturas Industriais em Minutos",
    supportingText:
      "Receba atendimento especializado para paletes de madeira, plástico ou metal, além de racks metálicos, gaiolas aramadas e chapatex.\nEnvie sua necessidade e retornamos rapidamente com a melhor solução logística para sua empresa.",
    formTitle: "Solicite sua Cotação Rápida",
    formSupportingText:
      "Preencha os dados e selecione o produto desejado. Se preferir, você também pode anexar fotos ou especificações técnicas.",
    cta: "Solicitar Cotação Agora",
    productOptions: [
      "Palete de Madeira (Novo)",
      "Palete de Madeira (Usado/Reformado)",
      "Palete de Plástico",
      "Palete Metálico",
      "Rack Metálico",
      "Rack Aramado",
      "Gaiola Aramada",
      "Chapatex / Chapa Tex",
      "Outros Produtos Industriais",
      "Reforma de paletes",
      "Compra de paletes e sucatas",
      "Compra de Chapatex",
    ],
    channelsTitle: "Atendimento Centralizado e Ágil",
    channels: [
      { label: "E-mail", value: "contato@grupomegabox.com.br" },
      { label: "WhatsApp (Goiás)", value: "(62) 99383-7165" },
      { label: "WhatsApp (São Paulo)", value: "(11) 99294-5001" },
    ],
    locationTitle: "Nosso Escritório Comercial",
    address:
      "Rua Waldomiro Correia Neto, 814, Sala 102, Jd. Alexandrina\nAnápolis, GO - 75.060-473",
    footer: {
      slogan: "Grupo Megabox | Soluções Logísticas",
      links: ["Home", "Quem Somos", "Produtos", "Cotação", "Contato"],
      legal:
        "Direitos Reservados à Mega Box Logística Ltda. CNPJ: 39.667.615/0001-01",
    },
  },
  finalCta: {
    title: "Fale com Nossos Especialistas",
    text: "Nossa equipe está pronta para orientar sua compra com agilidade e precisão.",
    highlights: [
      "Paletes novos, usados ou reformados",
      "Chapatex (Chapa Tex) para proteção de cargas",
      "Racks e gaiolas para armazenagem industrial",
    ],
    cta: "SOLICITAR COTAÇÃO AGORA",
  },
};

