(() => {'use strict';
 const form=document.querySelector('#access-form');
 document.querySelector('#show-password')?.addEventListener('click',event=>{
  const input=document.querySelector('#password'),show=input.type==='password';input.type=show?'text':'password';
  event.currentTarget.textContent=show?'Ocultar':'Mostrar';event.currentTarget.setAttribute('aria-label',show?'Ocultar senha':'Mostrar senha');event.currentTarget.setAttribute('aria-pressed',String(show));
 });
 if(!form)return;
 const button=form.querySelector('[type=submit]'),buttonLabel=button.querySelector('span')||button,message=document.querySelector('#access-message');
 let busy=false,navigating=false,clientAuthPromise;
 function status(text,success=false){message.textContent=text;message.className=success?'success':'';message.setAttribute('role',success?'status':'alert');if(text)message.focus();}
 function clientAuth(){
  if(window.MegaboxClientAuth?.signIn)return Promise.resolve(window.MegaboxClientAuth);
  if(clientAuthPromise)return clientAuthPromise;
  clientAuthPromise=new Promise((resolve,reject)=>{
   const src=new URL(form.dataset.clientAuthSrc,window.location.href);
   if(src.origin!==window.location.origin||src.pathname!=='/assets/client-auth.js'){reject(Error('Não foi possível preparar o portal. Atualize a página.'));return;}
   const script=document.createElement('script');script.src=src.href;script.async=true;
   const timer=window.setTimeout(()=>{script.remove();reject(Error('O acesso do cliente demorou para carregar. Tente novamente.'));},20000);
   script.onload=()=>{window.clearTimeout(timer);window.MegaboxClientAuth?.signIn?resolve(window.MegaboxClientAuth):reject(Error('Não foi possível preparar o portal. Atualize a página.'));};
   script.onerror=()=>{window.clearTimeout(timer);script.remove();reject(Error('Falha de conexão ao carregar o portal. Tente novamente.'));};
   document.head.appendChild(script);
  }).catch(error=>{clientAuthPromise=null;throw error;});
  return clientAuthPromise;
 }
 const profiles={
  admin:{path:'/painel/administrador',label:'Administração',title:'Seu painel está pronto.',description:'Organização e controle para movimentar o negócio.'},
  seller:{path:'/painel/vendedor',label:'Área comercial',title:'Boas conexões começam aqui.',description:'Seus clientes e suas entregas, no mesmo lugar.'},
  client:{path:'/painel/cliente',label:'Área do cliente',title:'Seu portal está pronto.',description:'Acompanhe suas entregas e encontre seus documentos.'}
 };
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy||navigating||button.dataset.previewDisabled)return;
  busy=true;const label=buttonLabel.textContent,fields=Object.fromEntries(new FormData(form));button.disabled=true;buttonLabel.textContent=form.dataset.endpoint.endsWith('/recover')?'Enviando…':'Entrando…';form.setAttribute('aria-busy','true');message.textContent='';
  try{
   let response;try{response=await fetch(form.dataset.endpoint,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(fields)});}catch{throw Error('Falha de conexão. Verifique sua internet e tente novamente.');}
   let data;try{data=await response.json();}catch{throw Error('O portal não respondeu como esperado. Tente novamente em instantes.');}
   if(!data||typeof data!=='object'||Array.isArray(data))throw Error('O portal não respondeu como esperado. Tente novamente em instantes.');
   if(response.status===419){
    let refreshed=false;try{const session=await fetch('/_system/session',{credentials:'same-origin',cache:'no-store'}),fresh=await session.json();if(session.ok&&fresh.csrf){form.elements.namedItem('csrf').value=fresh.csrf;refreshed=true;}}catch{}
    throw Error(refreshed?'Sua sessão de acesso foi renovada. Confira os dados e tente novamente.':'Sua sessão expirou. Atualize a página e tente novamente.');
   }
   if(!response.ok)throw Error(typeof data.error==='string'?data.error:typeof data.message==='string'?data.message:'Não foi possível continuar. Tente novamente.');
   if(data.csrf)form.elements.namedItem('csrf').value=data.csrf;
   if(data.redirect){
    const profile=profiles[data.role];let target=new URL(data.redirect,window.location.href);
    if(!profile||target.origin!==window.location.origin||target.pathname.replace(/\/$/,'')!==profile.path||target.search||target.hash)throw Error('Não foi possível abrir o painel. Atualize a página e tente novamente.');
    if(data.role==='client'){
     buttonLabel.textContent='Preparando seu portal…';
     let config;try{config=JSON.parse(document.querySelector('#client-auth-config').textContent);}catch{throw Error('Não foi possível preparar o portal. Atualize a página.');}
     const firebase=await clientAuth();
     const result=await firebase.signIn({email:fields.email,password:fields.password,expectedUid:data.uid,config});
     target=new URL(result.redirect,window.location.href);
     if(target.origin!==window.location.origin||target.pathname.replace(/\/$/,'')!==profile.path||(target.search&&target.search!=='?selectBranch=1')||target.hash)throw Error('Não foi possível abrir o portal. Tente novamente.');
    }
    document.body.dataset.profile=data.role;
    for(const [selector,text]of [['#access-profile-label',profile.label],['#access-title',profile.title],['#access-description',profile.description]]){const element=document.querySelector(selector);if(element)element.textContent=text;}
    const password=document.querySelector('#password');if(password)password.value='';
    buttonLabel.textContent='Acesso confirmado';status('Tudo pronto. Abrindo seu painel…',true);
    if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)await new Promise(resolve=>window.setTimeout(resolve,750));
    navigating=true;window.location.assign(target.href);return;
   }
   status(data.message||'Solicitação concluída.',true);
  }catch(error){navigating=false;status(error.message||'Não foi possível continuar. Tente novamente.');}
  finally{busy=false;if(!navigating){button.disabled=false;buttonLabel.textContent=label;form.setAttribute('aria-busy','false');}}
 });
})();
