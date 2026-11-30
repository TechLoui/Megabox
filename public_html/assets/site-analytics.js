/* First-party public-site measurements. No form values, URL queries or replay. */
(function (root, create) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = create;
  else if (root) root.MegaboxAnalytics = create(root);
})(typeof window === 'object' ? window : null, function createAnalytics(window) {
  'use strict';
  const document = window.document, navigator = window.navigator;
  const config = window.MEGABOX_ANALYTICS || {};
  const ENDPOINT = '/api/analytics/events', SESSION_KEY = 'megabox_analytics_session_v2';
  const IDLE_MS = 60000, SESSION_MS = 1800000, MAX_ACTIVE = 14400000;
  const ownFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;
  const ownBeacon = typeof navigator.sendBeacon === 'function' ? navigator.sendBeacon.bind(navigator) : null;
  const now = () => Date.now();
  const idPattern = /^[A-Za-z0-9_-]{8,100}$/;
  const publicPaths = Array.isArray(config.publicPaths) ? new Set(config.publicPaths.map(canonical).filter(Boolean)) : null;
  const listeners = [], retries = new Set(), historyHooks = [], recentQuotes = new Map(), pendingLeads = new Map();
  let disposed = false, view = null, session = null, timer = null, lastClick = -Infinity, lastStorage = -Infinity;
  let geoToken = '', geoExpiresAt = 0, geoPromise = null, geoAbort = null, geoAttemptAt = -Infinity;
  let visible = document.visibilityState !== 'hidden', focused = typeof document.hasFocus !== 'function' || document.hasFocus();
  const legacyTypes = new Set(['quote_form_submit','quote_form_whatsapp_click','site_whatsapp_click','catalog_details_open','catalog_details_close','catalog_photo_view','catalog_whatsapp_click']);

  function canonical(value) {
    try {
      if (typeof value !== 'string' || !value.trim()) return '';
      const url = new window.URL(String(value), window.location.origin);
      if (url.origin !== window.location.origin || /[\\\u0000-\u001f]/.test(url.pathname)) return '';
      let path = decodeURI(url.pathname).replace(/\/{2,}/g, '/').replace(/\/$/, '') || '/';
      if (path === '/index.html' || path === '/index.php') path = '/';
      if (/(?:^|\/)\.{1,2}(?:\/|$)/.test(path) || path.length > 200) return '';
      return path;
    } catch (_) { return ''; }
  }
  function privatePath(path) {
    return !path || /^\/(?:login|painel|cadastro|recuperar|api|_system|_app|_next)(?:\/|$)/i.test(path)
      || /^\/(?:404(?:\.html)?|_not-found)(?:\/|$)/.test(path) || /\.[a-z0-9]{1,8}$/i.test(path);
  }
  function optedOut() {
    return navigator.globalPrivacyControl === true || ['1','yes'].includes(String(navigator.doNotTrack || window.doNotTrack || '').toLowerCase());
  }
  function blocked() {
    let frame = true;
    try { frame = window.self !== window.top; } catch (_) {}
    return disposed || config.enabled === false || optedOut() || frame
      || new window.URLSearchParams(window.location.search).get('heatmap') === '1';
  }
  function allowed(path) { return !blocked() && !privatePath(path) && (!publicPaths || publicPaths.has(path)); }
  function leadAllowed() {
    let frame=true;try { frame=window.self!==window.top; } catch (_) {}
    const path=canonical(window.location.href);
    return !disposed&&config.enabled!==false&&!frame&&!privatePath(path)&&(!publicPaths||publicPaths.has(path))&&new window.URLSearchParams(window.location.search).get('heatmap')!=='1';
  }
  function contextPath(value) { const path = canonical(value); return !privatePath(path) && (!publicPaths || publicPaths.has(path)) ? path : ''; }
  function uuid() {
    try { if (window.crypto?.randomUUID) return window.crypto.randomUUID(); } catch (_) {}
    return 'mbx_' + now().toString(36) + '_' + Math.random().toString(36).slice(2, 15);
  }
  function storageRead(name, key) {
    try { return window[name]?.getItem(key) || ''; } catch (_) { return ''; }
  }
  function storageWrite(name, key, value) {
    try { window[name]?.setItem(key, value); } catch (_) {}
  }
  function anonymousId() {
    const previous = storageRead('localStorage', 'megabox_anon_id');
    if (idPattern.test(previous)) return previous;
    const next = uuid(); storageWrite('localStorage', 'megabox_anon_id', next); return next;
  }
  function campaign(value) { return typeof value === 'string' ? value.trim().replace(/[^A-Za-z0-9À-ž ._-]/g, '').slice(0, 100) : ''; }
  function referrer() {
    try { const url = new window.URL(document.referrer); return url.origin === window.location.origin ? '' : url.hostname.toLowerCase().slice(0, 160); } catch (_) { return ''; }
  }
  function persist(force = false) {
    if (!session || blocked() || !force && now() - lastStorage < 5000) return;
    lastStorage = now(); storageWrite('sessionStorage', SESSION_KEY, JSON.stringify(session));
  }
  function loadSession(page, refreshFromStorage = false) {
    let previous;
    try {
      const stored = JSON.parse(storageRead('sessionStorage', SESSION_KEY));
      previous = refreshFromStorage ? stored || session : session || stored;
    } catch (_) { previous = session; }
    const current = now();
    if (!previous || !idPattern.test(previous.id || '') || !idPattern.test(previous.anonId || '')
      || !Number.isFinite(previous.lastActivity) || current - previous.lastActivity >= SESSION_MS || previous.lastActivity > current + 60000) {
      const query = new window.URLSearchParams(window.location.search);
      previous = {v:2,id:uuid(),anonId:anonymousId(),lastActivity:current,landingPage:page,currentPage:'',previousPage:'',quoteSourcePage:'',
        referrerHost:referrer(),utmSource:campaign(query.get('utm_source')),utmMedium:campaign(query.get('utm_medium')),utmCampaign:campaign(query.get('utm_campaign'))};
    }
    session = {v:2,id:previous.id,anonId:previous.anonId,lastActivity:current,
      landingPage:contextPath(previous.landingPage) || page,currentPage:contextPath(previous.currentPage),previousPage:contextPath(previous.previousPage),
      quoteSourcePage:contextPath(previous.quoteSourcePage),referrerHost:String(previous.referrerHost || '').replace(/[^a-zA-Z0-9.-]/g,'').slice(0,160),
      utmSource:campaign(previous.utmSource),utmMedium:campaign(previous.utmMedium),utmCampaign:campaign(previous.utmCampaign)};
  }
  function listen(target, name, handler, options) {
    target.addEventListener(name, handler, options); listeners.push(() => target.removeEventListener(name, handler, options));
  }
  function accrue(at = now()) {
    if (!view || view.ended) return;
    if (visible && focused) view.active = Math.min(MAX_ACTIVE, view.active + Math.max(0, Math.min(at, view.lastInteraction + IDLE_MS) - view.lastTick));
    view.lastTick = at;
  }
  function geometry() {
    const root = document.documentElement;
    const docH = Math.min(1000000, Math.max(1, root.scrollHeight || 0, document.body?.scrollHeight || 0, window.innerHeight || 0));
    return {viewportW:Math.max(1, Math.round(window.innerWidth || 1)),viewportH:Math.max(1, Math.round(window.innerHeight || 1)),
      scrollY:Math.max(0, Math.round(window.scrollY || root.scrollTop || 0)),docH};
  }
  function coverage() {
    const geo = geometry(); return Math.max(0, Math.min(100, Math.round((geo.scrollY + geo.viewportH) / geo.docH * 100)));
  }
  function activity() {
    accrue();
    if (!view || view.ended || !allowed(view.page)) return;
    if (session && now() - session.lastActivity >= SESSION_MS) { finish('exit'); startView(); }
    view.lastInteraction = now(); view.idled = false;
    session.lastActivity = now(); persist();
  }
  function context(type, extra = {}) {
    accrue();
    return {...extra,trackingVersion:2,eventId:uuid(),type,page:view.page,pageViewId:view.id,anonId:session.anonId,sessionId:session.id,
      previousPage:view.previousPage,landingPage:session.landingPage,quoteSourcePage:session.quoteSourcePage,
      referrerHost:session.referrerHost,utmSource:session.utmSource,utmMedium:session.utmMedium,utmCampaign:session.utmCampaign,
      viewStartedAt:view.started,activeDurationMs:Math.round(view.active),scrollPercent:view.maxScroll,
      device:view.device,...(geoToken && geoExpiresAt > now() ? {geoToken} : {})};
  }
  function backupPendingLeads() {
    if(!leadAllowed()||!ownBeacon)return;
    for(const item of pendingLeads.values()){
      if(optedOut()&&!item.leadOnly)continue;
      try { ownBeacon(ENDPOINT,new window.Blob([item.json],{type:'application/json'})); } catch (_) {}
    }
  }
  function send(payload, leadOnly=false) {
    const permitted=()=>leadOnly?leadAllowed():!blocked()&&allowed(payload.page);
    if (!permitted()) return;
    let json;
    try { json = JSON.stringify(payload); if (json.length > 60000) return; } catch (_) { return; }
    const critical=payload.type==='quote_form_submit';
    if(!critical||!ownFetch)try { if (ownBeacon && ownBeacon(ENDPOINT, new window.Blob([json], {type:'application/json'}))) return; } catch (_) {}
    if (!ownFetch) return;
    if(critical&&pendingLeads.size>=20&&!pendingLeads.has(payload.eventId)){try {if(ownBeacon)ownBeacon(ENDPOINT,new window.Blob([json],{type:'application/json'}));}catch(_){}return;}
    if(critical)pendingLeads.set(payload.eventId,{json,leadOnly});
    const done=()=>{if(critical)pendingLeads.delete(payload.eventId);};
    const attempt = count => {
      if (!permitted()) return done();
      let promise;
      try { promise = ownFetch(ENDPOINT, {method:'POST',headers:{'Content-Type':'application/json'},body:json,keepalive:true,credentials:'omit'}); }
      catch (_) { return retry(count); }
      Promise.resolve(promise).then(response => { if (response && (response.status === 429 || response.status >= 500)) retry(count); else done(); }, () => retry(count));
    };
    const retry = count => {
      if(!permitted())return done();
      if (count >= 2 || retries.size >= 30 || document.visibilityState === 'hidden') {
        if(critical&&ownBeacon)try { ownBeacon(ENDPOINT,new window.Blob([json],{type:'application/json'})); } catch (_) {}
        return done();
      }
      const token = window.setTimeout(() => { retries.delete(token); attempt(count + 1); }, count ? 3000 : 1000);
      retries.add(token);
    };
    attempt(0);
  }
  function emit(type, extra) {
    if (!view || view.ended || !allowed(view.page)) return;
    send(context(type, extra));
  }
  function flush(reason, force = false) {
    if (!view || view.ended) return;
    accrue();
    if (!force && Math.round(view.active) === view.sentActive && view.maxScroll === view.sentScroll) return;
    emit('page_engagement', {durationMs:Math.round(view.active),reason});
    view.sentActive = Math.round(view.active); view.sentScroll = view.maxScroll;
  }
  function startView(refreshFromStorage = false) {
    const page = canonical(window.location.href);
    if (!allowed(page)) return;
    if (view && !view.ended && view.page === page) return;
    loadSession(page, refreshFromStorage);
    const previousPage = session.currentPage || session.previousPage;
    session.previousPage = previousPage; session.currentPage = page;
    const at = now();
    visible = document.visibilityState !== 'hidden'; focused = typeof document.hasFocus !== 'function' || document.hasFocus();
    view = {id:uuid(),page,previousPage,device:window.innerWidth >= 1024 ? 'desktop' : 'mobile',started:at,lastTick:at,lastInteraction:at,active:0,maxScroll:coverage(),sentActive:-1,sentScroll:-1,
      startedForms:new WeakSet(),scrollMilestones:new Set(),ended:false,idled:false};
    persist(true); emit('page_view'); resolveGeo();
    markScroll();
  }
  function resolveGeo() {
    if (geoPromise || geoExpiresAt > now() || now() - geoAttemptAt < 60000 || blocked() || !ownFetch || !config.locationEndpoint) return;
    let endpoint;
    try {
      endpoint = new window.URL(config.locationEndpoint);
      // Explicit first-party API destination supplied by PHP. Never a third-party
      // IP-geolocation provider, cookie transport or query containing visitor data.
      if (endpoint.protocol !== 'https:' || endpoint.pathname !== '/api/analytics/location' || endpoint.search || endpoint.hash || endpoint.username || endpoint.password) return;
    } catch (_) { return; }
    const controller = typeof window.AbortController === 'function' ? new window.AbortController() : null;
    geoAttemptAt = now();
    geoAbort = controller;
    const timeout = window.setTimeout(() => controller?.abort(), 5000);
    geoPromise = Promise.resolve().then(() => ownFetch(endpoint.href, {method:'GET',credentials:'omit',cache:'no-store',mode:'cors',...(controller ? {signal:controller.signal} : {})}))
      .then(response => response?.ok ? response.json() : null)
      .then(result => {
        if (blocked() || !result || typeof result.geoToken !== 'string' || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(result.geoToken) || result.geoToken.length > 2048) return;
        const expiry = typeof result.expiresAt === 'number' ? result.expiresAt : Date.parse(result.expiresAt);
        if (!Number.isFinite(expiry) || expiry <= now() || expiry > now() + 86460000) return;
        geoToken = result.geoToken; geoExpiresAt = expiry;
        // A late result updates the current measured view without another visit
        // or invented conversion. Tokens and lookup results never enter storage.
        if (view && !view.ended && allowed(view.page)) flush('geo', true);
      }).catch(() => {}).finally(() => { window.clearTimeout(timeout); geoAbort = null; geoPromise = null; });
  }
  function finish(reason) {
    if (!view || view.ended) return;
    flush(reason, true); view.ended = true; persist(true);
  }
  function navigation() {
    const path = canonical(window.location.href);
    if (view && !view.ended && view.page === path) return;
    finish('navigation'); startView();
  }
  function markScroll() {
    if (!view || view.ended || !allowed(view.page)) return;
    view.maxScroll = Math.max(view.maxScroll, coverage());
    for (const percent of [25,50,75,100]) if (view.maxScroll >= percent && !view.scrollMilestones.has(percent)) {
      view.scrollMilestones.add(percent); emit('scroll_depth', {scrollPercent:view.maxScroll,scrollThreshold:percent});
    }
  }
  function sensitiveTarget(target) {
    if (!target?.closest) return true;
    if (target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[data-analytics-ignore]')) return true;
    const link = target.closest('a[href]');
    if (link) {
      try { const url = new window.URL(link.href, window.location.href); if (!/^https?:$/.test(url.protocol) || /(?:token|password|senha|email|text)=/i.test(url.search)) return true; } catch (_) { return true; }
    }
    return false;
  }
  function quoteCta(target) {
    const marked = target.closest?.('[data-quote-cta]'); if (marked) return true;
    const link = target.closest?.('a[href]'); if (!link) return false;
    try { const url = new window.URL(link.href, window.location.href); return url.origin === window.location.origin && /^#(?:cotacao|orcamento|orçamento)(?:$|[-_])/i.test(url.hash); } catch (_) { return false; }
  }
  function onClick(event) {
    if (event.button !== undefined && event.button !== 0) return;
    activity(); if (!view || view.ended || !allowed(view.page)) return;
    if (quoteCta(event.target)) {
      if (!session.quoteSourcePage) session.quoteSourcePage = view.page;
      persist(true); emit('quote_cta_click');
    }
    if (sensitiveTarget(event.target) || now() - lastClick < 120) return;
    lastClick = now();
    const x = Number(event.clientX), y = Number(event.clientY);
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x === 0 && y === 0) return;
    emit('heat_click', {...geometry(),clientX:x,clientY:y});
  }
  function onFormInteraction(event) {
    activity(); if (!view || view.ended || !allowed(view.page)) return;
    const target = event.target, form = target?.closest?.('form');
    if (!form || !form.closest('#cotacao,#orcamento,[data-quote-form]') || view.startedForms.has(form)) return;
    if (!target.matches?.('input:not([type="hidden"]):not([type="submit"]),textarea,select')) return;
    view.startedForms.add(form); if (!session.quoteSourcePage) session.quoteSourcePage = view.previousPage || view.page;
    persist(true); emit('quote_form_start');
  }
  function hash(value) { let result = 2166136261; for (let i=0;i<value.length;i++) { result ^= value.charCodeAt(i); result = Math.imul(result,16777619); } return (result >>> 0).toString(36); }
  function legacyCopy(payload) {
    const result = {};
    const bounded = (value, limit) => typeof value === 'string' ? value.trim().replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, limit) : '';
    for (const [name,limit] of [['itemId',200],['itemType',32],['itemName',140]]) {
      const value = bounded(payload[name], limit); if (value) result[name] = value;
    }
    for (const name of ['durationMs','photoIndex']) if (typeof payload[name] === 'number' && Number.isFinite(payload[name])) result[name] = payload[name];
    if (payload.type === 'quote_form_submit') {
      const input = payload.lead && typeof payload.lead === 'object' && !Array.isArray(payload.lead) ? payload.lead : {};
      const lead = {};
      for (const [name,limit] of [['name',120],['company',160],['phone',40],['email',200],['cnpj',32],['state',64],['city',80],['message',1200]]) {
        const flat = 'lead' + name[0].toUpperCase() + name.slice(1);
        const value = bounded(input[name] ?? payload[flat] ?? payload[name], limit); if (value) lead[name] = value;
      }
      const attachments = input.attachmentsCount ?? payload.leadAttachmentsCount ?? payload.attachmentsCount;
      if (typeof attachments === 'number' && Number.isFinite(attachments)) lead.attachmentsCount = Math.max(0, Math.min(20, Math.round(attachments)));
      result.lead = lead;
    }
    return result;
  }
  function handleLegacy(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return false;
    const type = payload.type;
    // DNT/GPC stop behavioural tracking, while a submitted commercial request
    // keeps only the explicitly submitted contact fields, without visitor IDs.
    if(type==='quote_form_submit'&&optedOut()&&leadAllowed()) {
      const copy=legacyCopy(payload);delete copy.durationMs;delete copy.photoIndex;let key;try {key=hash(JSON.stringify(copy));}catch(_){return true;}
      const previous=recentQuotes.get(key);if(previous&&now()-previous.ts<2000)return true;
      recentQuotes.set(key,{ts:now()});if(recentQuotes.size>20)recentQuotes.delete(recentQuotes.keys().next().value);
      send({privacyMode:'lead_only',type,eventId:uuid(),page:canonical(window.location.href),...copy},true);return true;
    }
    if (blocked() || privatePath(canonical(window.location.href))) return true;
    if (payload.trackingVersion === 2) return false;
    if (!allowed(canonical(window.location.href))) return false;
    startView(); if (!view) return false;
    if (type === 'page_view' || type === 'heat_click') return true;
    if (!legacyTypes.has(type)) return false;
    const copy = legacyCopy(payload);
    const event = context(type, copy);
    // The old modal's duration belongs to that modal, not to active page time.
    if (type !== 'catalog_details_close') delete event.durationMs;
    if (type === 'quote_form_submit') {
      let key;
      try { key = hash(JSON.stringify(copy)); } catch (_) { return false; }
      const previous = recentQuotes.get(key);
      if (previous && now() - previous.ts < 2000) return true;
      recentQuotes.set(key, {ts:now()});
      if (recentQuotes.size > 20) recentQuotes.delete(recentQuotes.keys().next().value);
      send(event);
      session.quoteSourcePage = ''; persist(true);
      return true;
    }
    send(event); return true;
  }
  function boot() {
    if (disposed) return;
    startView();
    timer = window.setInterval(() => {
      if (!view || view.ended) return;
      accrue();
      if (now() - view.lastInteraction >= IDLE_MS) { if (!view.idled) { flush('idle'); view.idled = true; } }
      else if (visible && focused) flush('heartbeat');
    }, 15000);
  }
  const api = {handleLegacy,dispose() {
    finish('exit'); backupPendingLeads(); disposed = true; geoAbort?.abort(); if (timer !== null) window.clearInterval(timer);
    for (const token of retries) window.clearTimeout(token); retries.clear();
    listeners.splice(0).forEach(remove => remove());
    for (const [key, original, hook] of historyHooks) if (window.history[key] === hook) window.history[key] = original;
  }};
  if(leadAllowed())listen(window,'pagehide',backupPendingLeads);
  if (!blocked()) {
    listen(document, 'visibilitychange', () => { accrue(); visible = document.visibilityState !== 'hidden'; flush(visible ? 'visible' : 'hidden', true); if (visible) activity(); });
    listen(window, 'blur', () => { accrue(); focused = false; flush('blur', true); });
    listen(window, 'focus', () => { accrue(); focused = true; activity(); });
    listen(document, 'click', onClick, true);
    listen(document, 'pointermove', activity, {passive:true});
    listen(document, 'keydown', activity, {passive:true});
    listen(document, 'input', onFormInteraction, true);
    listen(document, 'focusin', onFormInteraction, true);
    listen(document, 'change', onFormInteraction, true);
    listen(window, 'scroll', () => { activity(); markScroll(); }, {passive:true});
    listen(window, 'resize', markScroll, {passive:true});
    listen(window, 'pagehide', () => finish('pagehide'));
    listen(window, 'pageshow', event => { if (event.persisted) startView(true); });
    listen(window, 'popstate', navigation);
    if (window.history) for (const key of ['pushState','replaceState']) {
      const original = window.history[key]; if (typeof original !== 'function') continue;
      const hook = function () { const result = original.apply(this, arguments); navigation(); return result; };
      historyHooks.push([key,original,hook]); window.history[key] = hook;
    }
    if (document.readyState === 'loading') listen(document,'DOMContentLoaded',boot,{once:true}); else boot();
  }
  return api;
});
