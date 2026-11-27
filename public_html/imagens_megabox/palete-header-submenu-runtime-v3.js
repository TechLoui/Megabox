(function () {
  var twoEntryItems = [
    { label: "Barrotes s/ Reforço c/ Abas", href: "/palete-duas-entradas/?modelo=barrotes-s-reforco-c-abas" },
    { label: "Barrotes Dupla Face", href: "/palete-duas-entradas/?modelo=barrotes-dupla-face" },
    { label: "Barrotes c/ Reforço", href: "/palete-duas-entradas/?modelo=barrotes-c-reforco" },
    { label: "Barrotes s/ Reforço", href: "/palete-duas-entradas/?modelo=barrotes-s-reforco" },
    { label: "Barrotes c/ Reforço e c/ Abas", href: "/palete-duas-entradas/?modelo=barrotes-c-reforco-e-c-abas" },
    { label: "Barrotes Dupla Face e c/ Abas", href: "/palete-duas-entradas/?modelo=barrotes-dupla-face-e-c-abas" },
    { label: "4 Barrotes sem Reforço", href: "/palete-duas-entradas/?modelo=4-barrotes-sem-reforco" },
    { label: "4 Barrotes com Reforço", href: "/palete-duas-entradas/?modelo=4-barrotes-com-reforco" }
  ];

  var fourEntryItems = [
    { label: "Com 16 Tocos", href: "/palete-quatro-entradas/?modelo=com-16-tocos" },
    { label: "Barrotes c/ Reforço c/ Abas", href: "/palete-quatro-entradas/?modelo=barrotes-c-reforco-c-abas" },
    { label: "Barrotes s/ Reforço c/ Abas", href: "/palete-quatro-entradas/?modelo=barrotes-s-reforco-c-abas" },
    { label: "Barrotes c/ Reforço", href: "/palete-quatro-entradas/?modelo=barrotes-c-reforco" },
    { label: "Barrotes s/ Reforço", href: "/palete-quatro-entradas/?modelo=barrotes-s-reforco" },
    { label: "Com Abas", href: "/palete-quatro-entradas/?modelo=com-abas" },
    { label: "Com Reforço", href: "/palete-quatro-entradas/?modelo=com-reforco" },
    { label: "Básico", href: "/palete-quatro-entradas/?modelo=basico" }
  ];

  var finishItems = [
    { label: "Palete Desquinado", href: "/palete-desquinado/" },
    { label: "Palete Abaulado", href: "/palete-abaulado/" },
    { label: "Palete Chanfrado", href: "/palete-chanfrado/" }
  ];

  var regionItems = [
    { label: "Sudeste", href: "/paletes-sudeste/" },
    { label: "Sul", href: "/paletes-sul/" },
    { label: "Nordeste", href: "/paletes-nordeste/" },
    { label: "Norte", href: "/paletes-norte/" },
    { label: "Centro-Oeste", href: "/paletes-centro-oeste/" }
  ];

  var outrosProdutosItems = [
    { label: "Chapatex e Separadores Logísticos", href: "/chapatex/" },
    { label: "Filme Stretch", href: "/filme-stretch/" },
    { label: "Papelão para Embalagens Industriais", href: "/papelao-para-embalagens/" },
    { label: "Porta-paletes e Estruturas de Armazenagem", href: "/porta-paletes-e-estruturas-de-armazenagem/" },
    { label: "Sistema Drive In", href: "/sistema-drive-in/" },
    { label: "Racks Metálicos Industriais", href: "/racks-metalicos-industriais/" },
    { label: "Gaiola Aramada para Armazenagem", href: "/gaiola-aramada/" },
    { label: "Caixas Plásticas e Bin Industriais", href: "/caixas-plasticas-e-bin-industriais/" },
    { label: "Caixa Plástica para Hortifrúti", href: "/caixa-plastica-hortifruti/" },
    { label: "Caixa Palete (Container Logístico)", href: "/caixa-palete/" },
    { label: "Estrados Metálicos / Estrado de Metal", href: "/estrados-metalicos/" }
  ];

  var categories = {
    madeira: {
      title: "Paletes de Madeira",
      items: [
        { label: "Palete PBR (madeira)", href: "/palete-pbr/" },
        { label: "Palete Novo (primeiro uso)", href: "/palete-novo/" },
        { label: "Palete Semi-novo (selecionado)", href: "/palete-seminovo/" },
        { label: "Palete Usado / Retornável", href: "/palete-retornavel/" },
        { label: "Palete Econômico / Descartável", href: "/palete-economico/" },
        { label: "Palete One Way (uso único)", href: "/palete-one-way/" },
        { label: "Palete Tratado HT (ISPM 15)", href: "/palete-tratado-ht/" },
        { label: "Palete Reciclado e Reformado", href: "/palete-reciclado-reformado/" },
        { label: "Palete Face Simples (uma face)", href: "/palete-face-simples/" },
        { label: "Palete Duas Entradas", href: "/palete-duas-entradas/", children: twoEntryItems },
        { label: "Palete Quatro Entradas", href: "/palete-quatro-entradas/", children: fourEntryItems },
        { label: "Acabamentos", href: "/paletes-de-madeira/", children: finishItems },
        { label: "Palete Madeira Bruta", href: "/palete-madeira-bruta/" },
        { label: "Palete Europeu (EUR)", href: "/palete-europeu/" },
        { label: "Palete de Madeira de Eucalipto", href: "/palete-de-madeira-eucalipto/" },
        { label: "Palete de Madeira de Pinus", href: "/palete-de-madeira-de-pinus/" },
        { label: "Palete de Madeira de Lei Dura Nobre", href: "/palete-de-madeira-de-lei-dura-nobre/" }
      ]
    },
    plastico: {
      title: "Paletes de Plástico",
      items: [
        { label: "Palete de Plástico Novo", href: "/palete-de-plastico-novo/" },
        { label: "Palete de Plástico Semi-novo", href: "/palete-de-plastico-semi-novo/" },
        { label: "Palete de Plástico Usado", href: "/palete-de-plastico-usado/" },
        { label: "Palete Monobloco", href: "/palete-monobloco/" },
        { label: "Palete Injetado", href: "/palete-injetado/" },
        { label: "Palete de Polietileno (PE)", href: "/palete-de-polietileno-pe/" },
        { label: "Palete de PVC", href: "/palete-de-pvc/" },
        { label: "Palete de Madeira Plástica", href: "/palete-de-madeira-plastica/" }
      ]
    },
    metal: {
      title: "Paletes de Metal",
      items: [
        { label: "Palete de Aço", href: "/palete-de-aco/" },
        { label: "Palete de Ferro", href: "/palete-de-ferro/" },
        { label: "Palete de Alumínio", href: "/palete-de-aluminio/" }
      ]
    }
  };

  function pathnameCategory() {
    var path = (window.location.pathname || "").toLowerCase();

    if (
      path.indexOf("/paletes-de-metal/") === 0 ||
      path.indexOf("/palete-de-aco/") === 0 ||
      path.indexOf("/palete-de-ferro/") === 0 ||
      path.indexOf("/palete-de-aluminio/") === 0
    ) {
      return "metal";
    }

    if (
      path.indexOf("/paletes-de-plastico/") === 0 ||
      path.indexOf("/palete-de-plastico-novo/") === 0 ||
      path.indexOf("/palete-de-plastico-semi-novo/") === 0 ||
      path.indexOf("/palete-de-plastico-usado/") === 0 ||
      path.indexOf("/palete-monobloco/") === 0 ||
      path.indexOf("/palete-injetado/") === 0 ||
      path.indexOf("/palete-de-polietileno-pe/") === 0 ||
      path.indexOf("/palete-de-pvc/") === 0 ||
      path.indexOf("/palete-de-madeira-plastica/") === 0
    ) {
      return "plastico";
    }

    return "madeira";
  }

  function getPalletMenuBlocks() {
    var results = [];
    var woodCategoryAnchors = document.querySelectorAll('nav a[href="/paletes-de-madeira/"]');

    for (var i = 0; i < woodCategoryAnchors.length; i += 1) {
      var leftColumn = woodCategoryAnchors[i].parentElement;
      if (!leftColumn) continue;

      if (!leftColumn.querySelector('a[href="/paletes-de-plastico/"]')) continue;
      if (!leftColumn.querySelector('a[href="/paletes-de-metal/"]')) continue;

      var grid = leftColumn.parentElement;
      if (!grid || !grid.children || grid.children.length < 2) continue;

      var rightPanel = grid.children[1];
      if (!rightPanel) continue;

      results.push({
        grid: grid,
        leftColumn: leftColumn,
        rightPanel: rightPanel
      });
    }

    return results;
  }

  function styleCategoryAnchor(anchor, isActive) {
    if (!anchor) return;

    if (isActive) {
      anchor.style.backgroundColor = "rgba(115,7,144,0.12)";
      anchor.style.color = "#730790";
    } else {
      anchor.style.backgroundColor = "";
      anchor.style.color = "";
    }
  }

  function buildPlainLink(item, className) {
    var link = document.createElement("a");
    link.href = item.href;
    link.className = className;
    link.textContent = item.label;
    return link;
  }

  function styleChildLink(link) {
    link.style.display = "block";
    link.style.padding = "8px 10px";
    link.style.borderRadius = "10px";
    link.style.fontSize = "12px";
    link.style.fontWeight = "600";
    link.style.lineHeight = "1.25";
    link.style.textTransform = "none";
    link.style.letterSpacing = "0";
    link.style.color = "#3a2f45";
    link.style.transition = "background-color 160ms ease, color 160ms ease";

    link.addEventListener("mouseenter", function () {
      link.style.backgroundColor = "rgba(115,7,144,0.10)";
      link.style.color = "#730790";
    });
    link.addEventListener("mouseleave", function () {
      link.style.backgroundColor = "transparent";
      link.style.color = "#3a2f45";
    });
    link.addEventListener("focus", function () {
      link.style.backgroundColor = "rgba(115,7,144,0.10)";
      link.style.color = "#730790";
    });
    link.addEventListener("blur", function () {
      link.style.backgroundColor = "transparent";
      link.style.color = "#3a2f45";
    });
  }

  function buildGroupedItem(item, className) {
    var wrapper = document.createElement("div");
    wrapper.style.position = "relative";
    wrapper.style.minWidth = "0";

    var trigger = buildPlainLink(item, className);
    trigger.style.display = "flex";
    trigger.style.alignItems = "center";
    trigger.style.justifyContent = "space-between";
    trigger.style.gap = "8px";

    var chevron = document.createElement("span");
    chevron.textContent = "v";
    chevron.style.fontSize = "12px";
    chevron.style.lineHeight = "1";
    chevron.style.opacity = "0.8";
    trigger.appendChild(chevron);

    var panel = document.createElement("div");
    panel.style.position = "absolute";
    panel.style.left = "0";
    panel.style.top = "calc(100% + 6px)";
    panel.style.zIndex = "140";
    panel.style.minWidth = "340px";
    panel.style.maxWidth = "420px";
    panel.style.padding = "10px";
    panel.style.borderRadius = "14px";
    panel.style.border = "1px solid rgba(115,7,144,0.15)";
    panel.style.background = "rgba(255,255,255,0.98)";
    panel.style.boxShadow = "0 18px 36px rgba(47,23,63,0.16)";
    panel.style.backdropFilter = "blur(6px)";
    panel.style.display = "none";

    var panelTitle = document.createElement("p");
    panelTitle.textContent = item.label;
    panelTitle.style.margin = "0 0 8px 0";
    panelTitle.style.padding = "0 4px";
    panelTitle.style.fontSize = "10px";
    panelTitle.style.fontWeight = "700";
    panelTitle.style.textTransform = "uppercase";
    panelTitle.style.letterSpacing = "0.14em";
    panelTitle.style.color = "#730790";
    panel.appendChild(panelTitle);

    var list = document.createElement("div");
    list.style.display = "grid";
    list.style.gap = "4px";
    panel.appendChild(list);

    for (var i = 0; i < item.children.length; i += 1) {
      var child = document.createElement("a");
      child.href = item.children[i].href;
      child.textContent = item.children[i].label;
      styleChildLink(child);
      list.appendChild(child);
    }

    var hideTimer = null;
    function showPanel() {
      if (hideTimer) {
        window.clearTimeout(hideTimer);
        hideTimer = null;
      }
      panel.style.display = "block";
    }
    function hidePanelSoon() {
      if (hideTimer) {
        window.clearTimeout(hideTimer);
      }
      hideTimer = window.setTimeout(function () {
        panel.style.display = "none";
      }, 120);
    }

    wrapper.addEventListener("mouseenter", showPanel);
    wrapper.addEventListener("mouseleave", hidePanelSoon);
    wrapper.addEventListener("focusin", showPanel);
    wrapper.addEventListener("focusout", hidePanelSoon);

    wrapper.appendChild(trigger);
    wrapper.appendChild(panel);
    return wrapper;
  }

  function renderRightPanel(rightPanel, categoryKey) {
    var category = categories[categoryKey] || categories.madeira;
    var oldHeading = rightPanel.querySelector("p");
    var headingClass = oldHeading ? oldHeading.className : "";
    var oldAnchor = rightPanel.querySelector("a");
    var itemClass = oldAnchor
      ? oldAnchor.className
      : "flex rounded-xl px-3 py-2 leading-snug transition hover:bg-[#730790]/10 hover:text-[#730790]";

    rightPanel.innerHTML = "";

    var title = document.createElement("p");
    title.className =
      headingClass || "px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]";
    title.textContent = category.title;
    rightPanel.appendChild(title);

    var list = document.createElement("div");
    list.className = "grid grid-cols-2 gap-1.5";
    if (categoryKey === "metal") {
      list.style.gridTemplateColumns = "1fr";
    }
    rightPanel.appendChild(list);

    for (var i = 0; i < category.items.length; i += 1) {
      var item = category.items[i];
      var node = item.children ? buildGroupedItem(item, itemClass) : buildPlainLink(item, itemClass);
      list.appendChild(node);
    }
  }

  function setupPalletMenuBlock(block) {
    if (!block || !block.grid || !block.leftColumn || !block.rightPanel) return;
    if (block.grid.getAttribute("data-runtime-pallet-menu-enhanced") === "true") return;

    var leftAnchors = {
      madeira: block.leftColumn.querySelector('a[href="/paletes-de-madeira/"]'),
      plastico: block.leftColumn.querySelector('a[href="/paletes-de-plastico/"]'),
      metal: block.leftColumn.querySelector('a[href="/paletes-de-metal/"]')
    };

    function activate(categoryKey) {
      renderRightPanel(block.rightPanel, categoryKey);
      styleCategoryAnchor(leftAnchors.madeira, categoryKey === "madeira");
      styleCategoryAnchor(leftAnchors.plastico, categoryKey === "plastico");
      styleCategoryAnchor(leftAnchors.metal, categoryKey === "metal");
    }

    if (leftAnchors.madeira) {
      leftAnchors.madeira.addEventListener("mouseenter", function () {
        activate("madeira");
      });
      leftAnchors.madeira.addEventListener("focus", function () {
        activate("madeira");
      });
    }
    if (leftAnchors.plastico) {
      leftAnchors.plastico.addEventListener("mouseenter", function () {
        activate("plastico");
      });
      leftAnchors.plastico.addEventListener("focus", function () {
        activate("plastico");
      });
    }
    if (leftAnchors.metal) {
      leftAnchors.metal.addEventListener("mouseenter", function () {
        activate("metal");
      });
      leftAnchors.metal.addEventListener("focus", function () {
        activate("metal");
      });
    }

    activate(pathnameCategory());
    block.grid.setAttribute("data-runtime-pallet-menu-enhanced", "true");
  }

  function enhancePalletHeaderDropdown() {
    var blocks = getPalletMenuBlocks();
    for (var i = 0; i < blocks.length; i += 1) {
      setupPalletMenuBlock(blocks[i]);
    }
  }

  function createChevronIcon() {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("class", "h-3.5 w-3.5 transition");
    svg.setAttribute("aria-hidden", "true");

    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M6 9l6 6 6-6");
    svg.appendChild(path);
    return svg;
  }

  function getMainDesktopNavs() {
    var navs = document.querySelectorAll("header nav");
    var result = [];
    for (var i = 0; i < navs.length; i += 1) {
      var nav = navs[i];
      if (!findHeaderAnchor(nav, ["/paletes/"])) continue;
      if (!findHeaderAnchor(nav, ["/#cotacao", "#cotacao"])) continue;
      result.push(nav);
    }
    return result;
  }

  function findHeaderAnchor(nav, hrefCandidates) {
    if (!nav || !hrefCandidates || !hrefCandidates.length) return null;
    var anchors = nav.querySelectorAll("a[href]");
    for (var i = 0; i < anchors.length; i += 1) {
      var href = (anchors[i].getAttribute("href") || "").toLowerCase();
      for (var j = 0; j < hrefCandidates.length; j += 1) {
        var candidate = (hrefCandidates[j] || "").toLowerCase();
        if (!candidate) continue;
        if (href === candidate || href.indexOf(candidate) !== -1) {
          return anchors[i];
        }
      }
    }
    return null;
  }

  function setupRegionsDropdown(nav) {
    if (!nav) return;
    if (nav.querySelector('[data-runtime-regioes-dropdown="true"]')) return;

    var quoteAnchor = findHeaderAnchor(nav, ["/#cotacao", "#cotacao"]);
    if (!quoteAnchor || !quoteAnchor.parentNode) return;

    var triggerTemplate = findHeaderAnchor(nav, ["/produtos-e-servicos/", "/catalogo/"]);
    var triggerClass = triggerTemplate
      ? triggerTemplate.className
      : "inline-flex items-center gap-1 whitespace-nowrap transition hover:text-[#730790]";
    if (triggerClass.indexOf("inline-flex") === -1) {
      triggerClass = "inline-flex items-center gap-1 whitespace-nowrap transition hover:text-[#730790]";
    }

    var itemTemplate = triggerTemplate || quoteAnchor;
    var itemClass = itemTemplate
      ? itemTemplate.className
      : "flex rounded-xl px-3 py-2.5 leading-snug transition hover:bg-[#730790]/10 hover:text-[#730790]";

    var wrapper = document.createElement("div");
    wrapper.className = "relative";
    wrapper.setAttribute("data-runtime-regioes-dropdown", "true");

    var trigger = document.createElement("a");
    trigger.href = "/paletes-sudeste/";
    trigger.className = triggerClass;

    var triggerLabel = document.createElement("span");
    triggerLabel.textContent = "Regiões";
    trigger.appendChild(triggerLabel);
    trigger.appendChild(createChevronIcon());

    var popover = document.createElement("div");
    popover.className =
      "absolute left-1/2 top-full z-50 w-[min(94vw,420px)] -translate-x-1/2 pt-3 transition pointer-events-none -translate-y-1 opacity-0";

    var panel = document.createElement("div");
    panel.className =
      "rounded-2xl border border-white/70 bg-white/95 p-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#3a2f45] shadow-xl shadow-[#2f173f]/15 backdrop-blur";

    var panelTitle = document.createElement("p");
    panelTitle.className = "px-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]";
    panelTitle.textContent = "Regiões";
    panel.appendChild(panelTitle);

    var list = document.createElement("div");
    list.className = "mt-2 grid gap-1.5";
    for (var i = 0; i < regionItems.length; i += 1) {
      var item = document.createElement("a");
      item.href = regionItems[i].href;
      item.className = itemClass;
      item.textContent = regionItems[i].label;
      list.appendChild(item);
    }
    panel.appendChild(list);
    popover.appendChild(panel);

    var hideTimer = null;
    function showPopover() {
      if (hideTimer) {
        window.clearTimeout(hideTimer);
        hideTimer = null;
      }
      popover.classList.remove("pointer-events-none", "-translate-y-1", "opacity-0");
    }
    function hidePopoverSoon() {
      if (hideTimer) {
        window.clearTimeout(hideTimer);
      }
      hideTimer = window.setTimeout(function () {
        popover.classList.add("pointer-events-none", "-translate-y-1", "opacity-0");
      }, 120);
    }

    wrapper.addEventListener("mouseenter", showPopover);
    wrapper.addEventListener("mouseleave", hidePopoverSoon);
    wrapper.addEventListener("focusin", showPopover);
    wrapper.addEventListener("focusout", hidePopoverSoon);

    wrapper.appendChild(trigger);
    wrapper.appendChild(popover);
    nav.insertBefore(wrapper, quoteAnchor);
  }

  function enhanceRegionsHeaderDropdown() {
    var navs = getMainDesktopNavs();
    for (var i = 0; i < navs.length; i += 1) {
      setupRegionsDropdown(navs[i]);
    }
  }

  function listContainerFromProductsTrigger(trigger) {
    if (!trigger) return null;
    var wrapper = trigger.parentElement;
    if (!wrapper) return null;
    var list = wrapper.querySelector('div a[href="/chapatex/"]');
    if (!list || !list.parentElement) return null;
    return list.parentElement;
  }

  function ensureOutrosProdutosList(list) {
    if (!list) return;
    if (list.querySelector('a[href="/filme-stretch/"]')) return;

    var existingItem = list.querySelector("a");
    var itemClass = existingItem
      ? existingItem.className
      : "flex rounded-xl px-3 py-2.5 leading-snug transition hover:bg-[#730790]/10 hover:text-[#730790]";

    list.innerHTML = "";
    for (var i = 0; i < outrosProdutosItems.length; i += 1) {
      var item = document.createElement("a");
      item.href = outrosProdutosItems[i].href;
      item.className = itemClass;
      item.textContent = outrosProdutosItems[i].label;
      list.appendChild(item);
    }
  }

  function enhanceOutrosProdutosDropdown() {
    var navs = getMainDesktopNavs();
    for (var i = 0; i < navs.length; i += 1) {
      var trigger = findHeaderAnchor(navs[i], ["/produtos-e-servicos/", "/catalogo/"]);
      if (!trigger) continue;
      var list = listContainerFromProductsTrigger(trigger);
      ensureOutrosProdutosList(list);
    }
  }

  var runtimeEnhanceTimer = null;
  function scheduleEnhancementsSoon() {
    if (runtimeEnhanceTimer) return;
    runtimeEnhanceTimer = window.setTimeout(function () {
      runtimeEnhanceTimer = null;
      enhancePalletHeaderDropdown();
      enhanceRegionsHeaderDropdown();
      enhanceOutrosProdutosDropdown();
    }, 120);
  }

  function observeHeaderMutations() {
    if (!window.MutationObserver) return;
    var observer = new MutationObserver(function () {
      scheduleEnhancementsSoon();
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    window.setTimeout(function () {
      observer.disconnect();
    }, 12000);
  }

  function schedule() {
    window.setTimeout(enhancePalletHeaderDropdown, 0);
    window.setTimeout(enhanceRegionsHeaderDropdown, 0);
    window.setTimeout(enhanceOutrosProdutosDropdown, 0);
    window.setTimeout(enhancePalletHeaderDropdown, 700);
    window.setTimeout(enhanceRegionsHeaderDropdown, 700);
    window.setTimeout(enhanceOutrosProdutosDropdown, 700);
    window.setTimeout(enhancePalletHeaderDropdown, 1800);
    window.setTimeout(enhanceRegionsHeaderDropdown, 1800);
    window.setTimeout(enhanceOutrosProdutosDropdown, 1800);
    window.setTimeout(enhancePalletHeaderDropdown, 3500);
    window.setTimeout(enhanceRegionsHeaderDropdown, 3500);
    window.setTimeout(enhanceOutrosProdutosDropdown, 3500);
    window.setTimeout(enhancePalletHeaderDropdown, 6000);
    window.setTimeout(enhanceRegionsHeaderDropdown, 6000);
    window.setTimeout(enhanceOutrosProdutosDropdown, 6000);
    observeHeaderMutations();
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


(function () {
  "use strict";
  // Mant?m as URLs reais do Firebase/Storage sem trocar por imagens locais do projeto.
})();
