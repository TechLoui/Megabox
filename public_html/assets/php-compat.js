// Older browsers may retain the original immutable Next chunks for a year.
// Keep their API calls on the PHP origin even before those chunks expire.
(() => {'use strict';
 function apiUrl(value){try{const url=new URL(value instanceof Request?value.url:String(value),location.href);return url.origin==='https://megabox-production.up.railway.app'&&url.pathname.startsWith('/api/')?location.origin+url.pathname+url.search:null;}catch{return null;}}
 const originalFetch=window.fetch.bind(window);
 window.fetch=async(input,init)=>{const url=apiUrl(input);if(url&&input instanceof Request){const request=new Request(input,init);const options={method:request.method,headers:request.headers,cache:request.cache,credentials:request.credentials,integrity:request.integrity,keepalive:request.keepalive,mode:request.mode,redirect:request.redirect,referrer:request.referrer,referrerPolicy:request.referrerPolicy,signal:request.signal};if(request.body)options.body=await request.arrayBuffer();return originalFetch(url,options);}return originalFetch(url||input,init);};
 if(navigator.sendBeacon){const beacon=navigator.sendBeacon.bind(navigator);navigator.sendBeacon=(url,data)=>beacon(apiUrl(url)||url,data);}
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
