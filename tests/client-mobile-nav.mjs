import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

// DOM simulation only. No browser session, external network, Auth or data writes.
const root=path.resolve(import.meta.dirname,'..');
const {Window}=await import(pathToFileURL(path.join(root,'.runtime/test-dom/node_modules/happy-dom/lib/index.js')).href);
const start=createRequire(import.meta.url)('../public_html/assets/client-mobile-nav.js');
const windows=[];
after(async()=>{await Promise.all(windows.map(window=>window.happyDOM.close()));});
const labels=['Resumo','Envios','Filiais','Perfil'];
const keys=['overview','shipments','branches','profile'];
const settle=async()=>{for(let i=0;i<6;i++)await delay(0);};
function originalMarkup({selected=0,collapsed=false,count=4,unknown=false}={}){
 return '<div class="mesh-bg min-h-screen"><header>Portal do Cliente</header><main><aside><div><nav>'+
  labels.slice(0,count).map((label,index)=>'<button type="button" '+(collapsed?'title="'+label+'" ':'')+'class="rounded-2xl '+(selected===index?'bg-[#730790] text-white':'border')+'">'+(collapsed?'<svg></svg>':unknown&&index===0?'Outra área':label)+'</button>').join('')+
  '</nav></div></aside><section><div class="fixture-heading"><div><h1>Painel do Cliente</h1></div><div class="fixture-actions"><button type="button">Trocar filial</button><button type="button">Nova filial</button></div></div><p id="fixture-data">Dados exclusivos da filial fictícia</p></section></main><button type="button" class="fixed bottom-6 right-6 md:hidden" aria-label="Abrir menu"><svg viewBox="0 0 24 24"><path d="M4 6h16 M4 12h16 M4 18h16"/></svg></button></div>';
}
function setup(options={}){
 const window=new Window({url:'https://fixture.local/painel/cliente/',width:390,height:844,settings:{enableJavaScriptEvaluation:false,disableJavaScriptFileLoading:true,disableCSSFileLoading:true,disableIframePageLoading:true,suppressInsecureJavaScriptEnvironmentWarning:true}});
 windows.push(window);
 const document=window.document;
 document.documentElement.dataset.megaboxPanel=options.scope||'client';
 document.body.innerHTML=options.authGate?'<main role="status">Verificando seu acesso…</main>':originalMarkup(options);
 let requests=0,menuClicks=0,observerCalls=0;
 const nativeClicks=[0,0,0,0];
 const scrolls=[];
 window.fetch=()=>{requests++;throw Error('The mobile bridge must never use fetch');};
 window.matchMedia=query=>({matches:query.includes('max-width'),addEventListener(){},removeEventListener(){}});
 window.scrollTo=value=>scrolls.push(value);
 const NativeObserver=window.MutationObserver;
 window.MutationObserver=options.observerFailure?class{constructor(){throw Error('Unavailable observer');}}:class extends NativeObserver{constructor(callback){super((records,observer)=>{observerCalls++;callback(records,observer);});}};
 let original=[];
 function bind(){
  original=[...document.querySelectorAll('.mesh-bg main > aside nav > button')];
  original.forEach((button,index)=>button.addEventListener('click',()=>{
   nativeClicks[index]++;
   if(options.noSelectionChange)return;
   original.forEach((item,current)=>item.classList.toggle('bg-[#730790]',index===current));
  }));
  document.querySelector('.mesh-bg > button[aria-label="Abrir menu"]')?.addEventListener('click',()=>{
   menuClicks++;
   const overlay=document.createElement('div');overlay.className='fixed inset-0 z-50';overlay.dataset.fixtureOverlay='menu';overlay.textContent='Menu original: Trocar filial e Sair';document.querySelector('.mesh-bg').appendChild(overlay);
  });
 }
 bind();
 if(options.previousIcon&&original[0])original[0].setAttribute('data-megabox-nav-icon',options.previousIcon);
 const originalChildren=original.map(button=>button.innerHTML);
 const controller=start(document,window);
 return {window,document,controller,bind,nativeClicks,scrolls,originalChildren,get source(){return original;},get requests(){return requests;},get menuClicks(){return menuClicks;},get observerCalls(){return observerCalls;},active:()=>document.querySelector('.client-bottom-dock-item[aria-current="page"]')?.dataset.clientTab};
}

test('auth gate, wrong route marker and incomplete native navigation retain the original fallback',async()=>{
 for(const options of [{authGate:true},{scope:'admin'},{count:3},{unknown:true}]){
  const env=setup(options);await settle();
  assert.equal(env.document.querySelector('.client-bottom-dock'),null);
  assert.equal(env.document.documentElement.classList.contains('client-dock-ready'),false);
  assert.equal(env.requests,0);env.controller.dispose();
 }
});

test('discovered native tabs produce four accessible transparent-image items without modifying existing data or buttons',async()=>{
 const env=setup();await settle();
 const items=[...env.document.querySelectorAll('.client-bottom-dock-item')];
 assert.equal(items.length,4);assert.deepEqual(items.map(item=>item.dataset.clientTab),keys);
 assert.equal(env.active(),'overview');
 assert.equal(env.document.querySelector('.client-bottom-dock').getAttribute('aria-label'),'Navegação do cliente');
 for(const [index,item] of items.entries()){
  const img=item.querySelector('img');assert.equal(img.getAttribute('src'),'/assets/panel-icons/'+keys[index]+'.webp');assert.equal(img.alt,'');assert.equal(img.width,32);assert.equal(item.textContent,labels[index]);
 }
 assert.equal(env.document.querySelector('#fixture-data').textContent,'Dados exclusivos da filial fictícia');
 assert.equal(env.source.length,4);assert.equal(env.source[0].getAttribute('style'),null);
 assert.equal(env.document.querySelectorAll('.fixture-actions > button').length,3);
 assert.equal(env.document.querySelector('.fixture-heading').firstElementChild.querySelector('h1').textContent,'Painel do Cliente');
 assert.equal(env.requests,0);env.controller.dispose();
});

test('dock clicks call only the original React-equivalent handler and selection follows its actual class',async()=>{
 const env=setup();await settle();
 env.document.querySelector('[data-client-tab="shipments"] img').click();await settle();
 assert.equal(env.nativeClicks[1],1);assert.equal(env.active(),'shipments');
 assert.equal(env.scrolls.length,1);assert.equal(env.scrolls[0].top,0);
 env.source[2].click();await settle();assert.equal(env.active(),'branches');
 assert.equal(env.requests,0);env.controller.dispose();
});

test('a native handler that leaves selection unchanged is never replaced by an optimistic selected state',async()=>{
 const env=setup({noSelectionChange:true});await settle();
 env.document.querySelector('[data-client-tab="profile"]').click();await settle();
 assert.equal(env.nativeClicks[3],1);assert.equal(env.active(),'overview');assert.equal(env.scrolls.length,0);
 env.controller.dispose();
});

test('collapsed native labels are read from title and replacement native nodes remain the click targets',async()=>{
 const env=setup({collapsed:true});await settle();assert.equal(env.active(),'overview');
 const nav=env.document.querySelector('.mesh-bg main > aside nav');
 nav.innerHTML=labels.map((label,index)=>'<button type="button" title="'+label+'" class="'+(index===3?'bg-[#730790]':'')+'"><svg></svg></button>').join('');env.bind();await settle();
 assert.equal(env.active(),'profile');
 env.document.querySelector('[data-client-tab="branches"]').click();await settle();
 assert.equal(env.nativeClicks[2],1);assert.equal(env.active(),'branches');env.controller.dispose();
});

test('More options opens the original menu and all original overlays hide the dock and utility without changing overlay state',async()=>{
 const env=setup();await settle();
 env.document.querySelector('.client-dock-utility').click();await settle();
 assert.equal(env.menuClicks,1);
 const overlay=env.document.querySelector('[data-fixture-overlay]');assert.ok(overlay);
 assert.equal(env.document.querySelector('.client-bottom-dock').hidden,true);
 assert.equal(env.document.querySelector('.client-dock-utility').hidden,true);
 assert.equal(overlay.textContent,'Menu original: Trocar filial e Sair');
 overlay.remove();await settle();assert.equal(env.document.querySelector('.client-bottom-dock').hidden,false);
 for(const kind of ['branch','issue','details']){
  const modal=env.document.createElement('div');modal.className='fixed inset-0 z-50';modal.dataset.fixtureOverlay=kind;env.document.querySelector('.mesh-bg').appendChild(modal);await settle();
  assert.equal(env.document.querySelector('.client-bottom-dock').hidden,true);assert.equal(modal.isConnected,true);
  modal.remove();await settle();assert.equal(env.document.querySelector('.client-bottom-dock').hidden,false);
 }
 assert.equal(env.requests,0);env.controller.dispose();
});

test('disabled native controls stay disabled and ambiguous native selection restores the original menu',async()=>{
 const env=setup();await settle();env.source[1].disabled=true;await settle();
 assert.equal(env.document.querySelector('[data-client-tab="shipments"]').disabled,true);
 env.document.querySelector('[data-client-tab="shipments"]').click();assert.equal(env.nativeClicks[1],0);
 env.source[1].classList.add('bg-[#730790]');await settle();
 assert.equal(env.document.querySelector('.client-bottom-dock'),null);assert.equal(env.document.documentElement.classList.contains('client-dock-ready'),false);
 assert.ok(env.document.querySelector('.mesh-bg > button[aria-label="Abrir menu"]'));env.controller.dispose();
});

test('authentication tree removal cleans enhancement and a later native tree mounts once without observer feedback loops',async()=>{
 const env=setup();await settle();const stable=env.observerCalls;await settle();assert.equal(env.observerCalls,stable);
 env.document.body.innerHTML='<main role="status">Verificando seu acesso…</main>';await settle();
 assert.equal(env.document.documentElement.classList.contains('client-dock-ready'),false);assert.equal(env.document.querySelector('.client-bottom-dock'),null);
 env.document.body.innerHTML=originalMarkup({selected:2});env.bind();await settle();
 assert.equal(env.document.querySelectorAll('.client-bottom-dock').length,1);assert.equal(env.document.querySelectorAll('.client-dock-utility').length,1);assert.equal(env.active(),'branches');
 const final=env.observerCalls;await settle();assert.equal(env.observerCalls,final);env.controller.dispose();
});

test('pagehide releases handlers and BFCache pageshow restores a single dock; final disposal prevents remount',async()=>{
 const env=setup();await settle();env.window.dispatchEvent(new env.window.Event('pagehide'));await settle();
 assert.equal(env.document.querySelector('.client-bottom-dock'),null);assert.equal(env.document.documentElement.classList.contains('client-dock-ready'),false);
 const restored=new env.window.Event('pageshow');Object.defineProperty(restored,'persisted',{value:true});env.window.dispatchEvent(restored);await settle();
 assert.equal(env.document.querySelectorAll('.client-bottom-dock').length,1);
 env.document.querySelector('[data-client-tab="profile"]').click();await settle();assert.equal(env.nativeClicks[3],1);
 env.controller.dispose();env.window.dispatchEvent(restored);await settle();assert.equal(env.document.querySelector('.client-bottom-dock'),null);
});

test('observer initialization failure leaves original navigation and menu available',async()=>{
 const env=setup({observerFailure:true});await settle();
 assert.equal(env.document.querySelector('.client-bottom-dock'),null);assert.equal(env.document.documentElement.classList.contains('client-dock-ready'),false);
 assert.equal(env.source.length,4);assert.ok(env.document.querySelector('.mesh-bg > button[aria-label="Abrir menu"]'));
 assert.equal(env.requests,0);env.controller.dispose();
});

test('native desktop icons use annotations without changing React children and original attributes are restored on disposal',async()=>{
 const env=setup({previousIcon:'previous-native-value'});await settle();
 assert.deepEqual(env.source.map(button=>button.getAttribute('data-megabox-nav-icon')),keys);
 assert.deepEqual(env.source.map(button=>button.innerHTML),env.originalChildren);
 assert.equal(env.document.querySelector('.client-dock-utility img').getAttribute('src'),'/assets/panel-icons/more.webp');
 assert.equal(env.document.querySelector('.client-dock-utility svg'),null);
 env.controller.dispose();
 assert.equal(env.source[0].getAttribute('data-megabox-nav-icon'),'previous-native-value');
 assert.deepEqual(env.source.slice(1).map(button=>button.getAttribute('data-megabox-nav-icon')),[null,null,null]);
});

test('only a proven four-button native mobile drawer is decorated; other overlays and their controls stay untouched',async()=>{
 const env=setup();await settle();
 const root=env.document.querySelector('.mesh-bg');
 const drawer=env.document.createElement('div');drawer.className='fixed inset-0 z-50 md:hidden';
 drawer.innerHTML='<div class="grid grid-cols-2">'+labels.map(label=>'<button type="button"><svg></svg><span>'+label+'</span></button>').join('')+'</div><button class="fixture-close">Fechar</button>';
 root.appendChild(drawer);await settle();
 const native=[...drawer.querySelectorAll('.grid-cols-2 > button')];
 assert.deepEqual(native.map(button=>button.getAttribute('data-megabox-nav-icon')),keys);
 assert.equal(drawer.querySelector('.fixture-close').hasAttribute('data-megabox-nav-icon'),false);
 assert.equal(env.document.querySelector('.client-bottom-dock').hidden,true);
 drawer.remove();await settle();assert.ok(native.every(button=>!button.hasAttribute('data-megabox-nav-icon')));
 const other=env.document.createElement('div');other.className='fixed inset-0 z-50';
 other.innerHTML='<div class="grid grid-cols-2">'+labels.map(label=>'<button>'+label+'</button>').join('')+'</div>';root.appendChild(other);await settle();
 assert.equal(other.querySelector('[data-megabox-nav-icon]'),null);
 other.remove();env.controller.dispose();assert.equal(env.requests,0);
});
