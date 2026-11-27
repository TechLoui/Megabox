import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
const root=new URL('../',import.meta.url),source=await readFile(new URL('public_html/assets/access.js',root),'utf8');let checks=0;
const check=(value,label)=>{assert.ok(value,label);checks++;};
const response=(data,status=200)=>({ok:status>=200&&status<300,status,json:async()=>data});
function runtime({endpoint='/_system/login',preview=false,request=async()=>response({error:'Credenciais inválidas'},401)}={}){
 const events={},calls=[],redirects=[];const element=()=>({textContent:'',dataset:{},attributes:{},setAttribute(key,value){this.attributes[key]=value;},focus(){this.focused=true;},addEventListener(name,fn){events[name]=fn;}});
 const button=element();button.textContent='Entrar no painel';button.dataset=preview?{previewDisabled:'true'}:{};const message=element(),password={type:'password',value:'private-password'},csrf={value:'fixture-csrf'},toggle=element();
 const form={...element(),dataset:{endpoint},querySelector:()=>button,elements:{namedItem:()=>csrf}};form.addEventListener=(name,fn)=>events['form:'+name]=fn;
 class FormData{constructor(){return [['email','fixture@example.test'],['password',password.value],['csrf',csrf.value]][Symbol.iterator]();}}
 const window={location:{href:'https://example.test/login/administrador/',origin:'https://example.test',assign:url=>redirects.push(url)}};
 vm.runInNewContext(source,{document:{querySelector:selector=>({'#access-form':form,'#show-password':toggle,'#password':password,'#access-message':message}[selector])},window,URL,FormData,fetch:async(...args)=>{calls.push(args);return request(...args);},Error});
 return {button,message,password,csrf,toggle,form,calls,redirects,submit:()=>events['form:submit']({preventDefault(){}}),togglePassword:()=>events.click({currentTarget:toggle})};
}
let rt=runtime();await rt.submit();check(rt.message.textContent==='Credenciais inválidas'&&rt.message.focused,'API errors are visible and focused');check(rt.password.value==='private-password'&&rt.button.disabled===false,'failed submission preserves typed password for retry');
check(rt.calls[0][1].method==='POST'&&rt.calls[0][1].credentials==='same-origin','credentials sent in same-origin POST body');
rt.togglePassword();check(rt.password.type==='text'&&rt.toggle.attributes['aria-pressed']==='true','password visibility announces pressed state');rt.togglePassword();check(rt.password.type==='password','password visibility can be restored');
let resolve;rt=runtime({request:()=>new Promise(value=>resolve=value)});const first=rt.submit();await rt.submit();check(rt.calls.length===1&&rt.form.attributes['aria-busy']==='true'&&rt.button.textContent==='Entrando…','double click cannot duplicate login request');resolve(response({ok:true,redirect:'/painel/administrador/'}));await first;check(rt.redirects[0]==='https://example.test/painel/administrador/','successful login reaches same-origin PHP panel');
rt=runtime({request:async()=>{throw Error('offline');}});await rt.submit();check(rt.message.textContent.includes('Falha de conexão'),'network failure has useful retry message');
rt=runtime({request:async()=>({ok:false,status:502,json:async()=>{throw Error('Unexpected token <');}})});await rt.submit();check(rt.message.textContent.includes('não respondeu como esperado')&&!rt.message.textContent.includes('Unexpected token'),'HTML backend errors do not expose parser details');
rt=runtime({request:async url=>url==='/_system/session'?response({csrf:'renewed'}):response({error:'csrf'},419)});await rt.submit();check(rt.csrf.value==='renewed'&&rt.calls.length===2&&rt.message.textContent.includes('foi renovada'),'expired CSRF refreshes token without resubmitting credentials');
check(rt.calls[1][1].cache==='no-store'&&rt.calls[1][1].body===undefined,'session refresh is read-only and contains no password');
rt=runtime({request:async url=>url==='/_system/session'?Promise.reject(Error('offline')):response({error:'csrf'},419)});await rt.submit();check(rt.message.textContent.includes('Atualize a página'),'failed CSRF refresh asks for reload');
rt=runtime({endpoint:'/_system/recover',request:async()=>response({message:'Se a conta existir, as instruções serão enviadas.'})});await rt.submit();check(rt.message.className==='success'&&rt.message.attributes.role==='status','recovery success remains generic and accessible');
rt=runtime({preview:true});await rt.submit();check(rt.calls.length===0,'read-only recovery preview sends no request');
rt=runtime({request:async()=>response({redirect:'https://foreign.test/collect'})});await rt.submit();check(rt.redirects.length===0,'server cannot redirect credentials flow to foreign origin');
const php=fileURLToPath(new URL('.runtime/php83/php.exe',root)),view=fileURLToPath(new URL('public_html/_app/views/login.php',root)).replaceAll('\\','/');
function render(recovery,role,profile,readOnly=false){return execFileSync(php,['-r',`function h($value){return htmlspecialchars($value,ENT_QUOTES,'UTF-8');}$recovery=${recovery?'true':'false'};$role='${role}';$csrf='fixture';$config=['read_only'=>${readOnly?'true':'false'}];$_GET=['perfil'=>'${profile}'];include '${view}';`],{encoding:'utf8'});}
const staff=render(false,'seller',''),recover=render(true,'admin','vendedor',true);
check(staff.includes('method="post" action="/_system/login"')&&!staff.includes('method="get"'),'missing JavaScript never sends password through GET');
check(staff.includes('/login/recuperar/?perfil=vendedor'),'seller recovery preserves return area');
check(recover.includes('href="/login/vendedor/">← Voltar para entrar')&&recover.includes('data-preview-disabled="true"'),'recovery returns to selected role and shows preview state');
check(staff.includes('aria-controls="password"')&&staff.includes('autocomplete="current-password"')&&staff.includes('<h1 id="access-title">'),'semantic labels and keyboard targets are present');
check(staff.includes('/assets/intro.js?v=1')&&staff.includes('access.js?v='),'original intro retained and updated UI cache busted');
console.log(JSON.stringify({ok:true,checks,verified:['actual access script DOM states','POST/password protection','busy/keyboard/error feedback','read-only recovery','CSRF renewal without auto retry','PHP view role navigation and original intro']},null,2));
