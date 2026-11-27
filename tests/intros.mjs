import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const root=path.resolve(import.meta.dirname,'..');
const original=path.resolve(process.argv[2]||path.join(root,'original'));
const published=path.join(root,'public_html');
const nativeIntro=createRequire(import.meta.url)('../public_html/assets/intro.js');
const digest=value=>createHash('sha256').update(value).digest('hex');
let checks=0;
const check=(condition,message)=>{checks++;assert.ok(condition,message);};
const walk=directory=>fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(path.join(directory,entry.name)):[path.join(directory,entry.name)]);

function gifInfo(buffer){
  assert.match(buffer.toString('ascii',0,6),/^GIF8[79]a$/);
  const width=buffer.readUInt16LE(6),height=buffer.readUInt16LE(8);
  let position=13+((buffer[10]&128)?3*(2**((buffer[10]&7)+1)):0),frames=0,durationMs=0,delay=0;
  const skipBlocks=()=>{for(let size=buffer[position++];size;size=buffer[position++])position+=size;};
  while(position<buffer.length){
    const marker=buffer[position++];
    if(marker===0x3b)break;
    if(marker===0x21){
      const extension=buffer[position++];
      if(extension===0xf9){const size=buffer[position++];delay=buffer.readUInt16LE(position+1)*10;position+=size+1;}
      else skipBlocks();
    }else if(marker===0x2c){
      const packed=buffer[position+8];position+=9;
      if(packed&128)position+=3*(2**((packed&7)+1));
      position++;skipBlocks();frames++;durationMs+=delay;delay=0;
    }else throw new Error(`Bloco GIF desconhecido: ${marker}`);
  }
  return {width,height,frames,durationMs};
}
const assets=[];
for(const [name,expectedHash]of [['intro-desktop.gif','9a0036e4967ff868715c7bb98cc9e0ea5e30486f982d09528cbee92c2b5f056e'],['intro-mobile.gif','ba873f7c1b896890e59b1a15fed48f966b5b4b58eb4d05d867969c6a35f53693']]){
  const source=fs.readFileSync(path.join(original,'intro',name)),target=fs.readFileSync(path.join(published,'intro',name));
  check(digest(source)===expectedHash,'A referência GIF do ZIP continua intacta: '+name);
  check(source.equals(target),'GIF publicado é idêntico byte a byte: '+name);
  assets.push({path:'/intro/'+name,bytes:source.length,sha256:digest(source),...gifInfo(source)});
}

function introFactory(filename){
  const source=fs.readFileSync(filename,'utf8');
  if(!source.includes('/intro/intro-desktop.gif'))return null;
  const sandbox={document:{currentScript:{}},TURBOPACK:[]};
  vm.runInNewContext(source,sandbox,{filename,timeout:1000});
  for(const chunk of sandbox.TURBOPACK){const index=chunk.indexOf(14220);if(index>=0&&typeof chunk[index+1]==='function')return chunk[index+1];}
  return null;
}
const factories=new Map();
for(const filename of walk(path.join(original,'_next','static','chunks')).filter(name=>name.endsWith('.js'))){
  const factory=introFactory(filename);if(!factory)continue;
  const relative=path.relative(original,filename),target=path.join(published,relative);
  check(fs.existsSync(target),'Chunk da intro está publicado: '+relative);
  const next=introFactory(target);
  check(next&&factory.toString()===next.toString(),'Lógica compilada da intro permanece idêntica: '+relative);
  factories.set('/'+relative.replaceAll('\\','/'),factory);
}
check(factories.size===12,'As 12 definições originais da intro permanecem disponíveis.');

function environment(width=1280,search='',legacy=false){
  let time=0,id=0;
  const timers=new Map(),listeners=new Set();
  const media={matches:width<=1024};
  if(legacy){media.addListener=handler=>listeners.add(handler);media.removeListener=handler=>listeners.delete(handler);}
  else{media.addEventListener=(name,handler)=>{assert.equal(name,'change');listeners.add(handler);};media.removeEventListener=(name,handler)=>listeners.delete(handler);}
  const window={location:{search},matchMedia:query=>{assert.equal(query,'(max-width: 1024px)');return media;},setTimeout:(handler,delay)=>{const key=++id;timers.set(key,{at:time+delay,delay,handler});return key;},clearTimeout:key=>timers.delete(key)};
  const node=tag=>({tagName:tag,children:[],parentNode:null,appendChild(child){this.children.push(child);child.parentNode=this;return child;},removeChild(child){this.children.splice(this.children.indexOf(child),1);child.parentNode=null;return child;}});
  const document={body:node('body'),createElement:node};
  return {window,document,timers,listeners,advance(ms,after=()=>{}){const end=time+ms;for(;;){const next=[...timers].filter(([,timer])=>timer.at<=end).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];if(!next)break;time=next[1].at;timers.delete(next[0]);next[1].handler();after();}time=end;},resize(nextWidth){const previous=media.matches;media.matches=nextWidth<=1024;if(previous!==media.matches)for(const handler of [...listeners])handler({matches:media.matches});}};
}
function compiledController(factory,env){
  let cursor=0,dirty=false,tree=null;
  const slots=[],pending=[];
  const react={useState(initial){const index=cursor++;if(!slots[index])slots[index]={value:initial};return [slots[index].value,value=>{const next=typeof value==='function'?value(slots[index].value):value;if(!Object.is(next,slots[index].value)){slots[index].value=next;dirty=true;}}];},useEffect(effect,deps){const index=cursor++,old=slots[index];if(!old||deps.some((value,i)=>!Object.is(value,old.deps[i]))){slots[index]={deps,cleanup:old?.cleanup};pending.push({index,effect});}}};
  const runtime={i:id=>id===71645?react:id===43476?{jsx:(type,props)=>({type,props})}:(()=>{throw new Error('Import inesperado '+id);})(),s:values=>{for(let i=0;i<values.length;i+=2)if(values[i]==='IntroOverlay')runtime.component=values[i+1]();}};
  // The VM factory resolves browser globals in its own context. Recreate only
  // this unchanged factory with deterministic clock/media, not a React copy.
  const actual=vm.runInNewContext('('+factory.toString()+')',{window:env.window,URLSearchParams});actual(runtime);
  function render(){cursor=0;dirty=false;tree=runtime.component();}
  function settle(){let attempts=0;do{if(dirty)render();for(const {index,effect}of pending.splice(0)){slots[index].cleanup?.();slots[index].cleanup=effect();}if(++attempts>20)throw new Error('Loop inesperado nos effects');}while(dirty||pending.length);}
  render();const initial=tree;settle();
  return {initial,get tree(){return tree;},flush:settle,advance:ms=>env.advance(ms,settle),dispose(){for(const slot of slots)slot?.cleanup?.();}};
}
const factory=factories.get('/_next/static/chunks/79e9ea9a7f009791.js');
for(const width of [390,1024,1025,1440]){
  const expected=width<=1024?'/intro/intro-mobile.gif':'/intro/intro-desktop.gif';
  const oldEnv=environment(width),old=compiledController(factory,oldEnv);
  check(old.initial===null,'Overlay original não bloqueia o HTML antes de montar.');
  check(old.tree?.props.children.props.src===expected,'ZIP seleciona GIF correto em '+width+'px.');
  check(old.tree.props.children.props.loading==='eager'&&old.tree.props.children.props.alt==='Intro Grupo Megabox','ZIP preserva carregamento imediato e texto alternativo.');
  old.advance(4099);check(old.tree!==null,'ZIP mantém intro até 4099ms.');old.advance(1);check(old.tree===null,'ZIP encerra a intro em 4100ms.');old.dispose();check(oldEnv.timers.size===0&&oldEnv.listeners.size===0,'ZIP limpa timers/listeners ao desmontar.');
  const env=environment(width),native=nativeIntro(env.document,env.window);
  check(env.document.body.children.length===1&&env.document.body.children[0].children[0].src===expected,'Login PHP monta um único GIF correto em '+width+'px.');
  const image=env.document.body.children[0].children[0];
  check(image.loading==='eager'&&image.alt==='Intro Grupo Megabox','Intro PHP preserva eager/alt.');
  env.advance(4099);check(env.document.body.children.length===1,'PHP mantém intro até 4099ms.');env.advance(1);check(env.document.body.children.length===0,'PHP encerra em 4100ms.');native.dispose();check(env.timers.size===0&&env.listeners.size===0,'PHP limpa DOM, timers e listeners.');
}
for(const kind of ['compiled','native']){
  const heat=environment(390,'?heatmap=1');const hidden=kind==='compiled'?compiledController(factory,heat):nativeIntro(heat.document,heat.window);
  check(kind==='compiled'?hidden.tree===null:heat.document.body.children.length===0,kind+' não exibe intro no heatmap.');hidden.dispose();
  const slow=environment(1440);const controller=kind==='compiled'?compiledController(factory,slow):nativeIntro(slow.document,slow.window);
  for(const [key,timer]of slow.timers)if(timer.delay===4100)slow.timers.delete(key);
  slow.advance(5999,()=>controller.flush?.());check(kind==='compiled'?controller.tree!==null:slow.document.body.children.length===1,kind+' conserva fallback até 5999ms.');
  slow.advance(1,()=>controller.flush?.());check(kind==='compiled'?controller.tree===null:slow.document.body.children.length===0,kind+' fallback encerra em 6000ms sem depender do load da imagem.');controller.dispose();
  const resized=environment(1440,'',true);const resizing=kind==='compiled'?compiledController(factory,resized):nativeIntro(resized.document,resized.window);
  resized.advance(1000,()=>resizing.flush?.());resized.resize(390);resizing.flush?.();
  check(kind==='compiled'?resizing.tree.props.children.props.src.endsWith('intro-mobile.gif'):resized.document.body.children[0].children[0].src.endsWith('intro-mobile.gif'),kind+' acompanha mudança para mobile com listener legado.');
  resized.advance(2000,()=>resizing.flush?.());resized.resize(1440);resizing.flush?.();resized.advance(3000,()=>resizing.flush?.());
  check(kind==='compiled'?resizing.tree===null:resized.document.body.children.length===0,kind+' mantém teto de 6000ms apesar de reiniciar duração na mudança de viewport.');resizing.dispose();
}

const routes=JSON.parse(fs.readFileSync(path.join(published,'_app','routes.json'),'utf8'));
const introRoutes=[];
for(const filename of walk(original).filter(name=>name.endsWith('.html'))){
  const html=fs.readFileSync(filename,'utf8'),references=[...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(match=>match[1].split('?')[0]);
  if(!references.some(reference=>factories.has(reference)))continue;
  const route=('/'+path.relative(original,filename).replaceAll('\\','/')).replace(/\/index\.html$/,'')||'/';introRoutes.push(route);
  const snapshot=fs.readFileSync(path.join(published,'_app','pages',routes[route]),'utf8');
  for(const reference of references.filter(value=>factories.has(value)))check(snapshot.includes(reference),'Snapshot mantém runtime da intro em '+route);
  check(!snapshot.includes('/assets/intro.js'),'Página legada não recebe uma segunda intro: '+route);
}
const expectedRoutes=['/','/cadastro/cliente','/catalogo','/login/administrador','/login/cliente','/login/recuperar','/login/vendedor','/produtos-e-servicos'];
check(JSON.stringify(introRoutes.sort())===JSON.stringify(expectedRoutes.sort()),'Oito rotas originais com intro estão identificadas.');
const portable=path.join(root,'.runtime','php83','php.exe'),php=process.env.PHP_BINARY||(fs.existsSync(portable)?portable:'php');
for(const [role,recovery]of [['auto',false],['client',false],['admin',false],['seller',false],['admin',true]]){
  const html=execFileSync(php,['-n','-r','$role=$argv[1];$recovery=$argv[2]==="1";$csrf="fixture";function h($value){return htmlspecialchars((string)$value,ENT_QUOTES,"UTF-8");}require $argv[3];',role,recovery?'1':'0',path.join(published,'_app','views','login.php')],{encoding:'utf8'});
  check((html.match(/src="\/assets\/intro\.js\?v=1"/g)||[]).length===1,'Tela PHP '+role+'/'+recovery+' carrega exatamente uma intro.');
  check(html.includes('/assets/intro.css?v=1')&&html.includes('/assets/intro.js?v=1" defer'),'CSS e script defer da intro estão ligados à tela PHP.');
}
check(!fs.readFileSync(path.join(published,'_app','views','dashboard.php'),'utf8').includes('/assets/intro.'),'Painéis sem intro na origem não recebem intro extra.');
const css=fs.readFileSync(path.join(published,'assets','intro.css'),'utf8');
for(const style of ['position: fixed','inset: 0','z-index: 60','background: #000','width: 100%','height: 100%','object-fit: cover'])check(css.includes(style),'Estilo original preservado: '+style);
check(!/transition|animation|prefers-reduced-motion/.test(css),'Nenhum fade/duração/redução de movimento extra é inventado.');
const report={ok:true,checks,assets,compiledFactoriesPreserved:factories.size,originalRoutes:introRoutes,nativeLoginRoutesRestored:['/login','/login/cliente','/login/administrador','/login/vendedor','/login/recuperar'],timing:{durationMs:4100,fallbackMs:6000,mobileMaxWidth:1024},browserAutomationUsed:false,productionRequests:0};
fs.writeFileSync(path.join(root,'docs','VERIFICACAO_INTROS.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
