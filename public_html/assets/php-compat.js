// Older browsers may retain the original immutable Next chunks for a year.
// Keep their API calls on the PHP origin even before those chunks expire.
(() => {'use strict';
 const legacyOrigin='https://megabox-production.up.railway.app';
 function apiUrl(value){try{const url=new URL(value instanceof Request?value.url:String(value),location.href);return url.origin===legacyOrigin&&url.pathname.startsWith('/api/')?location.origin+url.pathname+url.search:null;}catch{return null;}}
 const originalFetch=window.fetch.bind(window);
 // The optional first-party collector replaces only its legacy analytics calls.
 // Cached form/catalog code keeps its transport and user-facing behavior.
 function analyticsUrl(value){try{const url=new URL(value instanceof Request?value.url:String(value),location.href);return (url.origin===location.origin||url.origin===legacyOrigin)&&url.pathname==='/api/analytics/events';}catch{return false;}}
 function noAnalytics(){try{return /^\/(?:login|painel|cadastro|recuperar|api|_system)(?:\/|$)/.test(new URL(location.href).pathname)||new URL(location.href).searchParams.get('heatmap')==='1'||navigator.globalPrivacyControl===true||['1','yes'].includes(String(navigator.doNotTrack||window.doNotTrack||'').toLowerCase());}catch{return false;}}
 function privateAnalytics(){try{return /^\/(?:login|painel|cadastro|recuperar|api|_system|_app|_next)(?:\/|$)/.test(new URL(location.href).pathname)||new URL(location.href).searchParams.get('heatmap')==='1';}catch{return true;}}
 function handledAnalytics(value){try{const parsed=typeof value==='string'?JSON.parse(value):value;return !!window.MegaboxAnalytics?.handleLegacy?.(parsed);}catch{return false;}}
 function analyticsReply(){return new Response('{"ok":true,"handled":true}',{status:202,headers:{'Content-Type':'application/json'}});}
 window.fetch=async(input,init)=>{
  const url=apiUrl(input);
  let request;
  if(analyticsUrl(input)&&String(init?.method||(input instanceof Request?input.method:'GET')).toUpperCase()==='POST'){
   if(privateAnalytics()||noAnalytics()&&!window.MegaboxAnalytics?.handleLegacy)return analyticsReply();
   if(window.MegaboxAnalytics?.handleLegacy){
    let body=init?.body;
    if(noAnalytics()&&!(input instanceof Request)&&typeof body!=='string'&&!(body instanceof Blob)&&!(body instanceof ArrayBuffer))return analyticsReply();
    if(input instanceof Request){request=new Request(input,init);body=await request.clone().text();}
    else if(body&&typeof body.text==='function'){try{body=await body.text();}catch{body=undefined;}}
    else if(body instanceof ArrayBuffer)body=new TextDecoder().decode(body);
    if(handledAnalytics(body))return analyticsReply();
   }
   if(noAnalytics())return analyticsReply();
  }
  if(url&&input instanceof Request){request=request||new Request(input,init);const options={method:request.method,headers:request.headers,cache:request.cache,credentials:request.credentials,integrity:request.integrity,keepalive:request.keepalive,mode:request.mode,redirect:request.redirect,referrer:request.referrer,referrerPolicy:request.referrerPolicy,signal:request.signal};if(request.body)options.body=await request.arrayBuffer();return originalFetch(url,options);}
  return originalFetch(request||url||input,request?undefined:init);
 };
 if(navigator.sendBeacon){const beacon=navigator.sendBeacon.bind(navigator);navigator.sendBeacon=(url,data)=>{
  const mapped=apiUrl(url)||url;
  if(!analyticsUrl(url))return beacon(mapped,data);
  if(privateAnalytics()||noAnalytics()&&!window.MegaboxAnalytics?.handleLegacy)return true;
  if(!window.MegaboxAnalytics?.handleLegacy)return beacon(mapped,data);
  if(typeof data==='string')return handledAnalytics(data)||noAnalytics()?true:beacon(mapped,data);
  if(data&&typeof data.text==='function'&&Number(data.size)<=65536){
   // Blob decoding is asynchronous; accept the queued analytics work and own
   // its fallback, so the old caller never double-sends via fetch.
   const forward=()=>{if(noAnalytics())return;try{if(beacon(mapped,data))return;}catch{}try{Promise.resolve(originalFetch(mapped,{method:'POST',body:data,keepalive:true})).catch(()=>{});}catch{}};
   try{Promise.resolve(data.text()).then(value=>{if(!handledAnalytics(value))forward();},forward);}catch{forward();}return true;
  }
  return noAnalytics()?true:beacon(mapped,data);
 };}
 if(window.XMLHttpRequest){const open=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(method,url,...args){return open.call(this,method,apiUrl(url)||url,...args);};}
 // Private route changes must reach PHP. Query/hash changes within the client
 // portal remain client-side, including the selected branch and modal state.
 const privatePath=path=>/^\/(?:login|painel|cadastro|recuperar)(?:\/|$)/.test(path);
 let currentUrl=new URL(location.href);
 function privateNavigation(value){try{const url=new URL(value,location.href);return url.origin===location.origin&&url.pathname!==currentUrl.pathname&&(privatePath(url.pathname)||privatePath(currentUrl.pathname))?url:null;}catch{return null;}}
 document.addEventListener('click',event=>{
 if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 const link=event.target.closest?.('a[href]');if(!link||link.target==='_blank'||link.hasAttribute('download'))return;
 const url=privateNavigation(link.href);if(!url)return;
 event.preventDefault();event.stopImmediatePropagation();location.assign(url.href);
},true);
 if(window.history){for(const name of ['pushState','replaceState']){const original=window.history[name];if(typeof original!=='function')continue;window.history[name]=function(state,unused,value){if(value!=null){const target=privateNavigation(value);if(target){location.assign(target.href);return;}}const result=original.apply(this,arguments);currentUrl=new URL(location.href);return result;};}}
 window.addEventListener?.('popstate',()=>{const target=privateNavigation(location.href);if(target){location.replace(target.href);return;}currentUrl=new URL(location.href);},true);
})();
