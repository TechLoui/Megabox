/* Progressive mobile navigation for the published client portal.
   Existing React buttons remain the authority for selection and all actions. */
(() => {
  'use strict';
  const TABS = [
    {key:'overview', label:'Resumo', image:'overview'},
    {key:'shipments', label:'Envios', image:'shipments'},
    {key:'branches', label:'Filiais', image:'branches'},
    {key:'profile', label:'Perfil', image:'profile'}
  ];
  const READY = 'client-dock-ready';
  const OVERLAY = 'client-dock-modal-open';

  function startClientMobileNav(document, window) {
    let runtime = null;
    let disposed = false;

    function createRuntime() {
      const html = document.documentElement;
      if (!document.body || html?.dataset.megaboxPanel !== 'client') return null;
      let active = true;
      let queued = false;
      let observer = null;
      let mounted = null;
      let pendingSelection = '';
      const decorations = new Map();

      function restoreDecoration(node, original) {
        if (node.getAttribute('data-megabox-nav-icon') !== original.applied) return;
        if (original.previous === null) node.removeAttribute('data-megabox-nav-icon');
        else node.setAttribute('data-megabox-nav-icon', original.previous);
      }

      function decorateOriginalNavigation(original) {
        const wanted = new Map();
        for (const [key,button] of original.targets) wanted.set(button,key);
        // The published mobile drawer alone has a direct fixed/inset-0/md:hidden
        // wrapper and a four-button grid. Other overlays are never annotated.
        for (const overlay of original.root.children) {
          if (!overlay.classList?.contains('fixed') || !overlay.classList.contains('inset-0') || !overlay.classList.contains('md:hidden')) continue;
          const buttons = [...overlay.querySelectorAll('[class~="grid-cols-2"] > button')];
          if (buttons.length !== TABS.length) continue;
          const drawer = new Map();
          for (const button of buttons) {
            const label = (button.getAttribute('title') || button.textContent || '').trim();
            const tab = TABS.find(item=>item.label===label);
            if (!tab || drawer.has(tab.key)) { drawer.clear(); break; }
            drawer.set(tab.key,button);
          }
          if (drawer.size === TABS.length) for (const [key,button] of drawer) wanted.set(button,key);
        }
        for (const [node,previous] of decorations) {
          if (wanted.has(node)) continue;
          restoreDecoration(node,previous);
          decorations.delete(node);
        }
        for (const [node,key] of wanted) {
          if (!decorations.has(node)) decorations.set(node,{previous:node.getAttribute('data-megabox-nav-icon'),applied:key});
          else decorations.get(node).applied=key;
          if (node.getAttribute('data-megabox-nav-icon') !== key) node.setAttribute('data-megabox-nav-icon',key);
        }
      }

      function removeEnhancement() {
        html.classList.remove(READY, OVERLAY);
        for (const [node,previous] of decorations) restoreDecoration(node,previous);
        decorations.clear();
        if (!mounted) return;
        mounted.dock.removeEventListener('click', onDockClick);
        mounted.utility.removeEventListener('click', onUtilityClick);
        mounted.dock.remove();
        mounted.utility.remove();
        mounted = null;
        pendingSelection = '';
      }

      function fail() {
        active = false;
        observer?.disconnect();
        removeEnhancement();
      }

      function findOriginal() {
        const root = document.querySelector('.mesh-bg');
        if (!root?.isConnected) return null;
        const source = [...root.querySelectorAll('main > aside nav > button')].filter(button => button.closest('.mesh-bg') === root);
        if (source.length !== TABS.length) return null;
        const targets = new Map();
        for (const button of source) {
          const label = (button.getAttribute('title') || button.textContent || '').trim();
          const tab = TABS.find(item => item.label === label);
          if (!tab || targets.has(tab.key)) return null;
          targets.set(tab.key, button);
        }
        const selected = TABS.filter(tab => targets.get(tab.key).classList.contains('bg-[#730790]'));
        if (selected.length !== 1) return null;
        const menu = [...root.children].find(node => node.tagName === 'BUTTON'
          && node.getAttribute('aria-label') === 'Abrir menu'
          && node.classList.contains('md:hidden'));
        const main = [...root.children].find(node => node.tagName === 'MAIN');
        const section = main && [...main.children].find(node => node.tagName === 'SECTION');
        const heading = section?.firstElementChild;
        const actions = heading?.lastElementChild;
        if (!menu || !actions || actions.tagName !== 'DIV' || !heading.querySelector('h1')) return null;
        const hasOverlay = [...root.children].some(node => node.classList?.contains('fixed') && node.classList.contains('inset-0'));
        return {root, targets, selected:selected[0].key, menu, actions, hasOverlay};
      }

      function scrollToContent() {
        const mobile = typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches;
        if (!mobile || typeof window.scrollTo !== 'function') return;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        try { window.scrollTo({top:0, behavior:reduced?'auto':'smooth'}); } catch (_) { /* Native navigation still works. */ }
      }

      function onDockClick(event) {
        const button = event.target.closest('button[data-client-tab]');
        if (!mounted || !button || !mounted.dock.contains(button) || button.disabled) return;
        try {
          const original = findOriginal();
          const target = original?.targets.get(button.dataset.clientTab);
          if (!target || target.disabled || original.hasOverlay) return;
          pendingSelection = button.dataset.clientTab;
          target.click();
          queueSync();
        } catch (_) { fail(); }
      }

      function onUtilityClick() {
        try {
          const original = findOriginal();
          if (!original || original.hasOverlay) return;
          original.menu.click();
          queueSync();
        } catch (_) { fail(); }
      }

      function build(original) {
        const dock = document.createElement('nav');
        dock.className = 'client-bottom-dock';
        dock.setAttribute('aria-label', 'Navegação do cliente');
        dock.setAttribute('data-megabox-client-dock', '');
        dock.hidden = true;
        const buttons = new Map();
        for (const tab of TABS) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'client-bottom-dock-item';
          button.dataset.clientTab = tab.key;
          button.setAttribute('aria-current', 'false');
          const image = document.createElement('img');
          image.src = '/assets/panel-icons/' + tab.image + '.webp';
          image.alt = '';
          image.width = 32;
          image.height = 32;
          image.setAttribute('aria-hidden', 'true');
          image.decoding = 'async';
          const label = document.createElement('span');
          label.textContent = tab.label;
          button.append(image, label);
          dock.appendChild(button);
          buttons.set(tab.key, button);
        }
        const utility = document.createElement('button');
        utility.type = 'button';
        utility.className = 'client-dock-utility';
        utility.setAttribute('aria-label', 'Mais opções: trocar filial ou sair');
        utility.hidden = true;
        const utilityIcon = document.createElement('img');
        utilityIcon.src = '/assets/panel-icons/more.webp';
        utilityIcon.alt = '';
        utilityIcon.width = 22;
        utilityIcon.height = 22;
        utilityIcon.setAttribute('aria-hidden','true');
        utilityIcon.decoding = 'async';
        utility.appendChild(utilityIcon);
        const utilityLabel = document.createElement('span');
        utilityLabel.textContent = 'Mais opções';
        utility.appendChild(utilityLabel);
        dock.addEventListener('click', onDockClick);
        utility.addEventListener('click', onUtilityClick);
        mounted = {root:original.root, actions:original.actions, dock, utility, buttons};
        // Keep the first heading child and every existing action in place.
        original.actions.appendChild(utility);
        original.root.appendChild(dock);
      }

      function sync() {
        if (!active) return;
        const original = findOriginal();
        if (!original) { removeEnhancement(); return; }
        if (mounted && (mounted.root !== original.root || mounted.actions !== original.actions || !mounted.dock.isConnected || !mounted.utility.isConnected)) removeEnhancement();
        if (!mounted) build(original);
        decorateOriginalNavigation(original);
        for (const tab of TABS) {
          const button = mounted.buttons.get(tab.key);
          const current = original.selected === tab.key ? 'page' : 'false';
          if (button.getAttribute('aria-current') !== current) button.setAttribute('aria-current', current);
          button.disabled = original.targets.get(tab.key).disabled;
        }
        mounted.dock.hidden = original.hasOverlay;
        mounted.utility.hidden = original.hasOverlay;
        html.classList.toggle(OVERLAY, original.hasOverlay);
        html.classList.add(READY);
        if (pendingSelection === original.selected && !original.hasOverlay) {
          pendingSelection = '';
          scrollToContent();
        }
      }

      function queueSync() {
        if (!active || queued) return;
        queued = true;
        Promise.resolve().then(() => {
          queued = false;
          if (!active) return;
          try { sync(); } catch (_) { fail(); }
        });
      }

      function ownsMutation(record) {
        if (!mounted) return false;
        const own = node => node === mounted.dock || node === mounted.utility
          || mounted.dock.contains(node) || mounted.utility.contains(node);
        if (own(record.target)) return true;
        if (record.type === 'childList') {
          const changed = [...record.addedNodes, ...record.removedNodes];
          return changed.length > 0 && changed.every(own);
        }
        return false;
      }

      try {
        if (typeof window.MutationObserver !== 'function') return null;
        observer = new window.MutationObserver(records => {
          if (!records.every(ownsMutation)) queueSync();
        });
        observer.observe(document.body, {childList:true, subtree:true, attributes:true, attributeFilter:['class','disabled','title']});
        sync();
      } catch (_) { fail(); }
      return {dispose() { active=false; observer?.disconnect(); removeEnhancement(); }};
    }

    function stop() { runtime?.dispose(); runtime=null; }
    function resume(event) { if (!disposed && event.persisted && !runtime) runtime=createRuntime(); }
    window.addEventListener('pagehide', stop);
    window.addEventListener('pageshow', resume);
    runtime = createRuntime();
    return {dispose() { disposed=true; stop(); window.removeEventListener('pagehide',stop); window.removeEventListener('pageshow',resume); }};
  }

  if (typeof module === 'object' && module.exports) module.exports = startClientMobileNav;
  else {
    const boot = () => {
      try { startClientMobileNav(document, window); } catch (_) {
        document.documentElement?.classList.remove(READY, OVERLAY);
        document.querySelectorAll('[data-megabox-client-dock],.client-dock-utility').forEach(node=>node.remove());
      }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, {once:true});
    else boot();
  }
})();
