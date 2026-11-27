/* Client portal compatibility fixes. Original Next views, API contracts and intros remain in use. */
((root) => {
 'use strict';
 const PENDING_KEY='megabox:registration:pending';
 const PENDING_TTL=24*60*60*1000;
 let memoryPending=null;
 const pendingRequests=new Set();
 const normalizeEmail=value=>String(value||'').trim().toLowerCase();
 function cancelBranch(state){state.generation=(state.generation||0)+1;state.controller?.abort();state.controller=null;}
 async function loadBranch(options){
  const {state,branchId,fetchWithToken,base='',email='',mapShipment=value=>value,onShipments,onProfile,onBranchChange=()=>{},onError=()=>{}}=options;
  const changed=state.branchId!==branchId;
  cancelBranch(state);state.branchId=branchId;
  const generation=state.generation;
  const controller=typeof AbortController==='function'?new AbortController():null;
  state.controller=controller;
  const active=()=>state.generation===generation&&!controller?.signal.aborted;
  // Hide data belonging to the previous selection before any asynchronous work.
  onShipments([]);onProfile({});onError(null);if(changed)onBranchChange();
  if(!branchId)return [];
  try{
   const init=controller?{signal:controller.signal}:{};
   const [shipments,profile]=await Promise.all([
    fetchWithToken(`${base}/api/shipments?branchId=${encodeURIComponent(branchId)}`,init),
    fetchWithToken(`${base}/api/clients/me?branchId=${encodeURIComponent(branchId)}`,init)
   ]);
   if(!active())return [];
   if(!shipments.ok||!profile.ok)throw Error([shipments.status,profile.status].includes(401)?'Sua sessão expirou. Entre novamente para continuar.':'Não foi possível carregar os dados da filial selecionada. Tente novamente.');
   const [shipmentData,profileData]=await Promise.all([shipments.json(),profile.json()]);
   if(!active())return [];
   if(!Array.isArray(shipmentData?.items)||!profileData||typeof profileData!=='object'||Array.isArray(profileData))throw Error('Os dados da filial não puderam ser carregados. Tente novamente.');
   const items=shipmentData.items.map(mapShipment),value=profileData;
   const profileValue={branchName:value.branchName??value.razaoSocial??value.company??'',responsavel:value.responsavel??value.responsavel_nome??value.name??'',razaoSocial:value.razaoSocial??value.razao_social??value.company??'',cnpj:value.cnpj??value.cnpj_numero??'',endereco:value.endereco??value.endereco_completo??value.city??'',city:value.city??value.endereco??'',telefone:value.telefone??value.phone??'',email:value.email??email,status:value.status??''};
   onShipments(items);onProfile(profileValue);return items;
  }catch(error){
   if(!active()||error?.name==='AbortError')return [];
   onShipments([]);onProfile({});
   throw Error(error?.message?.startsWith('Sua sessão')||error?.message?.startsWith('Não foi possível')||error?.message?.startsWith('Os dados')?error.message:'Não foi possível carregar os dados da filial selecionada. Verifique sua conexão e tente novamente.');
  }finally{if(active())state.controller=null;}
 }
 function readPending(storage,now){
  let value=memoryPending;
  try{const raw=storage?.getItem(PENDING_KEY);if(raw)value=JSON.parse(raw);}catch{}
  if(!value||typeof value.uid!=='string'||!value.uid||typeof value.email!=='string'||!Number.isFinite(value.createdAt)||now-value.createdAt<0||now-value.createdAt>PENDING_TTL){
   memoryPending=null;try{storage?.removeItem(PENDING_KEY);}catch{}return null;
  }
  return {uid:value.uid,email:normalizeEmail(value.email),createdAt:value.createdAt};
 }
 function savePending(storage,user,email,now){
  // Never persist passwords, invitation tokens, Firebase ID tokens or form data.
  memoryPending={uid:String(user.uid),email:normalizeEmail(email),createdAt:now};
  try{storage?.setItem(PENDING_KEY,JSON.stringify(memoryPending));}catch{}
 }
 function clearPending(storage){memoryPending=null;try{storage?.removeItem(PENDING_KEY);}catch{}}
 async function registerImpl(options){
  const {firebase,auth,form,inviteToken,fetch:request=root.fetch.bind(root),base='',storage,now=Date.now()}=options;
  async function call(url,init){try{return await request(url,init);}catch{throw Error('Falha de conexão. Seus dados de acesso foram mantidos. Tente novamente com a mesma senha e o link do convite.');}}
  const email=normalizeEmail(form.email),pending=readPending(storage,now);
  let user,resuming=false;
  if(pending&&pending.email===email){
   // Prove control with the password typed now; a storage hint never authenticates.
   let credential;try{credential=await firebase.signInWithEmailAndPassword(auth,email,form.password);}catch(error){if(['auth/invalid-credential','auth/wrong-password','auth/user-not-found'].includes(error?.code))throw Error('Confira o e-mail e a senha usados na primeira tentativa de cadastro.');if(error?.code==='auth/network-request-failed')throw Error('Falha de conexão. Tente novamente para retomar seu cadastro.');throw error;}
   user=credential.user;resuming=true;
   if(user.uid!==pending.uid||normalizeEmail(user.email)!==email){await firebase.signOut(auth);throw Error('Não foi possível confirmar esta retomada. Entre pela área do cliente ou solicite ajuda ao vendedor.');}
  }else{
   try{user=(await firebase.createUserWithEmailAndPassword(auth,email,form.password)).user;}
   catch(error){if(error?.code==='auth/email-already-in-use')throw Error('Este e-mail já possui uma conta. Entre na área do cliente. Para retomar um cadastro interrompido, use o mesmo navegador e o link do convite.');throw error;}
   savePending(storage,user,email,now);
  }
  const claims=(await firebase.getIdTokenResult(user,true)).claims||{};
  const role=claims.role;
  if(role==='admin'||role==='seller'){await firebase.signOut(auth);throw Error('Esta conta possui acesso à equipe. Use a área administrativa ou a área do vendedor.');}
  const idToken=await user.getIdToken(true);
  if(resuming){
   const response=await call(`${base}/api/clients/me/branches`,{headers:{Authorization:`Bearer ${idToken}`}});
   if(response.ok){
    const data=await response.json();
    if(!Array.isArray(data?.items))throw Error('Não foi possível verificar seu cadastro. Tente novamente.');
    if(data.items.length){
     if(role!=='client'&&role!=='partner')throw Error('Não foi possível confirmar seu perfil de cliente. Entre novamente ou procure o vendedor.');
     clearPending(storage);return {completed:true,resumed:true};
    }
    if(role==='client'||role==='partner')throw Error('Sua conta já está ativa, mas não encontramos uma filial. Entre na área do cliente ou procure o vendedor.');
   }else if(![401,403,404].includes(response.status)||role==='client'||role==='partner'){
    throw Error('Não foi possível verificar seu cadastro. Verifique a conexão e tente novamente.');
   }
  }
  // Keep the Firebase account on every failure; registration can be resumed safely.
  const response=await call(`${base}/api/auth/register`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${idToken}`},body:JSON.stringify({token:inviteToken,responsavel:form.responsavel,razaoSocial:form.razaoSocial,cnpj:form.cnpj,endereco:form.endereco,telefone:form.telefone})});
  if(!response.ok){let message='Não foi possível concluir o cadastro. Seus dados de acesso foram mantidos. Tente novamente com a mesma senha e este link de convite.';try{const data=await response.json();if(typeof data?.message==='string')message=data.message+' Tente novamente com a mesma senha e o link do convite.';else if(typeof data?.error==='string')message=data.error+' Tente novamente com a mesma senha e o link do convite.';}catch{}throw Error(message);}
  await user.getIdToken(true);clearPending(storage);return {completed:true,resumed:resuming};
 }
 async function register(options){const email=normalizeEmail(options.form.email);if(pendingRequests.has(email))throw Error('Seu cadastro está sendo enviado. Aguarde um instante.');pendingRequests.add(email);try{return await registerImpl(options);}finally{pendingRequests.delete(email);}}
 function authStatus({jsx,auth,fallback,loading}){
  const style={minHeight:'100vh',display:'grid',placeItems:'center',padding:'24px',background:'#f4f0f8',fontFamily:'inherit',color:'#2d2436'};
  if(loading)return jsx('main',{style,role:'status','aria-live':'polite',children:jsx('p',{children:'Verificando seu acesso…'})});
  const linkStyle={display:'inline-block',padding:'12px 18px',borderRadius:'999px',background:'#730790',color:'#fff',textDecoration:'none',border:0,font:'inherit',cursor:'pointer'};
  return jsx('main',{style,children:jsx('section',{style:{maxWidth:'520px',background:'#fff',borderRadius:'28px',padding:'32px',boxShadow:'0 16px 60px #31004012'},children:[jsx('img',{src:'/imagens_megabox/logo%20minimalista.png',alt:'Grupo Megabox',width:140,height:70,style:{objectFit:'contain'}}),jsx('h1',{children:'Vamos retomar seu acesso'}),jsx('p',{role:'alert',children:'Seu login foi reconhecido, mas o perfil do portal ainda não foi confirmado. Se o cadastro foi interrompido, reabra o link de convite recebido e informe a mesma senha.'}),jsx('div',{style:{display:'flex',gap:'12px',flexWrap:'wrap'},children:[jsx('button',{type:'button',style:linkStyle,onClick:()=>root.location.reload(),children:'Verificar novamente'}),jsx('a',{href:'/cadastro/cliente/',style:{...linkStyle,background:'#f1e5f5',color:'#730790'},children:'Retomar cadastro'}),jsx('button',{type:'button',style:{...linkStyle,background:'#f1e5f5',color:'#730790'},onClick:async()=>{try{await auth.signOutUser();root.location.assign(fallback);}catch{root.location.reload();}},children:'Sair e entrar novamente'})]}),jsx('p',{style:{fontSize:'13px',color:'#6b6173'},children:'O link de convite é necessário para concluir o cadastro. Se o problema continuar, procure seu vendedor.'})]})});
 }
 root.MegaboxClientSupport={loadBranch,cancelBranch,register,authStatus};
})(typeof window==='object'?window:globalThis);
