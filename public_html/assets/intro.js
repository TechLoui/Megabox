(() => {
  'use strict';

  // Match the published ZIP's IntroOverlay (module 14220). The GIFs contain
  // their own animation; the original overlay has no separate CSS fade/skip.
  function startIntro(document, window) {
    if (new URLSearchParams(window.location.search).get('heatmap') === '1') return {dispose() {}};
    const media = window.matchMedia('(max-width: 1024px)');
    let mobile = media.matches;
    let active = true;
    let durationTimer = null;
    let fallbackTimer = null;
    const overlay = document.createElement('div');
    overlay.className = 'megabox-intro';
    const image = document.createElement('img');
    image.src = mobile ? '/intro/intro-mobile.gif' : '/intro/intro-desktop.gif';
    image.alt = 'Intro Grupo Megabox';
    image.loading = 'eager';
    overlay.appendChild(image);
    document.body.appendChild(overlay);

    function dispose() {
      if (!active) return;
      active = false;
      if (durationTimer !== null) window.clearTimeout(durationTimer);
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      if (typeof media.removeEventListener === 'function') media.removeEventListener('change', updateViewport);
      else media.removeListener(updateViewport);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }
    function startDurationTimer() {
      if (durationTimer !== null) window.clearTimeout(durationTimer);
      durationTimer = window.setTimeout(dispose, 4100);
    }
    function updateViewport() {
      if (!active || mobile === media.matches) return;
      mobile = media.matches;
      image.src = mobile ? '/intro/intro-mobile.gif' : '/intro/intro-desktop.gif';
      startDurationTimer();
    }
    if (typeof media.addEventListener === 'function') media.addEventListener('change', updateViewport);
    else media.addListener(updateViewport);
    startDurationTimer();
    fallbackTimer = window.setTimeout(dispose, 6000);
    return {dispose};
  }

  if (typeof module === 'object' && module.exports) module.exports = startIntro;
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => startIntro(document, window), {once:true});
  else startIntro(document, window);
})();
