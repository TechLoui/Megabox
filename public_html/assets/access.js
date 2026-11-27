(() => {'use strict';
 const form=document.querySelector('#access-form');
 document.querySelector('#show-password')?.addEventListener('click',event=>{
  const input=document.querySelector('#password'),show=input.type==='password';input.type=show?'text':'password';
  event.currentTarget.textContent=show?'Ocultar':'Mostrar';event.currentTarget.setAttribute('aria-label',show?'Ocultar senha':'Mostrar senha');event.currentTarget.setAttribute('aria-pressed',String(show));
 });
 if(!form)return;
 const button=form.querySelector('[type=submit]'),message=document.querySelector('#access-message');let busy=false;
 function status(text,success=false){message.textContent=text;message.className=success?'success':'';message.setAttribute('role',success?'status':'alert');if(text)message.focus();}
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy||button.dataset.previewDisabled)return;
  busy=true;const label=button.textContent;button.disabled=true;button.textContent=form.dataset.endpoint.endsWith('/recover')?'Enviando…':'Entrando…';form.setAttribute('aria-busy','true');message.textContent='';
  try{
   let response;try{response=await fetch(form.dataset.endpoint,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))});}catch{throw Error('Falha de conexão. Verifique sua internet e tente novamente.');}
   let data;try{data=await response.json();}catch{throw Error('O portal não respondeu como esperado. Tente novamente em instantes.');}
   if(!data||typeof data!=='object'||Array.isArray(data))throw Error('O portal não respondeu como esperado. Tente novamente em instantes.');
   if(response.status===419){
    let refreshed=false;try{const session=await fetch('/_system/session',{credentials:'same-origin',cache:'no-store'}),fresh=await session.json();if(session.ok&&fresh.csrf){form.elements.namedItem('csrf').value=fresh.csrf;refreshed=true;}}catch{}
    throw Error(refreshed?'Sua sessão de acesso foi renovada. Confira os dados e tente novamente.':'Sua sessão expirou. Atualize a página e tente novamente.');
   }
   if(!response.ok)throw Error(data.error||data.message||'Não foi possível continuar. Tente novamente.');
   if(data.redirect){const target=new URL(data.redirect,window.location.href);if(target.origin!==window.location.origin)throw Error('Não foi possível abrir o painel. Atualize a página e tente novamente.');window.location.assign(target.href);return;}
   status(data.message||'Solicitação concluída.',true);
  }catch(error){status(error.message||'Não foi possível continuar. Tente novamente.');}
  finally{busy=false;button.disabled=false;button.textContent=label;form.setAttribute('aria-busy','false');}
 });
})();
