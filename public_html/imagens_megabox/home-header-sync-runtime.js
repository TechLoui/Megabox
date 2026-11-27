(function () {
  var regionSlugs = {
    "paletes-sudeste": true,
    "paletes-sul": true,
    "paletes-nordeste": true,
    "paletes-norte": true,
    "paletes-centro-oeste": true
  };

  function getSlug() {
    return (window.location.pathname || "").replace(/^\/+|\/+$/g, "").toLowerCase();
  }

  function normalizeMainPadding(main) {
    if (!main) return;
    var className = main.className || "";
    className = className
      .replace(/\bpt-\[[^\]]+\]\b/g, "")
      .replace(/\bsm:pt-\[[^\]]+\]\b/g, "")
      .replace(/\bmd:pt-\[[^\]]+\]\b/g, "")
      .replace(/\blg:pt-\[[^\]]+\]\b/g, "")
      .replace(/\bxl:pt-\[[^\]]+\]\b/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
    if (className.indexOf("pt-0") === -1) {
      className = (className ? className + " " : "") + "pt-0";
    }
    main.className = className;
  }

  function hasHomeHeader(meshRoot) {
    if (!meshRoot) return false;
    var nav = meshRoot.querySelector("header nav");
    if (!nav) return false;
    return !!nav.querySelector('a[href="/quem-somos/"]') && !!nav.querySelector('a[href="/catalogo/"]');
  }

  function ensureFilmeStretchInDropdown(meshRoot) {
    if (!meshRoot) return;
    var trigger = meshRoot.querySelector('a[href="/produtos-e-servicos/"], a[href="/catalogo/"]');
    if (!trigger || !trigger.parentElement) return;

    var wrapper = trigger.parentElement;
    var links = wrapper.querySelectorAll('a[href]');
    var hasFilmeStretch = false;
    var chapatexLink = null;

    for (var i = 0; i < links.length; i += 1) {
      var href = links[i].getAttribute("href") || "";
      if (href === "/filme-stretch/" || href.indexOf("/filme-stretch/") === 0) {
        hasFilmeStretch = true;
      }
      if (href === "/chapatex/" || href.indexOf("/chapatex/") === 0) {
        chapatexLink = links[i];
      }
    }

    if (hasFilmeStretch || !chapatexLink || !chapatexLink.parentNode) return;

    var filmLink = chapatexLink.cloneNode(true);
    filmLink.setAttribute("href", "/filme-stretch/");
    filmLink.textContent = "Filme Stretch";

    if (chapatexLink.nextSibling) {
      chapatexLink.parentNode.insertBefore(filmLink, chapatexLink.nextSibling);
    } else {
      chapatexLink.parentNode.appendChild(filmLink);
    }
  }

  function syncWithHomeHeader() {
    var slug = getSlug();
    if (!regionSlugs[slug]) return;

    var meshRoot = document.querySelector("body > div.mesh-bg");
    if (!meshRoot) return;
    if (hasHomeHeader(meshRoot)) {
      normalizeMainPadding(meshRoot.querySelector("main"));
      ensureFilmeStretchInDropdown(meshRoot);
      return;
    }

    fetch("/index.html", { credentials: "same-origin" })
      .then(function (response) {
        if (!response.ok) throw new Error("home header fetch failed");
        return response.text();
      })
      .then(function (html) {
        var parser = new DOMParser();
        var doc = parser.parseFromString(html, "text/html");
        var homeMeshRoot = doc.querySelector("body > div.mesh-bg");
        if (!homeMeshRoot) return;

        var homeHeader = homeMeshRoot.querySelector("header.fixed.top-0");
        var currentHeader = meshRoot.querySelector("header");
        if (!homeHeader || !currentHeader || !currentHeader.parentNode) return;

        var clonedHeader = homeHeader.cloneNode(true);
        currentHeader.parentNode.replaceChild(clonedHeader, currentHeader);
        normalizeMainPadding(meshRoot.querySelector("main"));
        ensureFilmeStretchInDropdown(meshRoot);
      })
      .catch(function () {
        // Keep current header if sync fails.
      });
  }

  function schedule() {
    window.setTimeout(syncWithHomeHeader, 80);
    window.setTimeout(syncWithHomeHeader, 500);
    window.setTimeout(syncWithHomeHeader, 1600);
    window.setTimeout(syncWithHomeHeader, 3200);
  }

  if (document.readyState === "complete") {
    schedule();
  } else {
    window.addEventListener("load", schedule, { once: true });
  }
})();
