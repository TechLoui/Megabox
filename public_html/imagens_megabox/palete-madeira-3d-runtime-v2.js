(function () {
  var woodPageToPrefix = {
    "paletes-de-madeira": "paletepbr1",
    "palete-pbr": "paletepbr1",
    "palete-novo": "paletepbr1",
    "palete-seminovo": "paletepbr1",
    "palete-retornavel": "PALETE COM BARROTES SEM REFOR\u00c7O",
    "palete-economico": "paleteoneway",
    "palete-one-way": "paleteoneway",
    "palete-tratado-ht": "paletepbr1",
    "palete-reciclado-reformado": "PALETE COM BARROTES SEM REFOR\u00c7O",
    "palete-face-simples": "PALETE COM BARROTES SEM REFOR\u00c7O",
    "palete-duas-entradas": "PALETE 2 ENTRADAS COM BARROTES COM REFOR\u00c7O",
    "palete-quatro-entradas": "PALETE 4 ENTRADAS B\u00c1SICO",
    "palete-chanfrado": "PALETE COM BARROTES E COM REFOR\u00c7O",
    "palete-desquinado": "PALETE COM BARROTES SEM REFOR\u00c7O",
    "palete-abaulado": "PALETE 4 ENTRADAS REFOR\u00c7ADO",
    "palete-madeira-bruta": "PALETE COM BARROTES SEM REFOR\u00c7O",
    "palete-europeu": "europalete",
    "palete-de-madeira-eucalipto": "PALETE 2 ENTRADAS COM 4 BARROTES SEM REFOR\u00c7O",
    "palete-de-madeira-de-pinus": "PALETE 2 ENTRADAS COM BARROTES SEM REFOR\u00c7O",
    "palete-de-madeira-de-lei-dura-nobre": "PALETE 4 ENTRADAS REFOR\u00c7ADO",
    "palete-dupla-face": "PALETE 2 ENTRADAS DUPLA FACE, COM BARROTES E COM ABAS"
  };

  var genericPageMedia = {
    "paletes-de-metal": {
      file: "paletedea\u00e7o.avif",
      title: "Imagem do Palete de Metal",
      description: "Referência visual do modelo de palete metálico."
    },
    "palete-de-aco": {
      file: "paletedea\u00e7o.avif",
      title: "Imagem do Palete de Aço",
      description: "Referência visual do palete de aço."
    },
    "palete-de-aluminio": {
      file: "paletedealuminio.avif",
      title: "Imagem do Palete de Alumínio",
      description: "Referência visual do palete de alumínio."
    },
    "palete-de-ferro": {
      file: "paletedea\u00e7o.avif",
      title: "Imagem do Palete de Ferro",
      description: "Referência visual do palete de ferro."
    },
    "paletes-de-plastico": {
      file: "paletedeplasticoliso.avif",
      src: "/imagens_megabox/Paletes%20de%20plastico.png",
      title: "Imagem do Palete de Plástico",
      description: "Referência visual do modelo de palete plástico."
    },
    "palete-de-plastico-novo": {
      file: "paletedeplasticoliso.avif",
      src: "/imagens_megabox/palete-plasticonovo.png",
      title: "Imagem do Palete de Plástico Novo",
      description: "Referência visual do palete de plástico novo."
    },
    "palete-de-plastico-semi-novo": {
      file: "paletedeplasticovazado.avif",
      src: "/imagens_megabox/palete-plasticoseminovo.png",
      title: "Imagem do Palete de Plástico Semi-Novo",
      description: "Referência visual do palete de plástico semi-novo."
    },
    "palete-de-plastico-usado": {
      file: "paletedeplasticovazado.avif",
      src: "/imagens_megabox/palete-plasticousado.png",
      title: "Imagem do Palete de Plástico Usado",
      description: "Referência visual do palete de plástico usado."
    },
    "palete-de-polietileno-pe": {
      file: "paletedeplasticoliso.avif",
      src: "/imagens_megabox/palete-polietileno.png",
      title: "Imagem do Palete de Polietileno",
      description: "Referência visual do palete de polietileno."
    },
    "palete-de-pvc": {
      file: "estradodeplastico1.avif",
      src: "/imagens_megabox/estrado_plastico.jpeg",
      title: "Imagem do Palete de PVC",
      description: "Referência visual do palete de PVC."
    },
    "palete-injetado": {
      file: "estradodeplastico2.avif",
      src: "/imagens_megabox/palete-injetado.png",
      title: "Imagem do Palete Injetado",
      description: "Referência visual do palete injetado."
    },
    "palete-monobloco": {
      file: "estradodeplastico3.avif",
      src: "/imagens_megabox/palete-monobloco.png",
      title: "Imagem do Palete Monobloco",
      description: "Referência visual do palete monobloco."
    },
    "palete-de-madeira-plastica": {
      file: "paletedeplasticoliso.avif",
      src: "/imagens_megabox/palete-madeiraplastico.png",
      title: "Imagem do Palete de Madeira Plástica",
      description: "Referência visual do palete de madeira plástica."
    },
    chapatex: {
      file: "chapatex.avif",
      title: "Imagem do Chapatex",
      description: "Referência visual do chapatex."
    }
  };

  var genericOverviewMediaSlugs = {
    "paletes-de-metal": true,
    "palete-de-aco": true,
    "palete-de-aluminio": true,
    "palete-de-ferro": true,
    "paletes-de-plastico": true,
    "palete-de-plastico-novo": true,
    "palete-de-plastico-semi-novo": true,
    "palete-de-plastico-usado": true,
    "palete-de-polietileno-pe": true,
    "palete-de-pvc": true,
    "palete-injetado": true,
    "palete-monobloco": true,
    "palete-de-madeira-plastica": true
  };

  var runtimeSeoMeta = {
    paletes: {
      title: "Paletes e Pallets Industriais | Comprar, Venda e Fornecedor | Grupo Megabox",
      description:
        "Palete, paletes, pallet e pallets em madeira, plástico e metal. Compra e venda, fornecedor e fábrica de paletes com atendimento nacional pelo Grupo Megabox."
    },
    chapatex: {
      title: "Chapatex e Chapatex de Papelão | Fornecedor Nacional | Grupo Megabox",
      description:
        "Chapatex e chapatex de papelão para separação, proteção e estabilidade de carga. Atendimento nacional e cotação rápida com o Grupo Megabox."
    },
    "porta-paletes-e-estruturas-de-armazenagem": {
      title: "Porta Paletes Armazenagem | Prateleira para Paletes | Grupo Megabox",
      description:
        "Estrutura para paletes com projetos de porta paletes armazenagem, portas paletes e prateleiras para paletes. Solução técnica com o Grupo Megabox."
    },
    "filme-stretch": {
      title: "Filme Stretch para Embalagem Industrial | Grupo Megabox",
      description:
        "Filme stretch para empacotamento manual e automático, com proteção contra violação, poeira e umidade durante transporte e estocagem."
    }
  };

  var runtimeSeoSearchSections = {
    paletes: {
      title: "Buscas Mais Frequentes Sobre Paletes e Pallets",
      intro:
        "Para cobrir a forma como clientes pesquisam no Google, o Grupo Megabox organiza esta página com variações reais de busca sobre palete, paletes, pallet e pallets.",
      groups: [
        {
          heading: "Grafias e termos base",
          terms: [
            "palete",
            "paletes",
            "pallet",
            "pallets",
            "palet",
            "palets",
            "pallete",
            "palletes",
            "paletes de madeira",
            "paletes madeira",
            "paletes de plastico",
            "paletes de plástico",
            "pallete pbr",
            "palete pbr",
            "pallet pbr",
            "pallet de madeira",
            "pallets de madeira",
            "pallet de plastico",
            "pallet de plástico",
            "pallets de plastico usados",
            "pallete de madeira",
            "pallete de plastico",
            "pallete de plástico",
            "pallet de madeira x",
            "pallet de madeira x pallet de plastico"
          ]
        },
        {
          heading: "Compra, venda e preço",
          terms: [
            "compra de pallets",
            "comprar paletes",
            "venda de paletes",
            "venda de pallets",
            "venda de paletes usados",
            "venda de paletes usados perto de mim",
            "venda de paletes mais próximo",
            "venda de paletes mais pr\u00f3ximo",
            "onde comprar paletes",
            "onde comprar pallet",
            "onde comprar pallets barato",
            "onde comprar pallets usados barato",
            "paletes de madeira preço",
            "paletes de madeira perto de mim",
            "pallet de madeira preço",
            "paletes de madeira usados"
          ]
        },
        {
          heading: "Fornecedor, fábrica e cobertura",
          terms: [
            "empresa de paletes",
            "empresa de pallets",
            "fornecedor de pallet",
            "fornecedor de pallets",
            "fabrica de paletes",
            "fabrica de pallet",
            "fabrica de pallets",
            "fabrica de paletes madeira",
            "fabrica de pallets de madeira",
            "fabrica de paletes em",
            "fabrica de paletes em [cidade]",
            "fábrica de paletes",
            "fábrica de pallet",
            "fábrica de pallets",
            "fábrica de paletes madeira",
            "fábrica de pallets de madeira",
            "fábrica de paletes em [cidade]",
            "f\u00e1brica de paletes",
            "paletes em [cidade]",
            "grupo megabox",
            "compra e venda de paletes mais proximo",
            "compra e venda de paletes mais próximo",
            "compra e venda de paletes mais pr\u00f3ximo"
          ]
        }
      ],
      faq: [
        {
          q: "Onde comprar paletes e pallets com atendimento nacional?",
          a: "A Megabox atende demandas de compra e venda de paletes em todo o Brasil, com opções em madeira, plástico e metal."
        },
        {
          q: "Vocês trabalham com paletes de madeira usados e modelo PBR?",
          a: "Sim. A linha inclui paletes de madeira usados, palete PBR e outras configurações conforme aplicação logística."
        }
      ]
    },
    "palete-de-polietileno-pe": {
      title: "Termo Relacionado: Paletes com Contenção",
      intro:
        "Este modelo também aparece em buscas relacionadas a paletes com contenção para controle de vazamentos e áreas com exigência ambiental.",
      groups: [
        {
          heading: "Variação de busca relacionada",
          terms: ["paletes com conten\u00e7\u00e3o", "paletes com contecao", "pallet de plastico para contencao"]
        }
      ],
      faq: []
    },
    "palete-tratado-ht": {
      title: "Termo Relacionado: Pallets Fumigados para Exportação",
      intro:
        "Quando o objetivo é comércio exterior, este palete tratado HT atende buscas por pallets fumigados para exportação e requisitos fitossanitários.",
      groups: [
        {
          heading: "Variação de busca relacionada",
          terms: ["pallets fumigados para exporta\u00e7\u00e3o", "pallets fumigados para exportacao", "palete tratado para exportacao"]
        }
      ],
      faq: []
    },
    chapatex: {
      title: "Buscas de Chapatex Mais Comuns",
      intro:
        "Nesta página também cobrimos variações de pesquisa usadas por compradores industriais para chapatex e separadores de carga.",
      groups: [
        {
          heading: "Termos de busca",
          terms: ["chapatex", "chapatex de papel\u00e3o", "chapatex de papelao"]
        }
      ],
      faq: [
        {
          q: "Chapatex de papelão é o mesmo produto?",
          a: "Sim. Em boa parte das buscas, chapatex e chapatex de papelão se referem ao separador de carga usado para proteção e organização logística."
        }
      ]
    },
    "porta-paletes-e-estruturas-de-armazenagem": {
      title: "Buscas Relacionadas a Porta-Paletes e Estruturas",
      intro:
        "Para facilitar a encontrabilidade orgânica, esta página contém variações reais usadas por quem busca estruturas para armazenagem com paletes.",
      groups: [
        {
          heading: "Termos de busca",
          terms: [
            "estrutura para paletes",
            "porta paletes armazenagem",
            "porta pallets usados",
            "portas paletes",
            "prateleira para paletes",
            "prateleiras para paletes"
          ]
        }
      ],
      faq: [
        {
          q: "Voc\u00eas fornecem porta-paletes usados e novos?",
          a: "A Megabox atende projetos com estrutura nova e pode orientar soluções para porta pallets usados conforme disponibilidade e aplicação."
        }
      ]
    }
  };

  var labels = [
    { key: "generica", label: "Vista genérica" },
    { key: "vistasuperior", label: "Vista superior" },
    { key: "vistainferior", label: "Vista inferior" },
    { key: "vistalateral", label: "Vista lateral" },
    { key: "vistafrontal", label: "Vista frontal" }
  ];

  var fourEntryOptions = [
    { label: "Com 16 Tocos", slug: "com-16-tocos", prefix: "PALETE 4 ENTRADAS COM 16 TOCOS" },
    { label: "Barrotes c/ Reforço c/ Abas", slug: "barrotes-c-reforco-c-abas", prefix: "PALETE 4 ENTRADAS COM BARROTES, COM REFOR\u00c7O E COM ABAS" },
    { label: "Barrotes s/ Reforço c/ Abas", slug: "barrotes-s-reforco-c-abas", prefix: "PALETE 4 ENTRADAS COM BARROTES, SEM REFOR\u00c7O E COM ABAS" },
    { label: "Barrotes c/ Reforço", slug: "barrotes-c-reforco", prefix: "PALETE COM BARROTES E COM REFOR\u00c7O" },
    { label: "Barrotes s/ Reforço", slug: "barrotes-s-reforco", prefix: "PALETE COM BARROTES SEM REFOR\u00c7O" },
    { label: "Com Abas", slug: "com-abas", prefix: "PALETE 4 ENTRADA COM ABAS" },
    { label: "Com Reforço", slug: "com-reforco", prefix: "PALETE 4 ENTRADAS REFOR\u00c7ADO" },
    { label: "Básico", slug: "basico", prefix: "PALETE 4 ENTRADAS B\u00c1SICO" }
  ];

  var twoEntryOptions = [
    { label: "Barrotes s/ Reforço c/ Abas", slug: "barrotes-s-reforco-c-abas", prefix: "PALETE 2 ENTRADAS COM BARROTES, SEM REFOR\u00c7O E COM ABAS" },
    { label: "Barrotes Dupla Face", slug: "barrotes-dupla-face", prefix: "PALETE 2 ENTRADAS COM BARROTES E DUPLA FACE" },
    { label: "Barrotes c/ Reforço", slug: "barrotes-c-reforco", prefix: "PALETE 2 ENTRADAS COM BARROTES COM REFOR\u00c7O" },
    { label: "Barrotes s/ Reforço", slug: "barrotes-s-reforco", prefix: "PALETE 2 ENTRADAS COM BARROTES SEM REFOR\u00c7O" },
    { label: "Barrotes c/ Reforço e c/ Abas", slug: "barrotes-c-reforco-e-c-abas", prefix: "PALETE 2 ENTRADAS COM BARROTES, COM REFOR\u00c7O E COM ABAS" },
    { label: "Barrotes Dupla Face e c/ Abas", slug: "barrotes-dupla-face-e-c-abas", prefix: "PALETE 2 ENTRADAS DUPLA FACE, COM BARROTES E COM ABAS" },
    { label: "4 Barrotes sem Reforço", slug: "4-barrotes-sem-reforco", prefix: "PALETE 2 ENTRADAS COM 4 BARROTES SEM REFOR\u00c7O" },
    { label: "4 Barrotes com Reforço", slug: "4-barrotes-com-reforco", prefix: "PALETE 2 ENTRADAS COM 4 BARROTES COM REFOR\u00c7O" }
  ];

  function optionSetForSlug(slug) {
    if (slug === "palete-quatro-entradas") return fourEntryOptions;
    if (slug === "palete-duas-entradas") return twoEntryOptions;
    return null;
  }

  function headerMenuItems(baseHref, prefixLabel, options) {
    var items = [];
    for (var i = 0; i < options.length; i += 1) {
      items.push({
        label: prefixLabel + " - " + options[i].label,
        href: baseHref + "?modelo=" + encodeURIComponent(options[i].slug)
      });
    }
    return items;
  }

  var headerTwoEntryItems = headerMenuItems("/palete-duas-entradas/", "2 Entradas", twoEntryOptions);
  var headerFourEntryItems = headerMenuItems("/palete-quatro-entradas/", "4 Entradas", fourEntryOptions);

  function insertMenuSubcategories(anchor, items) {
    if (!anchor || !anchor.parentNode) return;
    if (anchor.getAttribute("data-runtime-subcat-injected") === "true") return;

    var baseClass = anchor.className || "";
    var current = anchor;
    for (var i = 0; i < items.length; i += 1) {
      var item = items[i];
      var el = document.createElement("a");
      el.href = item.href;
      el.className = baseClass;
      el.textContent = item.label;
      el.setAttribute("data-runtime-subcat", "true");
      if (current.nextSibling) {
        current.parentNode.insertBefore(el, current.nextSibling);
      } else {
        current.parentNode.appendChild(el);
      }
      current = el;
    }

    anchor.setAttribute("data-runtime-subcat-injected", "true");
  }

  function enhancePalletHeaderDropdown() {
    var anchors = document.querySelectorAll("nav a[href=\"/palete-duas-entradas/\"], nav a[href=\"/palete-quatro-entradas/\"]");
    if (!anchors.length) return;

    for (var i = 0; i < anchors.length; i += 1) {
      var anchor = anchors[i];
      var text = (anchor.textContent || "").trim().toLowerCase();
      if (text === "palete com duas entradas") {
        insertMenuSubcategories(anchor, headerTwoEntryItems);
      } else if (text === "palete com quatro entradas") {
        insertMenuSubcategories(anchor, headerFourEntryItems);
      }
    }
  }

  function initialPrefixFromQuery(slug, fallbackPrefix) {
    var options = optionSetForSlug(slug);
    if (!options || !window.URLSearchParams) return fallbackPrefix;
    var params = new URLSearchParams(window.location.search || "");
    var modelSlug = params.get("modelo");
    if (!modelSlug) return fallbackPrefix;
    for (var i = 0; i < options.length; i += 1) {
      if (options[i].slug === modelSlug) {
        return options[i].prefix;
      }
    }
    return fallbackPrefix;
  }

  var fileNameOverrides = {
    "PALETE 4 ENTRADAS COM 16 TOCOS": {
      vistasuperior: "PALETE 4 ENTRADAS COM 16 TOCOS-vistasuperipor.avif"
    },
    paletepbr2: {
      vistainferior: "paletepbr2-visteinferior.avif"
    }
  };

  function getSlug() {
    return window.location.pathname.replace(/^\/+|\/+$/g, "");
  }

  function fileFor(prefix, key) {
    if (fileNameOverrides[prefix] && fileNameOverrides[prefix][key]) {
      return fileNameOverrides[prefix][key];
    }
    if (key === "generica") return prefix + ".avif";
    return prefix + "-" + key + ".avif";
  }

  function imageSrc(fileName) {
    return "/imagens_megabox/fotos-3d/" + encodeURIComponent(fileName);
  }

  function mediaSrc(cfg) {
    if (cfg && cfg.src) return cfg.src;
    if (cfg && cfg.file) return imageSrc(cfg.file);
    return "";
  }

  function createCard(title, fileName, label, options) {
    options = options || {};

    var figure = document.createElement("figure");
    figure.className = "rounded-[var(--ui-radius-card)] border border-[#730790]/15 bg-white/85 p-3 shadow-[var(--ui-shadow-card)]";

    var media = document.createElement("div");
    media.className =
      "relative overflow-hidden rounded-xl border border-dashed border-[#730790]/20 bg-[#f7ecfb]/25" +
      (options.centerImage ? " flex items-center justify-center p-2" : "");
    media.style.aspectRatio = "4/3";

    var img = document.createElement("img");
    img.alt = title + " - " + label.toLowerCase();
    img.loading = "lazy";
    img.decoding = "async";
    img.className = options.centerImage
      ? "max-h-full w-auto object-contain mx-auto my-auto"
      : "h-full w-full object-cover";
    img.src = (options && options.src) ? options.src : imageSrc(fileName);

    media.appendChild(img);
    figure.appendChild(media);
    if (options.showCaption !== false) {
      var caption = document.createElement("figcaption");
      caption.className = "mt-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#730790]";
      caption.textContent = label;
      figure.appendChild(caption);
    }
    return figure;
  }

  function buildWoodSection(slug, prefix) {
    var h1 = document.querySelector("main h1");
    var title = h1 ? h1.textContent.trim() : "Palete de madeira";

    var section = document.createElement("section");
    section.className = "pb-12 sm:pb-14 md:pb-16";
    section.setAttribute("data-product-gallery-runtime", "true");
    section.setAttribute("data-palete-madeira-fotos3d", "true");

    var wrapper = document.createElement("div");
    wrapper.className = "mx-auto max-w-6xl px-4 sm:px-6";

    var panel = document.createElement("div");
    panel.className = "rounded-[var(--ui-radius-panel)] border border-white/60 bg-white/90 p-[var(--ui-space-4)] shadow-[var(--ui-shadow-panel)] sm:p-8";

    var heading = document.createElement("h2");
    heading.className = "font-display text-2xl text-[#1d1824] sm:text-3xl";
    heading.textContent = "Fotos 3D do Palete de Madeira";

    var intro = document.createElement("p");
    intro.className = "mt-3 text-sm text-[#5f5668] sm:text-base";
    intro.textContent = "Confira as visões superior, inferior, lateral, frontal e genérica para análise técnica do modelo.";

    var controls = null;
    var select = null;
    var selectedModel = null;
    var currentPrefix = initialPrefixFromQuery(slug, prefix);
    var cardsByKey = {};

    var selectConfig = null;
    if (slug === "palete-quatro-entradas") {
      selectConfig = {
        id: "palete-quatro-entradas-subcategoria",
        label: "Subcategoria - Paletes 4 Entradas",
        options: fourEntryOptions
      };
    } else if (slug === "palete-duas-entradas") {
      selectConfig = {
        id: "palete-duas-entradas-subcategoria",
        label: "Subcategoria - Paletes 2 Entradas",
        options: twoEntryOptions
      };
    }

    if (selectConfig) {
      controls = document.createElement("div");
      controls.className = "mt-4 grid gap-2 sm:max-w-xl";

      var selectLabel = document.createElement("label");
      selectLabel.className = "text-xs font-semibold uppercase tracking-[0.16em] text-[#730790]";
      selectLabel.setAttribute("for", selectConfig.id);
      selectLabel.textContent = selectConfig.label;

      select = document.createElement("select");
      select.id = selectConfig.id;
      select.className = "rounded-xl border border-[#730790]/20 bg-white/95 px-3 py-2 text-sm text-[#2b2334] shadow-sm";

      var hasSelectedModel = false;
      for (var o = 0; o < selectConfig.options.length; o += 1) {
        var option = selectConfig.options[o];
        var optEl = document.createElement("option");
        optEl.value = option.prefix;
        optEl.textContent = option.label;
        if (option.prefix === currentPrefix) {
          optEl.selected = true;
          hasSelectedModel = true;
        }
        select.appendChild(optEl);
      }
      if (!hasSelectedModel && select.options.length) {
        select.selectedIndex = 0;
        currentPrefix = select.options[0].value;
      }

      selectedModel = document.createElement("p");
      selectedModel.className = "text-xs text-[#6b6275]";

      controls.appendChild(selectLabel);
      controls.appendChild(select);
      controls.appendChild(selectedModel);
    }

    var grid = document.createElement("div");
    grid.className = "mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5";

    for (var i = 0; i < labels.length; i += 1) {
      var item = labels[i];
      var fileName = fileFor(currentPrefix, item.key);
      var isGeneric = item.key === "generica";
      var card = createCard(title, fileName, item.label, {
        showCaption: !isGeneric,
        centerImage: isGeneric
      });
      cardsByKey[item.key] = card.querySelector("img");
      grid.appendChild(card);
    }

    function currentOptionLabel() {
      if (!select) return "";
      var idx = select.selectedIndex;
      if (idx < 0) return "";
      return select.options[idx].textContent || "";
    }

    function renderCurrentModelLabel() {
      if (!selectedModel) return;
      selectedModel.textContent = "Modelo selecionado: " + currentOptionLabel();
    }

    function refreshGallery() {
      for (var j = 0; j < labels.length; j += 1) {
        var view = labels[j];
        var img = cardsByKey[view.key];
        if (!img) continue;
        var srcFile = fileFor(currentPrefix, view.key);
        img.src = imageSrc(srcFile);
        img.alt =
          title +
          " - " +
          view.label.toLowerCase() +
          (select ? " - " + currentOptionLabel().toLowerCase() : "");
      }
      renderCurrentModelLabel();
    }

    if (select) {
      select.addEventListener("change", function (event) {
        currentPrefix = event.target.value;
        refreshGallery();
      });
    }

    panel.appendChild(heading);
    panel.appendChild(intro);
    if (controls) {
      panel.appendChild(controls);
    }
    panel.appendChild(grid);
    wrapper.appendChild(panel);
    section.appendChild(wrapper);
    if (select) {
      refreshGallery();
    }
    return section;
  }

  function buildGenericSection(cfg) {
    var h1 = document.querySelector("main h1");
    var title = cfg.title || (h1 ? h1.textContent.trim() : "Imagem do produto");
    var description = cfg.description || "Referência visual do produto.";

    var section = document.createElement("section");
    section.className = "pb-12 sm:pb-14 md:pb-16";
    section.setAttribute("data-product-gallery-runtime", "true");

    var wrapper = document.createElement("div");
    wrapper.className = "mx-auto max-w-6xl px-4 sm:px-6";

    var panel = document.createElement("div");
    panel.className = "rounded-[var(--ui-radius-panel)] border border-white/60 bg-white/90 p-[var(--ui-space-4)] shadow-[var(--ui-shadow-panel)] sm:p-8";

    var heading = document.createElement("h2");
    heading.className = "font-display text-2xl text-[#1d1824] sm:text-3xl";
    heading.textContent = title;

    var intro = document.createElement("p");
    intro.className = "mt-3 text-sm text-[#5f5668] sm:text-base";
    intro.textContent = description;

    var grid = document.createElement("div");
    grid.className = "mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3";

    grid.appendChild(createCard(title, cfg.file, "Imagem genérica", { src: mediaSrc(cfg) }));

    panel.appendChild(heading);
    panel.appendChild(intro);
    panel.appendChild(grid);
    wrapper.appendChild(panel);
    section.appendChild(wrapper);
    return section;
  }

  function normalizeContentText(value) {
    try {
      return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    } catch (err) {
      return (value || "").toLowerCase();
    }
  }

  function findOverviewArticle(main) {
    var allSections = main.querySelectorAll("section");
    for (var i = 0; i < allSections.length; i += 1) {
      var overviewText = normalizeContentText(allSections[i].textContent || "");
      if (overviewText.indexOf("visao geral") !== -1) {
        return allSections[i].querySelector("article");
      }
    }
    return null;
  }

  function removeGenericImagePanelFromDetails(main) {
    var allSections = main.querySelectorAll("section");
    for (var i = 0; i < allSections.length; i += 1) {
      var text = normalizeContentText(allSections[i].textContent || "");
      if (text.indexOf("detalhes do produto/servico") === -1) continue;

      var grids = allSections[i].querySelectorAll("div.grid");
      for (var j = 0; j < grids.length; j += 1) {
        var grid = grids[j];
        var className = grid.className || "";
        var hasKnownLayout =
          className.indexOf("lg:grid-cols-[minmax(0,1fr)_320px]") !== -1 ||
          className.indexOf("lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.95fr)]") !== -1;
        if (!hasKnownLayout) continue;

        if (grid.children.length > 1) {
          grid.removeChild(grid.children[1]);
        }
        grid.className = className
          .replace("lg:grid-cols-[minmax(0,1fr)_320px]", "lg:grid-cols-1")
          .replace("lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.95fr)]", "lg:grid-cols-1");
        return true;
      }
    }
    return false;
  }

  function injectGenericMediaIntoOverview(cfg, main) {
    var article = findOverviewArticle(main);
    if (!article) return false;
    if (article.querySelector('[data-generic-media-runtime="true"]')) return true;

    var h1 = document.querySelector("main h1");
    var title = cfg.title || (h1 ? h1.textContent.trim() : "Imagem do produto");

    var contentCol = document.createElement("div");
    contentCol.className = "min-w-0";
    while (article.firstChild) {
      contentCol.appendChild(article.firstChild);
    }

    var mediaCol = document.createElement("div");
    mediaCol.className = "min-w-0";
    mediaCol.setAttribute("data-generic-media-runtime", "true");

    var media = document.createElement("div");
    media.className =
      "relative h-[180px] sm:h-[220px] overflow-hidden rounded-[var(--ui-radius-card)] border border-dashed border-[#730790]/30 bg-[#f7ecfb]/30";

    var img = document.createElement("img");
    img.alt = title + " Megabox";
    img.loading = "lazy";
    img.decoding = "async";
    img.className = "h-full w-full object-contain";
    img.src = mediaSrc(cfg);

    media.appendChild(img);
    mediaCol.appendChild(media);

    var grid = document.createElement("div");
    grid.className = "grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start";
    grid.appendChild(contentCol);
    grid.appendChild(mediaCol);

    article.appendChild(grid);
    return true;
  }

  function setMetaByName(name, content) {
    if (!name || !content) return;
    var tag = document.querySelector('meta[name="' + name + '"]');
    if (!tag) {
      tag = document.createElement("meta");
      tag.setAttribute("name", name);
      document.head.appendChild(tag);
    }
    tag.setAttribute("content", content);
  }

  function setMetaByProperty(property, content) {
    if (!property || !content) return;
    var tag = document.querySelector('meta[property="' + property + '"]');
    if (!tag) {
      tag = document.createElement("meta");
      tag.setAttribute("property", property);
      document.head.appendChild(tag);
    }
    tag.setAttribute("content", content);
  }

  function applyRuntimeSeoMeta(slug) {
    var cfg = runtimeSeoMeta[slug];
    if (!cfg) return;
    if (cfg.title) {
      document.title = cfg.title;
      setMetaByProperty("og:title", cfg.title);
      setMetaByName("twitter:title", cfg.title);
    }
    if (cfg.description) {
      setMetaByName("description", cfg.description);
      setMetaByProperty("og:description", cfg.description);
      setMetaByName("twitter:description", cfg.description);
    }
  }

  function appendFaqSchema(slug, faqItems) {
    if (!faqItems || !faqItems.length) return;
    var id = "runtime-seo-faq-" + slug;
    if (document.getElementById(id)) return;
    var script = document.createElement("script");
    script.id = id;
    script.type = "application/ld+json";
    script.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqItems.map(function (item) {
        return {
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a }
        };
      })
    });
    document.head.appendChild(script);
  }

  function flattenSearchTerms(cfg) {
    var seen = {};
    var terms = [];
    if (!cfg || !cfg.groups) return terms;

    for (var i = 0; i < cfg.groups.length; i += 1) {
      var group = cfg.groups[i];
      if (!group || !group.terms) continue;
      for (var j = 0; j < group.terms.length; j += 1) {
        var term = String(group.terms[j] || "").trim();
        if (!term) continue;
        var key = term.toLowerCase();
        if (seen[key]) continue;
        seen[key] = true;
        terms.push(term);
      }
    }
    return terms;
  }

  var universalPalletSpellings = ["palete", "paletes", "palet", "palets", "pallet", "pallets", "pallete", "palletes"];

  var universalPalletIntentPrefixes = [
    "",
    "comprar ",
    "compra de ",
    "venda de ",
    "onde comprar ",
    "fornecedor de ",
    "fabrica de ",
    "fábrica de ",
    "empresa de "
  ];

  var universalPalletIntentSuffixes = ["", " preço", " preco", " usados", " perto de mim", " mais próximo", " mais proximo"];

  var palletRegionContextMap = {
    "paletes-sudeste": "sudeste",
    "paletes-sul": "sul",
    "paletes-nordeste": "nordeste",
    "paletes-norte": "norte",
    "paletes-centro-oeste": "centro oeste"
  };

  var otherProductSearchBaseBySlug = {
    chapatex: [
      "chapatex",
      "chapatex de papelão",
      "chapatex de papelao",
      "separador logístico",
      "separador logistico",
      "separadores logísticos",
      "separadores logisticos"
    ],
    "filme-stretch": [
      "filme stretch",
      "filme strech",
      "bobina de filme stretch",
      "filme plástico stretch",
      "filme plastico stretch",
      "stretch film"
    ],
    "papelao-para-embalagens": [
      "papelão para embalagens",
      "papelao para embalagens",
      "papelão ondulado",
      "papelao ondulado",
      "divisória de papelão",
      "divisoria de papelao",
      "separador de papelão",
      "separador de papelao"
    ],
    "porta-paletes-e-estruturas-de-armazenagem": [
      "porta paletes",
      "porta-paletes",
      "porta pallets",
      "porta-pallets",
      "estrutura para paletes",
      "prateleira para paletes",
      "prateleiras para paletes",
      "rack para paletes",
      "racks para paletes"
    ],
    "sistema-drive-in": [
      "sistema drive in",
      "porta paletes drive in",
      "porta-paletes drive in",
      "rack drive in",
      "armazenagem drive in",
      "armazenamento drive in"
    ],
    "racks-metalicos-industriais": [
      "racks metálicos industriais",
      "racks metalicos industriais",
      "rack metálico industrial",
      "rack metalico industrial",
      "racks industriais",
      "rack industrial"
    ],
    "gaiola-aramada": [
      "gaiola aramada",
      "gaiolas aramadas",
      "gaiola aramada para armazenagem",
      "contentor aramado",
      "cesto aramado industrial"
    ],
    "caixas-plasticas-e-bin-industriais": [
      "caixas plásticas industriais",
      "caixas plasticas industriais",
      "bin industrial",
      "bins industriais",
      "caixa bin industrial",
      "caixas bin industriais"
    ],
    "caixa-plastica-hortifruti": [
      "caixa plástica hortifruti",
      "caixa plastica hortifruti",
      "caixa para hortifruti",
      "caixa plástica para frutas",
      "caixa plastica para frutas",
      "caixa de feira plástica",
      "caixa de feira plastica"
    ],
    "caixa-palete": [
      "caixa palete",
      "caixa-palete",
      "caixa pallet",
      "caixa-pallet",
      "container logístico",
      "container logistico",
      "pallet box"
    ],
    "estrados-metalicos": [
      "estrado metálico",
      "estrado metalico",
      "estrados metálicos",
      "estrados metalicos",
      "piso metálico industrial",
      "piso metalico industrial"
    ]
  };

  var otherProductIntentPrefixes = ["", "comprar ", "compra de ", "venda de ", "onde comprar ", "fornecedor de ", "empresa de "];
  var otherProductIntentSuffixes = ["", " preço", " preco", " industrial", " industriais", " perto de mim"];

  var megaboxBrandTerms = [
    "grupo megabox",
    "megabox",
    "grupomegabox",
    "grupo megabox paletes",
    "megabox paletes",
    "grupo megabox logística",
    "grupo megabox logistica"
  ];

  var palletHighImpressionTerms = [
    "compra de pallets",
    "compra e venda de paletes mais próximo",
    "compra e venda de paletes mais proximo",
    "comprar paletes",
    "empresa de paletes",
    "empresa de pallets",
    "fabrica de paletes",
    "fábrica de paletes",
    "fabrica de paletes madeira",
    "fabrica de pallet",
    "fábrica de pallet",
    "fabrica de pallets",
    "fábrica de pallets",
    "fabrica de pallets de madeira",
    "fábrica de pallets de madeira",
    "fornecedor de pallet",
    "fornecedor de pallets",
    "onde comprar paletes",
    "onde comprar pallet",
    "onde comprar pallets barato",
    "onde comprar pallets usados barato",
    "palete pbr",
    "paletes de madeira",
    "paletes de madeira perto de mim",
    "paletes de madeira preço",
    "paletes de madeira preco",
    "paletes de madeira usados",
    "paletes de plastico",
    "paletes de plástico",
    "paletes madeira",
    "pallet",
    "pallet de madeira",
    "pallet de madeira preço",
    "pallet de madeira preco",
    "pallet de plastico",
    "pallet de plástico",
    "pallet pbr",
    "pallets",
    "pallets de madeira",
    "pallets de plastico usados",
    "pallets de plástico usados",
    "pallets fumigados para exportação",
    "pallets fumigados para exportacao",
    "venda de paletes",
    "venda de paletes mais próximo",
    "venda de paletes mais proximo",
    "venda de paletes usados",
    "venda de paletes usados perto de mim",
    "venda de pallets"
  ];

  var userProvidedHighImpressionTerms = [
    "chapatex",
    "chapatex de papelão",
    "compra de pallets",
    "compra e venda de paletes mais próximo",
    "comprar paletes",
    "empresa de paletes",
    "empresa de pallets",
    "estrutura para paletes",
    "fabrica de paletes",
    "fabrica de paletes em",
    "fabrica de paletes madeira",
    "fabrica de pallet",
    "fabrica de pallets",
    "fabrica de pallets de madeira",
    "fornecedor de pallet",
    "fornecedor de pallets",
    "fábrica de paletes",
    "grupo megabox",
    "onde comprar paletes",
    "onde comprar pallet",
    "onde comprar pallets barato",
    "onde comprar pallets usados barato",
    "palete",
    "palete pbr",
    "paletes",
    "paletes com contenção",
    "paletes de madeira",
    "paletes de madeira perto de mim",
    "paletes de madeira preço",
    "paletes de madeira usados",
    "paletes de plastico",
    "paletes em",
    "paletes madeira",
    "pallet",
    "pallet de madeira",
    "pallet de madeira preço",
    "pallet de madeira x",
    "pallet de plastico",
    "pallet pbr",
    "pallets",
    "pallets de madeira",
    "pallets de plastico usados",
    "pallets fumigados para exportação",
    "porta paletes armazenagem",
    "porta pallets usados",
    "portas paletes",
    "prateleira para paletes",
    "prateleiras para paletes",
    "venda de paletes",
    "venda de paletes mais próximo",
    "venda de paletes usados",
    "venda de paletes usados perto de mim",
    "venda de pallets"
  ];

  function normalizeSpaces(value) {
    return String(value || "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function removeDiacritics(value) {
    var text = String(value || "");
    try {
      return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    } catch (error) {
      return text;
    }
  }

  function isPalletSeoSlug(slug) {
    var value = String(slug || "").toLowerCase();
    return value === "paletes" || value.indexOf("palete-") === 0 || value.indexOf("paletes-") === 0;
  }

  function mergeUniqueTerms(baseTerms, extraTerms) {
    var out = [];
    var seen = {};

    function appendTerm(term) {
      var clean = normalizeSpaces(term);
      if (!clean) return;
      var key = clean.toLowerCase();
      if (seen[key]) return;
      seen[key] = true;
      out.push(clean);
    }

    for (var i = 0; i < (baseTerms || []).length; i += 1) {
      appendTerm(baseTerms[i]);
    }
    for (var j = 0; j < (extraTerms || []).length; j += 1) {
      appendTerm(extraTerms[j]);
    }
    return out;
  }

  function palletContextPhrasesFromSlug(slug) {
    var slugKey = String(slug || "").toLowerCase();
    var out = [];

    if (palletRegionContextMap[slugKey]) {
      var region = palletRegionContextMap[slugKey];
      out.push("no " + region);
      out.push("na região " + region);
      out.push("na regiao " + region);
      return out;
    }

    var context = slugKey.replace(/^paletes?-/, "");
    context = normalizeSpaces(context.replace(/-/g, " "));
    if (!context) return out;

    out.push(context);
    if (context.indexOf("de ") === 0) {
      out.push(normalizeSpaces(context.substring(3)));
    }
    return out;
  }

  function buildOtherProductSearchTerms(slug) {
    var slugKey = String(slug || "").toLowerCase();
    var base = otherProductSearchBaseBySlug[slugKey];
    if (!base || !base.length) return [];

    var terms = [];
    for (var i = 0; i < base.length; i += 1) {
      var phrase = normalizeSpaces(base[i]);
      if (!phrase) continue;

      terms.push(phrase);

      var plain = normalizeSpaces(removeDiacritics(phrase));
      if (plain && plain.toLowerCase() !== phrase.toLowerCase()) {
        terms.push(plain);
      }

      for (var p = 0; p < otherProductIntentPrefixes.length; p += 1) {
        terms.push(otherProductIntentPrefixes[p] + phrase);
        if (plain && plain.toLowerCase() !== phrase.toLowerCase()) {
          terms.push(otherProductIntentPrefixes[p] + plain);
        }
      }

      for (var s = 0; s < otherProductIntentSuffixes.length; s += 1) {
        var suffix = otherProductIntentSuffixes[s];
        if (!suffix) continue;
        terms.push(phrase + suffix);
        if (plain && plain.toLowerCase() !== phrase.toLowerCase()) {
          terms.push(plain + suffix);
        }
      }
    }

    return mergeUniqueTerms([], terms);
  }

  function buildBrandSearchTerms(slug) {
    var slugKey = String(slug || "").toLowerCase();
    var terms = megaboxBrandTerms.slice();

    if (isPalletSeoSlug(slugKey)) {
      var contexts = palletContextPhrasesFromSlug(slugKey);
      var spellings = ["palete", "paletes", "pallet", "pallets"];

      for (var i = 0; i < spellings.length; i += 1) {
        terms.push("grupo megabox " + spellings[i]);
        terms.push(spellings[i] + " grupo megabox");
      }

      for (var c = 0; c < contexts.length; c += 1) {
        terms.push("grupo megabox paletes " + contexts[c]);
        terms.push("paletes " + contexts[c] + " grupo megabox");
      }
    }

    var otherBase = otherProductSearchBaseBySlug[slugKey];
    if (otherBase && otherBase.length) {
      for (var j = 0; j < otherBase.length && j < 8; j += 1) {
        var phrase = normalizeSpaces(otherBase[j]);
        if (!phrase) continue;
        terms.push("grupo megabox " + phrase);
        terms.push(phrase + " grupo megabox");
        terms.push("megabox " + phrase);
      }
    }

    if (palletRegionContextMap[slugKey]) {
      var region = palletRegionContextMap[slugKey];
      terms.push("grupo megabox " + region);
      terms.push("megabox " + region);
      terms.push("paletes " + region + " grupo megabox");
    }

    return mergeUniqueTerms([], terms);
  }

  function buildPalletHighImpressionTerms(slug) {
    var slugKey = String(slug || "").toLowerCase();
    if (!isPalletSeoSlug(slugKey)) return [];

    var terms = palletHighImpressionTerms.slice();
    var contexts = palletContextPhrasesFromSlug(slugKey);

    for (var i = 0; i < contexts.length; i += 1) {
      terms.push("paletes " + contexts[i]);
      terms.push("pallets " + contexts[i]);
      terms.push("comprar paletes " + contexts[i]);
      terms.push("fornecedor de pallets " + contexts[i]);
      terms.push("venda de paletes " + contexts[i]);
    }

    if (palletRegionContextMap[slugKey]) {
      var region = palletRegionContextMap[slugKey];
      terms.push("paletes em " + region);
      terms.push("pallets em " + region);
      terms.push("fornecedor de paletes " + region);
      terms.push("fornecedor de pallets " + region);
    }

    return mergeUniqueTerms([], terms);
  }

  function buildUserProvidedHighImpressionTerms(slug) {
    var slugKey = String(slug || "").toLowerCase();
    if (
      !isPalletSeoSlug(slugKey) &&
      slugKey !== "chapatex" &&
      slugKey !== "porta-paletes-e-estruturas-de-armazenagem"
    ) {
      return [];
    }

    var terms = [];
    for (var i = 0; i < userProvidedHighImpressionTerms.length; i += 1) {
      var phrase = normalizeSpaces(userProvidedHighImpressionTerms[i]);
      if (!phrase) continue;

      terms.push(phrase);

      var plain = normalizeSpaces(removeDiacritics(phrase));
      if (plain && plain.toLowerCase() !== phrase.toLowerCase()) {
        terms.push(plain);
      }

      terms.push("grupo megabox " + phrase);
      terms.push(phrase + " grupo megabox");

      if (plain && plain.toLowerCase() !== phrase.toLowerCase()) {
        terms.push("grupo megabox " + plain);
        terms.push(plain + " grupo megabox");
      }
    }

    return mergeUniqueTerms([], terms);
  }

  function buildUniversalPalletSearchTerms(slug) {
    var terms = [];
    var contexts = palletContextPhrasesFromSlug(slug);

    for (var i = 0; i < universalPalletSpellings.length; i += 1) {
      var spelling = universalPalletSpellings[i];
      terms.push(spelling);

      for (var c = 0; c < contexts.length; c += 1) {
        terms.push(spelling + " " + contexts[c]);
      }

      for (var p = 0; p < universalPalletIntentPrefixes.length; p += 1) {
        var prefix = universalPalletIntentPrefixes[p];
        terms.push(prefix + spelling);

        for (var cx = 0; cx < contexts.length; cx += 1) {
          terms.push(prefix + spelling + " " + contexts[cx]);
        }
      }

      for (var s = 0; s < universalPalletIntentSuffixes.length; s += 1) {
        var suffix = universalPalletIntentSuffixes[s];
        if (!suffix) continue;
        terms.push(spelling + suffix);

        for (var cy = 0; cy < contexts.length; cy += 1) {
          terms.push(spelling + " " + contexts[cy] + suffix);
        }
      }
    }

    return mergeUniqueTerms([], terms);
  }

  function appendSearchIntentSchema(slug, terms) {
    if (!terms || !terms.length) return;
    var id = "runtime-seo-search-intent-" + slug;
    if (document.getElementById(id)) return;

    var canonical = document.querySelector('link[rel="canonical"]');
    var pageUrl =
      (canonical && canonical.getAttribute("href")) || (window.location.origin + window.location.pathname);

    var script = document.createElement("script");
    script.id = id;
    script.type = "application/ld+json";
    script.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: document.title || "",
      url: pageUrl,
      keywords: terms.join(", "),
      about: terms.slice(0, 80).map(function (term) {
        return { "@type": "Thing", name: term };
      })
    });
    document.head.appendChild(script);
  }

  function applySearchIntentSeo(slug) {
    var slugKey = String(slug || "").toLowerCase();
    var cfg = runtimeSeoSearchSections[slug] || runtimeSeoSearchSections[slugKey];
    var terms = [];

    if (cfg) {
      terms = flattenSearchTerms(cfg);
    }

    terms = mergeUniqueTerms(terms, buildUserProvidedHighImpressionTerms(slugKey));
    terms = mergeUniqueTerms(terms, buildBrandSearchTerms(slugKey));
    terms = mergeUniqueTerms(terms, buildPalletHighImpressionTerms(slugKey));

    if (isPalletSeoSlug(slugKey)) {
      terms = mergeUniqueTerms(terms, buildUniversalPalletSearchTerms(slugKey));
    }
    terms = mergeUniqueTerms(terms, buildOtherProductSearchTerms(slugKey));

    if (terms.length > 420) {
      terms = terms.slice(0, 420);
    }

    if (!terms.length && !cfg) return;
    if (terms.length) {
      setMetaByName("keywords", terms.join(", "));
      appendSearchIntentSchema(slugKey || slug, terms);
    }

    if (cfg && cfg.faq && cfg.faq.length) {
      appendFaqSchema(slugKey || slug, cfg.faq);
    }
  }

  function removeVisualSearchIntentCards() {
    var slug = getSlug();
    if (slug !== "paletes") return;

    var sections = document.querySelectorAll("main section");
    for (var i = 0; i < sections.length; i += 1) {
      var text = normalizeContentText(sections[i].textContent || "");
      if (
        text.indexOf("buscas mais frequentes sobre paletes e pallets") !== -1 ||
        text.indexOf("perguntas frequentes de busca") !== -1 ||
        text.indexOf("grafias e termos base") !== -1
      ) {
        sections[i].parentNode.removeChild(sections[i]);
      }
    }

    var runtimeBlocks = document.querySelectorAll('[data-runtime-search-intent="true"]');
    for (var j = 0; j < runtimeBlocks.length; j += 1) {
      if (runtimeBlocks[j] && runtimeBlocks[j].parentNode) {
        runtimeBlocks[j].parentNode.removeChild(runtimeBlocks[j]);
      }
    }
  }

  function applyFilmeStretchPageContent() {
    if (getSlug() !== "filme-stretch") return;

    var main = document.querySelector("main");
    if (!main) return;

    var hero = main.querySelector("section.hero-full");
    if (hero) {
      hero.id = "filme-stretch-hero";

      var heroTitle = hero.querySelector("h1");
      if (heroTitle) {
        heroTitle.textContent = "Filme Stretch";
      }

      var heroIntro = null;
      var heroParagraphs = hero.querySelectorAll("p");
      for (var i = 0; i < heroParagraphs.length; i += 1) {
        var cls = heroParagraphs[i].className || "";
        if (cls.indexOf("text-white/80") !== -1) {
          heroIntro = heroParagraphs[i];
          break;
        }
      }
      if (heroIntro) {
        heroIntro.textContent =
          "Solução econômica para empacotamento manual e automático, com proteção contra violação, poeira e umidade no transporte e na estocagem.";
      }

      var badgeTexts = [
        "Proteção da carga contra violação, poeira e umidade",
        "Filme atóxico para embalar diferentes tipos de produtos",
        "Disponível em várias espessuras para aplicação manual ou automática"
      ];
      var badgeParagraphs = hero.querySelectorAll("article p");
      for (var j = 0; j < badgeParagraphs.length && j < badgeTexts.length; j += 1) {
        badgeParagraphs[j].textContent = badgeTexts[j];
      }
    }

    var ctaSection = null;
    var sections = main.querySelectorAll("section");
    for (var s = 0; s < sections.length; s += 1) {
      var sectionText = normalizeContentText(sections[s].textContent || "");
      if (sectionText.indexOf("solicite sua cotacao") !== -1) {
        ctaSection = sections[s];
        break;
      }
    }

    for (var k = sections.length - 1; k >= 0; k -= 1) {
      var section = sections[k];
      if (section === hero || section === ctaSection) continue;
      if (section.parentNode) {
        section.parentNode.removeChild(section);
      }
    }

    var previousOverview = document.getElementById("filme-stretch-visao-geral");
    if (previousOverview && previousOverview.parentNode) {
      previousOverview.parentNode.removeChild(previousOverview);
    }

    var overviewSection = document.createElement("section");
    overviewSection.id = "filme-stretch-visao-geral";
    overviewSection.className = "pb-12 sm:pb-14 md:pb-16";

    var wrapper = document.createElement("div");
    wrapper.className = "mx-auto max-w-6xl px-4 sm:px-6";

    var panel = document.createElement("div");
    panel.className = "rounded-[var(--ui-radius-panel)] border border-white/60 bg-white/90 p-[var(--ui-space-4)] shadow-[var(--ui-shadow-panel)] sm:p-8";

    var heading = document.createElement("h2");
    heading.className = "font-display text-2xl text-[#1d1824] sm:text-3xl";
    heading.textContent = "Visão geral";

    var article = document.createElement("article");
    article.className = "mt-6 rounded-[var(--ui-radius-card)] border border-[#730790]/15 bg-white/85 p-4 shadow-[var(--ui-shadow-card)] sm:p-6";

    var grid = document.createElement("div");
    grid.className = "grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-start";

    var textCol = document.createElement("div");
    textCol.className = "min-w-0 space-y-4";

    var textTitle = document.createElement("h3");
    textTitle.className = "text-lg font-semibold text-[#2b2334] sm:text-xl";
    textTitle.textContent = "Filme Stretch";

    var textBody = document.createElement("p");
    textBody.className = "text-sm leading-relaxed text-[#5f5668] sm:text-base";
    textBody.textContent =
      "O filme stretch representa uma solução econômica para embalagem, garantindo a retenção e a integridade dos produtos do ponto de partida ao destino, e também durante a estocagem. Garante proteção da carga contra violação, poeira e umidade. Outro aspecto da bobina de filme stretch é que este material é um produto atóxico, o que possibilita a embalagem de todos os tipos de produtos, inclusive alimentos, sem alterar as características do que está embalado. Trabalhamos com várias espessuras e produtos para empacotamento manual ou automático.";

    textCol.appendChild(textTitle);
    textCol.appendChild(textBody);

    var mediaCol = document.createElement("div");
    mediaCol.className = "min-w-0";

    var filmeStretchImages = [
      {
        src: "/imagens_megabox/filmestretch.png",
        alt: "Filme Stretch para embalagem industrial"
      }
    ];

    var mediaWrap = document.createElement("div");
    mediaWrap.className = "relative overflow-hidden rounded-[var(--ui-radius-card)] border border-dashed border-[#730790]/25 bg-[#f7ecfb]/25";
    mediaWrap.style.aspectRatio = "4 / 3";

    var image = document.createElement("img");
    image.alt = filmeStretchImages[0].alt;
    image.loading = "lazy";
    image.decoding = "async";
    image.className = "h-full w-full object-cover";
    image.src = filmeStretchImages[0].src;

    mediaWrap.appendChild(image);
    mediaCol.appendChild(mediaWrap);

    if (filmeStretchImages.length > 1) {
      var thumbsWrap = document.createElement("div");
      thumbsWrap.className = "mt-3 grid grid-cols-3 gap-2";

      var thumbButtons = [];

      function setActiveThumb(index) {
        for (var b = 0; b < thumbButtons.length; b += 1) {
          var btn = thumbButtons[b];
          if (b === index) {
            btn.style.borderColor = "#730790";
            btn.style.boxShadow = "0 0 0 2px rgba(115, 7, 144, 0.18)";
          } else {
            btn.style.borderColor = "rgba(115, 7, 144, 0.2)";
            btn.style.boxShadow = "none";
          }
        }
      }

      for (var t = 0; t < filmeStretchImages.length; t += 1) {
        var thumbButton = document.createElement("button");
        thumbButton.type = "button";
        thumbButton.className = "relative overflow-hidden rounded-lg border bg-white/85";
        thumbButton.style.borderColor = "rgba(115, 7, 144, 0.2)";
        thumbButton.style.padding = "2px";
        thumbButton.style.cursor = "pointer";
        thumbButton.setAttribute("aria-label", "Ver imagem " + (t + 1) + " do Filme Stretch");

        var thumbImage = document.createElement("img");
        thumbImage.alt = filmeStretchImages[t].alt;
        thumbImage.loading = "lazy";
        thumbImage.decoding = "async";
        thumbImage.className = "h-14 w-full object-cover sm:h-16";
        thumbImage.src = filmeStretchImages[t].src;

        thumbButton.appendChild(thumbImage);

        thumbButton.addEventListener(
          "click",
          (function (item, index) {
            return function () {
              image.src = item.src;
              image.alt = item.alt;
              setActiveThumb(index);
            };
          })(filmeStretchImages[t], t)
        );

        thumbButtons.push(thumbButton);
        thumbsWrap.appendChild(thumbButton);
      }

      setActiveThumb(0);
      mediaCol.appendChild(thumbsWrap);
    }

    grid.appendChild(textCol);
    grid.appendChild(mediaCol);
    article.appendChild(grid);

    panel.appendChild(heading);
    panel.appendChild(article);
    wrapper.appendChild(panel);
    overviewSection.appendChild(wrapper);

    if (ctaSection && ctaSection.parentNode) {
      ctaSection.parentNode.insertBefore(overviewSection, ctaSection);
    } else {
      main.appendChild(overviewSection);
    }

    var whatsappLinks = main.querySelectorAll('a[href*="wa.me/5562993837165"]');
    for (var w = 0; w < whatsappLinks.length; w += 1) {
      whatsappLinks[w].setAttribute(
        "href",
        "https://wa.me/5562993837165?text=Ol%C3%A1%21+Quero+solicitar+cota%C3%A7%C3%A3o+de+Filme+Stretch."
      );
    }
  }

  var outrosProdutosImageMap = {
    chapatex: {
      to: "/imagens_megabox/chapatex-hero.png",
      from: ["/imagens_megabox/chapatex.png", "/imagens_megabox/chapatex.webp"]
    },
    "filme-stretch": {
      to: "/imagens_megabox/filmestretch-hero.png",
      from: [
        "/imagens_megabox/filmestretch.png",
        "/imagens_megabox/film_stretch.webp",
        "/imagens_megabox/film_stretch-2.png",
        "/imagens_megabox/chapatex-hero.png",
        "/imagens_megabox/solucoes-completas.png",
        "/imagens_megabox/galpao_logistica.webp"
      ]
    },
    "papelao-para-embalagens": {
      to: "/imagens_megabox/papelao-hero.png",
      from: ["/imagens_megabox/solucoes-completas.png", "/imagens_megabox/galpao_logistica.webp"]
    },
    "porta-paletes-e-estruturas-de-armazenagem": {
      to: "/imagens_megabox/portapaletes-hero.jpg",
      from: ["/imagens_megabox/galpao_logistica.webp"]
    },
    "sistema-drive-in": {
      to: "/imagens_megabox/drivein-hero.png",
      from: ["/imagens_megabox/galpao_logistica.webp"]
    },
    "racks-metalicos-industriais": {
      to: "/imagens_megabox/racksmetalicos-hero.png",
      from: ["/imagens_megabox/hero-2.png", "/imagens_megabox/palete_metal.png"]
    },
    "estrados-metalicos": {
      to: "/imagens_megabox/estradometalico-hero.png",
      from: ["/imagens_megabox/hero-2.png", "/imagens_megabox/palete_metal.png"]
    },
    "gaiola-aramada": {
      to: "/imagens_megabox/gaiolaaramada-hero.png",
      from: ["/imagens_megabox/galpao_logistica.webp", "/imagens_megabox/solucoes-completas.png"]
    },
    "caixa-plastica-hortifruti": {
      to: "/imagens_megabox/caixa-plastica-hortifruti-hero.png",
      from: ["/imagens_megabox/galpao_logistica.webp", "/imagens_megabox/solucoes-completas.png"]
    },
    "caixas-plasticas-e-bin-industriais": {
      to: "/imagens_megabox/caixas-plasticas-e-bin-industriais-hero.png",
      from: ["/imagens_megabox/palete-pbr-plastico.png"]
    },
    "caixa-palete": {
      to: "/imagens_megabox/caixapalete-hero.png",
      from: ["/imagens_megabox/palete-pbr-plastico.png"]
    }
  };

  var woodPageImageMap = {
    "palete-desquinado": {
      hero: "/imagens_megabox/desquinado-hero.png",
      detail: "/imagens_megabox/desquinado1.png",
      detailAliases: [
        "/imagens_megabox/palete-desquinado.png",
        "/imagens_megabox/palete_madeira.png"
      ]
    },
    "palete-chanfrado": {
      hero: "/imagens_megabox/hero-paletechanfrado.png",
      detail: "/imagens_megabox/palete-chanfrado.png"
    }
  };

  function listHasValue(list, value) {
    if (!list || !list.length || !value) return false;
    for (var i = 0; i < list.length; i += 1) {
      if (list[i] === value) return true;
    }
    return false;
  }

  function applyWoodPageImages() {
    var slug = getSlug();
    var cfg = woodPageImageMap[slug];
    if (!cfg) return;

    var links = document.querySelectorAll('link[as="image"][href]');
    for (var i = 0; i < links.length; i += 1) {
      var href = links[i].getAttribute("href") || "";
      if (href.indexOf("/imagens_megabox/") !== 0) continue;
      if (href.indexOf("/idiomas/") !== -1) continue;
      if (href.toLowerCase().indexOf("logo") !== -1) continue;
      if (href.indexOf("/palete_madeira.png") !== -1 || href.indexOf("/hero-") !== -1) {
        links[i].setAttribute("href", cfg.hero);
      }
    }

    var images = document.querySelectorAll('main img[src^="/imagens_megabox/"]');
    for (var j = 0; j < images.length; j += 1) {
      var src = images[j].getAttribute("src") || "";
      if (src.indexOf("/idiomas/") !== -1) continue;
      if (src.toLowerCase().indexOf("logo") !== -1) continue;
      var inHero = false;
      if (images[j].closest) {
        inHero = !!images[j].closest("section.hero-full");
      }

      if (inHero) {
        images[j].setAttribute("src", cfg.hero);
        if (images[j].getAttribute("srcset")) {
          images[j].removeAttribute("srcset");
        }
        continue;
      }

      if (listHasValue(cfg.detailAliases, src) || src.indexOf("/palete_madeira.png") !== -1) {
        images[j].setAttribute("src", cfg.detail);
        if (images[j].getAttribute("srcset")) {
          images[j].removeAttribute("srcset");
        }
      }
    }

    var heroImg = document.querySelector('main section.hero-full img[src^="/imagens_megabox/"]');
    if (heroImg) {
      heroImg.setAttribute("src", cfg.hero);
      if (heroImg.getAttribute("srcset")) {
        heroImg.removeAttribute("srcset");
      }
    }
  }

  function applyOutrosProdutosImages() {
    var slug = getSlug();
    var cfg = outrosProdutosImageMap[slug];
    if (!cfg || !cfg.to) return;

    var links = document.querySelectorAll('link[as="image"][href]');
    for (var i = 0; i < links.length; i += 1) {
      var href = links[i].getAttribute("href") || "";
      if (href.indexOf("/imagens_megabox/") !== 0) continue;
      if (href.indexOf("/idiomas/") !== -1) continue;
      if (href.toLowerCase().indexOf("logo") !== -1) continue;
      links[i].setAttribute("href", cfg.to);
    }

    var heroImg = document.querySelector('main section.hero-full img[src^="/imagens_megabox/"]');
    if (heroImg) {
      heroImg.setAttribute("src", cfg.to);
      if (heroImg.getAttribute("srcset")) {
        heroImg.removeAttribute("srcset");
      }
    }
  }

  function syncOutrosProdutosOverviewImageWithHero() {
    var slug = getSlug();
    var cfg = outrosProdutosImageMap[slug];
    if (!cfg) return;
    if (slug === "filme-stretch") return;

    var heroImg = document.querySelector('main section.hero-full img[src^="/imagens_megabox/"]');
    if (!heroImg) return;

    var heroSrc = cfg.to;
    if (!heroSrc) return;
    heroImg.setAttribute("src", heroSrc);
    if (heroImg.getAttribute("srcset")) {
      heroImg.removeAttribute("srcset");
    }

    var sections = document.querySelectorAll("main section");
    for (var i = 0; i < sections.length; i += 1) {
      var text = normalizeContentText(sections[i].textContent || "");
      if (text.indexOf("visao geral") === -1) continue;

      var imgs = sections[i].querySelectorAll('img[src^="/imagens_megabox/"]');
      for (var j = 0; j < imgs.length; j += 1) {
        var src = imgs[j].getAttribute("src") || "";
        if (src.indexOf("/idiomas/") !== -1) continue;
        if (src.toLowerCase().indexOf("logo") !== -1) continue;
        imgs[j].setAttribute("src", heroSrc);
        if (imgs[j].getAttribute("srcset")) {
          imgs[j].removeAttribute("srcset");
        }
      }
      break;
    }
  }

  var quemSomosResizeBound = false;

  function syncQuemSomosImageHeights() {
    if (getSlug() !== "quem-somos") return;

    var isDesktop = window.matchMedia
      ? window.matchMedia("(min-width: 1024px)").matches
      : window.innerWidth >= 1024;

    var sectionIds = [
      "quem-e-o-grupo-megabox",
      "diferenciais-e-compromisso-com-o-cliente",
      "credibilidade-e-resultados-comprovados"
    ];

    for (var i = 0; i < sectionIds.length; i += 1) {
      var section = document.getElementById(sectionIds[i]);
      if (!section) continue;

      var grid = section.querySelector("div.grid");
      if (!grid) continue;

      var imageCard = null;
      var children = grid.children || [];
      for (var j = 0; j < children.length; j += 1) {
        var candidate = children[j];
        if (!candidate || !candidate.querySelector) continue;
        if (candidate.querySelector('img[src^="/imagens_megabox/"]')) {
          imageCard = candidate;
          break;
        }
      }
      if (!imageCard) continue;

      var mediaWrap = imageCard.querySelector("div.relative");

      if (isDesktop) {
        grid.style.alignItems = "stretch";
        imageCard.style.height = "100%";
        if (mediaWrap) {
          mediaWrap.style.height = "100%";
          mediaWrap.style.minHeight = "320px";
          mediaWrap.style.aspectRatio = "auto";
        }
      } else {
        grid.style.alignItems = "";
        imageCard.style.height = "";
        if (mediaWrap) {
          mediaWrap.style.height = "";
          mediaWrap.style.minHeight = "";
          mediaWrap.style.aspectRatio = "";
        }
      }
    }
  }

  function bindQuemSomosHeightSync() {
    if (getSlug() !== "quem-somos") return;
    if (quemSomosResizeBound) return;
    quemSomosResizeBound = true;

    window.addEventListener("resize", function () {
      window.setTimeout(syncQuemSomosImageHeights, 60);
    });
  }

  var heroBadgeFixBound = false;

  function isHeroInfoCard(el) {
    if (!el || !el.className || typeof el.className !== "string") return false;
    return el.className.indexOf("border-white/30") !== -1 && el.className.indexOf("bg-black/25") !== -1;
  }

  function adjustHeroInfoCards() {
    var heroes = document.querySelectorAll("main section.hero-full");
    if (!heroes || !heroes.length) return;

    for (var i = 0; i < heroes.length; i += 1) {
      var cards = heroes[i].querySelectorAll("article");
      for (var j = 0; j < cards.length; j += 1) {
        var card = cards[j];
        if (!isHeroInfoCard(card)) continue;

        card.classList.remove("w-full");
        card.style.display = "inline-flex";
        card.style.width = "auto";
        card.style.maxWidth = "100%";
        card.style.flex = "0 0 auto";
        card.style.marginLeft = "";
        card.style.marginRight = "";
        card.style.alignSelf = "";

        var text = card.querySelector("p");
        if (text) {
          text.classList.remove("whitespace-nowrap");
          text.style.whiteSpace = window.innerWidth < 640 ? "normal" : "nowrap";
        }

        var wrap = card.parentElement;
        if (wrap && wrap.className && wrap.className.indexOf("flex-wrap") !== -1) {
          wrap.classList.remove("justify-end", "sm:justify-end", "md:justify-end", "lg:justify-end");
          wrap.style.setProperty("justify-content", "center", "important");
          wrap.style.removeProperty("text-align");
        }
      }
    }
  }

  function bindHeroInfoCardFix() {
    if (heroBadgeFixBound) return;
    heroBadgeFixBound = true;
    window.addEventListener("resize", function () {
      window.setTimeout(adjustHeroInfoCards, 60);
    });
  }

  function ensureFilmeStretchInOutrosProdutosDropdown() {
    var triggers = document.querySelectorAll('a[href="/produtos-e-servicos/"], a[href="/catalogo/"]');
    for (var i = 0; i < triggers.length; i += 1) {
      var wrapper = triggers[i].parentElement;
      if (!wrapper) continue;

      var links = wrapper.querySelectorAll('a[href]');
      var chapatexLink = null;
      var hasFilmeStretch = false;
      for (var j = 0; j < links.length; j += 1) {
        var href = links[j].getAttribute("href") || "";
        if (href === "/filme-stretch/" || href.indexOf("/filme-stretch/") === 0) {
          hasFilmeStretch = true;
        }
        if (href === "/chapatex/" || href.indexOf("/chapatex/") === 0) {
          chapatexLink = links[j];
        }
      }

      if (hasFilmeStretch || !chapatexLink || !chapatexLink.parentNode) continue;

      var filmLink = chapatexLink.cloneNode(true);
      filmLink.setAttribute("href", "/filme-stretch/");
      filmLink.textContent = "Filme Stretch";
      filmLink.setAttribute("data-runtime-filme-stretch", "true");

      if (chapatexLink.nextSibling) {
        chapatexLink.parentNode.insertBefore(filmLink, chapatexLink.nextSibling);
      } else {
        chapatexLink.parentNode.appendChild(filmLink);
      }
    }
  }

  function fixProdutosEServicosLabel() {
    var links = document.querySelectorAll('a[href="/catalogo/"]');
    if (!links || !links.length) return;

    for (var i = 0; i < links.length; i += 1) {
      var link = links[i];
      var labelTarget = link.querySelector("span") || link;
      var rawText = labelTarget.textContent || "";
      var text = rawText.replace(/\s+/g, " ").trim();
      if (!text) continue;
      if (text === "Produtos e Serviços") continue;

      if (
        /^Produtos e Servi/i.test(text) &&
        text.indexOf("Produtos e Serviços") === -1
      ) {
        labelTarget.textContent = "Produtos e Serviços";
      }
    }
  }

  function findInsertTarget(main) {
    var allSections = main.querySelectorAll("section");

    for (var i = 0; i < allSections.length; i += 1) {
      var overviewText = normalizeContentText(allSections[i].textContent || "");
      if (overviewText.indexOf("visao geral") !== -1) {
        return { parent: allSections[i].parentNode, before: allSections[i].nextSibling || null };
      }
    }

    for (var i = 0; i < allSections.length; i += 1) {
      var text = (allSections[i].textContent || "").toLowerCase();
      if (text.indexOf("solicite sua cot") !== -1) {
        return { parent: allSections[i].parentNode, before: allSections[i] };
      }
    }
    return { parent: main, before: null };
  }

  function insertSection() {
    var slug = getSlug();
    var woodPrefix = woodPageToPrefix[slug];
    var genericCfg = genericPageMedia[slug];
    if (!woodPrefix && !genericCfg) return;

    var main = document.querySelector("main");
    if (!main) return;

    if (woodPrefix) {
      if (document.querySelector('[data-product-gallery-runtime="true"]')) return;
      var target = findInsertTarget(main);
      if (!target || !target.parent) return;

      var block = buildWoodSection(slug, woodPrefix);
      if (target.before) {
        target.parent.insertBefore(block, target.before);
      } else {
        target.parent.appendChild(block);
      }
      return;
    }

    if (genericOverviewMediaSlugs[slug]) {
      if (document.querySelector('[data-generic-media-runtime="true"]')) return;
      removeGenericImagePanelFromDetails(main);
      if (injectGenericMediaIntoOverview(genericCfg, main)) return;
    }

    if (document.querySelector('[data-product-gallery-runtime="true"]')) return;
    var target = findInsertTarget(main);
    if (!target || !target.parent) return;

    var block = buildGenericSection(genericCfg);

    if (target.before) {
      target.parent.insertBefore(block, target.before);
    } else {
      target.parent.appendChild(block);
    }
  }

  function schedule() {
    var slug = getSlug();
    window.setTimeout(insertSection, 0);
    window.setTimeout(insertSection, 900);
    window.setTimeout(insertSection, 2000);
    window.setTimeout(syncQuemSomosImageHeights, 0);
    window.setTimeout(syncQuemSomosImageHeights, 900);
    window.setTimeout(syncQuemSomosImageHeights, 2000);
    window.setTimeout(bindQuemSomosHeightSync, 0);
    window.setTimeout(adjustHeroInfoCards, 0);
    window.setTimeout(adjustHeroInfoCards, 900);
    window.setTimeout(adjustHeroInfoCards, 2000);
    window.setTimeout(bindHeroInfoCardFix, 0);
    window.setTimeout(applyFilmeStretchPageContent, 0);
    window.setTimeout(applyFilmeStretchPageContent, 900);
    window.setTimeout(applyFilmeStretchPageContent, 2000);
    window.setTimeout(applyWoodPageImages, 0);
    window.setTimeout(applyWoodPageImages, 900);
    window.setTimeout(applyWoodPageImages, 2000);
    window.setTimeout(applyOutrosProdutosImages, 0);
    window.setTimeout(applyOutrosProdutosImages, 900);
    window.setTimeout(applyOutrosProdutosImages, 2000);
    window.setTimeout(syncOutrosProdutosOverviewImageWithHero, 60);
    window.setTimeout(syncOutrosProdutosOverviewImageWithHero, 960);
    window.setTimeout(syncOutrosProdutosOverviewImageWithHero, 2060);
    window.setTimeout(removeVisualSearchIntentCards, 0);
    window.setTimeout(removeVisualSearchIntentCards, 900);
    window.setTimeout(removeVisualSearchIntentCards, 2000);
    window.setTimeout(function () {
      applySearchIntentSeo(slug);
    }, 0);
    window.setTimeout(function () {
      applySearchIntentSeo(slug);
    }, 900);
    window.setTimeout(function () {
      applySearchIntentSeo(slug);
    }, 2000);
    window.setTimeout(function () {
      applyRuntimeSeoMeta(slug);
    }, 0);
    window.setTimeout(function () {
      applyRuntimeSeoMeta(slug);
    }, 900);
    window.setTimeout(enhancePalletHeaderDropdown, 0);
    window.setTimeout(enhancePalletHeaderDropdown, 900);
    window.setTimeout(enhancePalletHeaderDropdown, 2000);
    window.setTimeout(ensureFilmeStretchInOutrosProdutosDropdown, 0);
    window.setTimeout(ensureFilmeStretchInOutrosProdutosDropdown, 900);
    window.setTimeout(ensureFilmeStretchInOutrosProdutosDropdown, 2000);
    window.setTimeout(ensureFilmeStretchInOutrosProdutosDropdown, 3500);
    window.setTimeout(ensureFilmeStretchInOutrosProdutosDropdown, 6000);
    window.setTimeout(fixProdutosEServicosLabel, 0);
    window.setTimeout(fixProdutosEServicosLabel, 900);
    window.setTimeout(fixProdutosEServicosLabel, 2000);
    window.setTimeout(fixProdutosEServicosLabel, 3500);
    window.setTimeout(fixProdutosEServicosLabel, 6000);
  }

  var runtimeStarted = false;
  function scheduleAfterLoad() {
    if (runtimeStarted) return;
    runtimeStarted = true;

    window.requestAnimationFrame(function () {
      window.setTimeout(schedule, 120);
    });
  }

  if (document.readyState === "complete") {
    scheduleAfterLoad();
  } else {
    window.addEventListener("load", scheduleAfterLoad, { once: true });
  }
})();




