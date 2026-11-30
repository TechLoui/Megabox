const MegaboxAdminData = (() => {
  const recognizedRoles = new Set(['admin','seller','client']);
  function findClient(clients,id) {
    if (id === undefined || id === null || id === '') return undefined;
    const exact=clients.find(client=>client && client.id===id);
    if (exact) return exact;
    const branches=clients.filter(client=>client && (client.accountId || client.id)===id);
    return branches.find(client=>client.isMainBranch) || branches[0];
  }
  function shipmentSelection(clients,shipment) {
    const branchId=shipment.clientBranchId || shipment.clientId || '';
    const matched=clients.find(client=>client && client.id===branchId);
    return {branchId,accountId:shipment.clientAccountId || matched?.accountId || matched?.id || branchId};
  }
  function branchLabel(client) {
    const name=client.branchName || (client.isMainBranch ? 'Matriz' : '') || client.razaoSocial || client.company || client.responsavel || client.name || client.email || client.id || '';
    const location=client.city || client.endereco || '';
    return name + (location ? ` (${location})` : '') + (client.cnpj ? ` - CNPJ ${client.cnpj}` : '');
  }
  function roleUpdate(currentRole,selectedRole) {
    const current=currentRole==='partner'?'client':currentRole;
    return recognizedRoles.has(selectedRole) && selectedRole!==current ? selectedRole : undefined;
  }
  function withCurrentOption(values,current) {
    const key=value=>typeof value==='object'?value.value:value;
    return current!==undefined && current!==null && current!=='' && !values.some(value=>String(key(value))===String(current)) ? [{value:current,label:String(current)+' (atual)'},...values] : values;
  }
  function storedDate(value) {
    if (!value) return '—';
    const text=String(value);
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(text)) return text;
    const date=new Date(/^\d{4}-\d{2}-\d{2}$/.test(text)?text+'T12:00:00':text);
    return Number.isNaN(date.getTime())?text:date.toLocaleDateString('pt-BR');
  }
  function maskEta(value) {
    const digits=String(value).replace(/\D/g,'').slice(0,8);
    return digits.length<=2?digits:digits.length<=4?digits.slice(0,2)+'/'+digits.slice(2):digits.slice(0,2)+'/'+digits.slice(2,4)+'/'+digits.slice(4);
  }
  function selectPhotoFiles(existingCount,current,incoming,append=true) {
    const capacity=Math.max(0,3-existingCount-(append?current.length:0));
    const additions=Array.from(incoming).slice(0,capacity);
    return {files:append?[...current,...additions]:additions,rejected:Math.max(0,incoming.length-capacity)};
  }
  function documentFile(document) {
    if(typeof document==='string')return {path:document,name:document.split('/').pop() || 'Documento'};
    const value=document && typeof document==='object'?document:{};
    const first=keys=>keys.map(key=>typeof value[key]==='string'?value[key].trim():'').find(Boolean) || '';
    const path=first(['path','storagePath','url','downloadUrl']);
    return {path,name:first(['name','filename']) || 'Documento'};
  }
  function friendlyError(message,status=0) {
    const text=String(message || '').trim();
    const known={
      'Forbidden':'Seu perfil não tem permissão para esta operação.',
      'Not found':'O registro não foi encontrado. Atualize a lista e tente novamente.',
      'Invite not found':'Este convite não está mais disponível.',
      'Invite expired':'Este convite expirou. Gere um novo link para o cliente.',
      'Invite not active':'Este convite já foi utilizado ou está inativo.',
      'Invite does not match user':'O e-mail informado não corresponde ao e-mail do convite.',
      'Cannot demote current admin':'Você não pode remover seu próprio perfil de administrador.',
      'Cannot disable current admin':'Você não pode desativar o seu próprio acesso.',
      'Cannot remove last admin':'Mantenha pelo menos um administrador ativo no painel.',
      'CNPJ already exists':'Já existe um cadastro com este CNPJ.',
      'auth/email-already-exists':'Já existe um usuário com este e-mail.',
      'EMAIL_EXISTS':'Já existe um usuário com este e-mail.',
      'auth/user-not-found':'O usuário não foi encontrado. Atualize a lista e tente novamente.'
    };
    if(status===401)return 'Sua sessão expirou. Entre novamente para continuar.';
    return known[text] || text || (status===403?'Seu perfil não tem permissão para esta operação.':`Não foi possível concluir a operação${status?` (HTTP ${status})`:''}.`);
  }
  function issues(shipment) {
    const reports=(Array.isArray(shipment.issueReports)?shipment.issueReports:[]).map((raw,index)=>{
      const value=raw && typeof raw==='object'?raw:{};
      const description=typeof value.description==='string'?value.description.trim():'';
      const photos=(Array.isArray(value.photos)?value.photos:[]).map(photo=>typeof photo==='string'?photo.trim():'').filter(Boolean);
      if (!description && !photos.length) return null;
      return {
        id:typeof value.id==='string' && value.id.trim()?value.id.trim():`issue-${index+1}`,
        description:description || 'Problema reportado',photos,
        createdAt:typeof value.createdAt==='string'?value.createdAt:'',
        updatedAt:typeof value.updatedAt==='string'?value.updatedAt:'',
        createdBy:typeof value.createdBy==='string'?value.createdBy:'',resolved:Boolean(value.resolved),
        resolvedAt:typeof value.resolvedAt==='string'?value.resolvedAt:'',
        resolvedBy:typeof value.resolvedBy==='string'?value.resolvedBy:'',
        resolutionNote:typeof value.resolutionNote==='string'?value.resolutionNote:''
      };
    }).filter(Boolean);
    if (reports.length) return reports;
    const description=typeof shipment.issueDescription==='string'?shipment.issueDescription.trim():'';
    const photos=(Array.isArray(shipment.issuePhotos)?shipment.issuePhotos:[]).map(photo=>typeof photo==='string'?photo.trim():'').filter(Boolean);
    if (!description && !photos.length) return [];
    const date=typeof shipment.updatedAt==='string'?shipment.updatedAt:typeof shipment.createdAt==='string'?shipment.createdAt:'';
    return [{id:'legacy-issue',description:description || 'Problema reportado',photos,createdAt:date,updatedAt:date,resolved:false}];
  }
  function createSignedCache({now=Date.now,ttl=14*60*1000}={}) {
    const entries=new Map(),pending=new Map();
    return {
      get(key,loader) {
        const entry=entries.get(key);
        if (entry && entry.expiresAt>now()) return Promise.resolve(entry.value);
        if (pending.has(key)) return pending.get(key);
        const request=Promise.resolve().then(loader).then(value=>{entries.set(key,{value,expiresAt:now()+ttl});return value;}).finally(()=>pending.delete(key));
        pending.set(key,request);return request;
      },
      peek(key) {const entry=entries.get(key);return entry && entry.expiresAt>now()?entry.value:undefined;},
      invalidate(key) {entries.delete(key);},
      clear() {entries.clear();}
    };
  }
  function createReloadCoordinator(run) {
    let active=null,queued=false,revision=0;
    return {
      reload({force=false}={}) {
        if(active){if(force){revision++;queued=true;}return active;}
        revision++;
        active=Promise.resolve().then(async()=>{
          let result,failure;
          try {
            do {
              queued=false;const cycle=revision;
              try {result=await run({isCurrent:()=>cycle===revision});failure=null;}
              catch(error){failure=error;}
            } while(queued);
            if(failure)throw failure;
            return result;
          } finally {active=null;}
        });
        return active;
      },
      isLoading:()=>active!==null
    };
  }
  function createImageScheduler({observerFactory=null,load,isReady=()=>false}) {
    let observer=null;const observed=new Set();
    const start=image=>{if(image.dataset.resolving)return;delete image.dataset.observed;load(image);};
    return {
      schedule(image,{immediate=false}={}) {
        if(image.dataset.resolving || image.dataset.observed)return;
        if(immediate || !observerFactory || isReady(image)){start(image);return;}
        if(!observer)observer=observerFactory(entries=>{
          for(const entry of entries)if(entry.isIntersecting){
            observer?.unobserve(entry.target);observed.delete(entry.target);delete entry.target.dataset.observed;
            if(entry.target.isConnected!==false)start(entry.target);
          }
        });
        image.dataset.observed='1';observed.add(image);observer.observe(image);
      },
      reset() {observer?.disconnect();observer=null;for(const image of observed)delete image.dataset.observed;observed.clear();}
    };
  }
  function inviteState(invite,now=Date.now()) {
    const raw=String(invite.status || 'active').toLowerCase();
    const used=raw==='used' || raw==='completed' || Boolean(invite.usedAt || invite.registeredAt);
    const expiry=Date.parse(invite.expiresAt || '');
    const expired=raw==='expired' || Number.isFinite(expiry) && expiry<now;
    return used?{label:'Cadastro concluído',tone:'green',pending:false}:expired?{label:'Expirado',tone:'orange',pending:false}:invite.openedAt?{label:'Aberto',tone:'',pending:true}:{label:'Não aberto',tone:'neutral',pending:true};
  }
  async function loadUserPages(request,{maxPages=1000}={}) {
    const users=[],seenTokens=new Set();let token='';
    for (let page=0;page<maxPages;page++) {
      const query=new URLSearchParams({limit:'500'});if(token)query.set('pageToken',token);
      const result=await request('/api/admin/users?'+query);
      const batch=Array.isArray(result?.users)?result.users:Array.isArray(result?.items)?result.items:[];
      users.push(...batch);
      const next=result?.nextPageToken || result?.pageToken || '';
      if (!next) return [...new Map(users.map(user=>[user.uid || user.id,user])).values()];
      if (seenTokens.has(next)) throw new Error('O servidor repetiu a paginação de usuários. A lista não foi substituída por um resultado incompleto.');
      seenTokens.add(next);token=next;
    }
    throw new Error('A consulta de usuários excedeu o limite de paginação. Refine a busca ou tente novamente; a lista anterior foi preservada.');
  }
  function reportData(report) {
    const leads=Array.isArray(report?.leads)?report.leads:[];
    const grouping=values=>{
      const counts=new Map();values.forEach(value=>counts.set(value,(counts.get(value)||0)+1));
      return [...counts].map(([label,count])=>({label,count,pct:values.length?count/values.length*100:0})).sort((a,b)=>b.count-a.count || a.label.localeCompare(b.label));
    };
    const interests=grouping(leads.map(lead=>String(lead.itemName || lead.itemId || '').trim() || 'Não informado'));
    return {leads,totals:report?.totals || {},interests,pages:grouping(leads.map(lead=>String(lead.page || '/'))),devices:grouping(leads.map(lead=>({desktop:'Desktop',mobile:'Mobile'}[lead.device] || lead.device || 'Não informado')))};
  }
  function csvReport(report) {
    const columns=['data_hora','nome','empresa','email','telefone','cnpj','cidade','estado','interesse','pagina','dispositivo','mensagem','anexos'];
    const rows=reportData(report).leads.map(item=>[item.ts?new Date(item.ts).toLocaleString('pt-BR'):'',item.leadName,item.leadCompany,item.leadEmail,item.leadPhone,item.leadCnpj,item.leadCity,item.leadState,item.itemName || item.itemId || 'Não informado',item.page,item.device,item.leadMessage,item.leadAttachmentsCount]);
    return [columns,...rows].map(row=>row.map(value=>{let text=String(value??'');if(/^[=+\-@\t\r]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';}).join(',')).join('\n');
  }
  function writeReportPDF(doc,report,{logo=null,generatedAt=new Date()}={}) {
    const data=reportData(report),purple=[115,7,144],width=doc.internal.pageSize.getWidth(),height=doc.internal.pageSize.getHeight();
    doc.setFillColor(...purple);doc.rect(0,0,width,76,'F');
    if(logo) {try{doc.addImage(logo,'PNG',40,16,44,44);}catch{}}
    doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(16);doc.text('Relatório do Formulário',96,36);
    doc.setFont('helvetica','normal');doc.setFontSize(10);doc.text(`Período: ${report.fromDay} a ${report.toDay}  |  Gerado em ${generatedAt.toLocaleDateString('pt-BR')}`,96,54);
    const summary=[['Formulários enviados',String(data.totals.quoteFormSubmits || 0)],['Interesses únicos',String(data.interests.length)],['Visitantes únicos',String(data.totals.uniqueVisitors || 0)],['Sessões únicas',String(data.totals.uniqueSessions || 0)],['Visualizações (Home + Catálogo)',String(Number(data.totals.pageViewsHome || 0)+Number(data.totals.pageViewsCatalog || 0))]];
    let y=96;
    const table=(head,body,fontSize=8.5)=>{doc.autoTable({startY:y,head:[head],body:body.length?body:[head.map(()=>'—')],margin:{left:40,right:40,bottom:44},styles:{fontSize,cellPadding:6,textColor:[45,36,54]},headStyles:{fillColor:purple,textColor:[255,255,255]}});y=(doc.lastAutoTable?.finalY || y+30)+24;};
    const breakdown=rows=>rows.map(row=>[row.label,String(row.count),`${row.pct.toFixed(1)}%`]);
    table(['Resumo','Valor'],summary,9);
    table(['Interesse (produto/serviço)','Qtd','%'],breakdown(data.interests.slice(0,20)));
    table(['Página','Qtd','%'],breakdown(data.pages.slice(0,12)),8);
    table(['Dispositivo','Qtd','%'],breakdown(data.devices),8);
    table(['Data/Hora','Nome','Empresa','Email','Telefone','Interesse'],data.leads.map(lead=>[lead.ts?new Date(lead.ts).toLocaleString('pt-BR'):'—',lead.leadName || '—',lead.leadCompany || '—',lead.leadEmail || '—',lead.leadPhone || '—',lead.itemName || lead.itemId || 'Não informado']),7.5);
    const pages=doc.getNumberOfPages();
    for(let page=1;page<=pages;page++){doc.setPage(page);doc.setDrawColor(...purple);doc.setLineWidth(.5);doc.line(40,height-34,width-40,height-34);doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(107,98,117);doc.text('Grupo Megabox',40,height-18);doc.text(`Página ${page} de ${pages}`,width-40,height-18,{align:'right'});}
    return doc;
  }
  return {findClient,shipmentSelection,branchLabel,roleUpdate,withCurrentOption,storedDate,maskEta,selectPhotoFiles,documentFile,friendlyError,issues,createSignedCache,createReloadCoordinator,createImageScheduler,inviteState,loadUserPages,reportData,csvReport,writeReportPDF,isRole:role=>recognizedRoles.has(role)};
})();
if (typeof module === 'object' && module.exports) module.exports=MegaboxAdminData;
if (typeof window !== 'undefined') (() => {
  'use strict';
  const config = window.MEGABOX_ADMIN || {};
  const isAdmin = config.role === 'admin';
  const readOnly = Boolean(config.readOnly);
  const panelBase = '/painel/' + (isAdmin ? 'administrador' : 'vendedor') + '/';
  const $ = (selector, context = document) => context.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const enc = value => encodeURIComponent(String(value ?? ''));
  const icons = {
    plus:'M12 5v14 M5 12h14', search:'M21 21l-5-5 M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16',
    edit:'m16 3 5 5-12 12H4v-5z M14 5l5 5', trash:'M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7',
    eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
    box:'m12 2 10 5-10 5L2 7z M2 7v10l10 5 10-5V7 M12 12v10 M7 4.5l10 5',
    truck:'M3 7h11v10H3z M14 10h4l3 4v3h-7 M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4 M17 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
    users:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.87',
    clock:'M12 8v4l3 2 M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20', check:'m5 12 4 4L19 6',
    close:'M6 6l12 12 M6 18 18 6', download:'M12 3v12 m-5-5 5 5 5-5 M5 16v5h14v-5',
    filter:'M4 7h16 M7 12h10 M10 17h4', link:'M10 13a5 5 0 0 0 7 .5l3-3a5 5 0 0 0-7-7l-2 2 M14 11a5 5 0 0 0-7-.5l-3 3a5 5 0 0 0 7 7l2-2',
    mail:'M3 5h18v14H3z m0 0 9 7 9-7', document:'M14 2H4v20h16V8z M14 2v6h6 M8 13h8 M8 17h5',
    chart:'M3 3v18h18 M7 16v-5 M12 16V7 M17 16v-8', heat:'M12 3c2 5 7 6 7 12a7 7 0 0 1-14 0c0-3 2-6 4-8v5c2-2 3-5 3-9z',
    image:'M3 3h18v18H3z m0 14 5-5 4 4 4-6 5 7 M8 7h.01', refresh:'M20 7v5h-5 M4 17v-5h5 M6 7a7 7 0 0 1 12-2l2 3 M4 16l2 3a7 7 0 0 0 12-2'
  };
  const customIcons = {overview:'overview',box:'catalog',catalog:'catalog',truck:'shipments',shipments:'shipments',users:'clients',clients:'clients',chart:'reports',reports:'reports',heat:'heatmap',heatmap:'heatmap',branches:'branches',profile:'profile',more:'more',refresh:'refresh',theme:'theme',logout:'logout',search:'search',site:'site',collapse:'collapse'};
  const customImage = (name, cls = '') => `<img class="panel-custom-icon${cls ? ' '+esc(cls) : ''}" src="/assets/panel-icons/${enc(name)}.webp?v=${enc(config.iconVersion || '1')}" alt="" aria-hidden="true" width="24" height="24" decoding="async">`;
  const icon = (name, cls = '') => customIcons[name] ? customImage(customIcons[name],cls) : `<svg class="${esc(cls)}" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name] || icons.box}"/></svg>`;
  const button = (text, action, id = '', style = '', glyph = '') => `<button type="button" class="btn ${style}" data-action="${esc(action)}"${id ? ` data-id="${esc(id)}"` : ''}${actionAttributes(action)}>${glyph ? icon(glyph) : ''}${esc(text)}</button>`;
  const actionIcon = (text, action, id, glyph, extra = '') => `<button type="button" class="icon-button ${extra}" data-action="${esc(action)}" data-id="${esc(id)}" title="${esc(text)}" aria-label="${esc(text)}"${actionAttributes(action)}>${icon(glyph)}</button>`;
  const labels = {overview:['Visão geral','Os principais movimentos da sua operação, em um só lugar.'],shipments:['Envios','Acompanhe cada entrega, do registro à confirmação.'],clients:['Clientes','Relacionamentos, filiais e acessos em um só lugar.'],users:['Usuários','Gerencie os perfis e as permissões da sua equipe.'],catalog:['Produtos e serviços','Organize os itens e as categorias do seu catálogo.'],reports:['Relatórios','Transforme os contatos do site em decisões para o negócio.'],heatmap:['Mapa de calor','Acessos, cidades, permanência e caminhos até a cotação.']};
  const state = {tab:'overview',dashboardDays:30,updatedAt:null,loading:true,refreshing:false,loaded:{},clients:[],shipments:[],statuses:[],invites:[],catalog:[],users:[],sellers:[],documents:[],errors:{},filters:{},pages:{},report:null,heatmap:null,analyticsAuto:true,analyticsBackground:false,analyticsPageIndex:0,analyticsLeadPageIndex:0,analyticsMapGroup:'states',analyticsMapMetric:'quoteSubmits',reportFilters:{days:'7',fromDay:'',toDay:''},heatFilters:{page:'all',device:'all',geoBasis:'lead',city:'',state:'',days:'all',fromDay:'',toDay:''},signed:MegaboxAdminData.createSignedCache(),modal:null,busy:false,reportLoading:false,heatLoading:false};
  const dialog = $('#app-dialog');
  let dialogCleanup = null;
  const asItems = value => Array.isArray(value) ? value : Array.isArray(value?.items) ? value.items : [];
  const formatNumber = value => Number(value || 0).toLocaleString('pt-BR');
  const formatDate = value => MegaboxAdminData.storedDate(value);
  const formatDateTime = value => value && !Number.isNaN(new Date(value).getTime()) ? new Date(value).toLocaleString('pt-BR') : '—';
  const displayClient = value => value?.razaoSocial || value?.company || value?.responsavel || value?.name || value?.email || value?.id || '—';
  const branchClient = value => {const name = displayClient(value);return value?.branchName && value.branchName !== name ? `${name} · ${value.branchName}` : name;};
  const findClient = id => MegaboxAdminData.findClient(state.clients,id);
  const clientName = shipment => {
    const client=findClient(shipment.clientBranchId) || findClient(shipment.clientId) || findClient(shipment.clientAccountId);
    return client ? branchClient(client) : shipment.clientName || shipment.clientCompany || shipment.clientBranchId || shipment.clientId || '—';
  };
  const sellerName = id => {const user = state.users.find(item => item.uid === id) || state.sellers.find(item => item.uid === id);return user?.displayName || user?.email || id || '—';};
  const roleName = role => ({admin:'Administrador',seller:'Vendedor',client:'Cliente',partner:'Cliente'}[role] || role || '—');
  const issueList = shipment => MegaboxAdminData.issues(shipment);
  const statusColor = name => {const color = state.statuses.find(item => item.name === name)?.color;return /^#[\da-f]{3,8}$/i.test(color || '') ? color : '';};
  const badge = (text, type = '') => `<span class="badge ${type ? `badge-${esc(type)}` : ''}">${esc(text || '—')}</span>`;
  const statusBadge = name => {const color = statusColor(name);return color ? `<span class="badge" style="color:${color};background:${color.length === 7 ? color + '18' : 'var(--purple-soft)'}">${esc(name)}</span>` : badge(name);};
  const empty = (title, copy = '', action = '') => `<div class="empty-state">${icon('box')}<h3>${esc(title)}</h3><p>${esc(copy)}</p>${action}</div>`;
  const stat = (title, value, copy, glyph = 'box') => `<div class="stat-card"><div class="stat-top"><span>${esc(title)}</span><span class="stat-icon">${icon(glyph)}</span></div><div class="stat-value">${value===null?'—':esc(formatNumber(value))}</div><div class="stat-foot">${esc(value===null?'Dados indisponíveis no momento':copy)}</div></div>`;
  const search = (placeholder, key = 'q') => `<div class="search-wrap">${icon('search')}<input type="search" data-filter="${esc(key)}" value="${esc(filter(key))}" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}"></div>`;
  const options = (values, selected = '', first = '') => `${first ? `<option value="">${esc(first)}</option>` : ''}${values.map(value => {const id = typeof value === 'object' ? value.value : value;const name = typeof value === 'object' ? value.label : value;return `<option value="${esc(id)}"${String(id) === String(selected) ? ' selected' : ''}>${esc(name)}</option>`;}).join('')}`;
  const selectFilter = (key, values, title) => `<select data-filter="${esc(key)}" aria-label="${esc(title)}">${options([{value:'',label:title},...values],filter(key))}</select>`;
  const filter = key => state.filters[state.tab]?.[key] || '';
  const matches = (values, query) => !query || values.filter(value => value !== undefined && value !== null).join(' ').toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'));
  const unique = values => [...new Set(values.filter(Boolean))];
  const errorText = error => error instanceof Error ? error.message : 'Não foi possível concluir a operação.';
  function initializeSelections(container) {container.querySelectorAll('select').forEach(select=>{const selected=select.querySelector('option[selected]');if(selected)select.value=selected.value;});}
  function actionAttributes(action) {
    const needs={
      'shipment-new':['shipments','clients','statuses'],'shipment-edit':['shipments','clients','statuses'],statuses:['statuses'],
      'client-new':['clients'],'client-edit':['clients'],'invite-new':['invites'],'user-new':['users'],'user-edit':['users'],
      'catalog-new':['catalog'],'catalog-edit':['catalog'],categories:['catalog']
    };
    if(state.loading && needs[action] || (needs[action] || []).some(key=>!state.loaded[key]))return ' disabled aria-disabled="true" data-disabled-reason="Carregue os dados antes de continuar."';
    if(readOnly && (/-new$|-delete$/.test(action) || ['delete-confirm','issue-resolve'].includes(action)))return ' disabled aria-disabled="true" data-disabled-reason="Esta prévia permite apenas consulta."';
    if(['report-csv','report-print'].includes(action) && !state.report)return ' disabled aria-disabled="true"';
    if(action==='retry-report' && state.reportLoading || action==='retry-heatmap' && state.heatLoading)return ' disabled aria-disabled="true"';
    return '';
  }

  async function api(path, options = {}) {
    // Collection prefixes identify PHP session requests; the proxy restores the original upstream route.
    if (/^\/api\/(?:clients|partners|shipments|documents|catalog|shipment-statuses|invites)(?=[/?]|$)/.test(path)) path=path.replace('/api/','/api/'+(isAdmin?'admin':'seller')+'/');
    const method = (options.method || 'GET').toUpperCase();
    const readSigned=path==='/api/uploads/signed-url' && options.body?.action==='read';
    if(readOnly && !['GET','HEAD'].includes(method) && !readSigned && path!=='/_system/logout')throw new Error('Esta prévia permite apenas consulta. Nenhuma alteração foi enviada.');
    const headers = {...options.headers};
    if (method !== 'GET' && method !== 'HEAD') headers['X-CSRF-Token'] = config.csrf || '';
    if (options.body && typeof options.body !== 'string' && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';options = {...options,body:JSON.stringify(options.body)};
    }
    const response = await fetch(path,{...options,headers,credentials:'same-origin'});
    const contentType = response.headers.get('content-type') || '';
    let result = null;
    if (response.status !== 204) {
      if (contentType.includes('json')) result = await response.json().catch(() => null);
      else {const text = await response.text();result = text ? {message: text.length < 220 && !text.includes('<') ? text : ''} : null;}
    }
    if (!response.ok) {
      let message = result?.message || result?.error?.message || (typeof result?.error === 'string' ? result.error : '');
      message=MegaboxAdminData.friendlyError(message,response.status);
      const error = new Error(message);error.status = response.status;throw error;
    }
    if (result === null && response.status !== 204) throw new Error('O servidor retornou uma resposta inválida. Tente novamente.');
    return result;
  }

  function toast(message, type = 'success') {
    const element = document.createElement('div');element.className = 'toast ' + type;element.textContent = message;$('#toasts').appendChild(element);setTimeout(() => element.remove(),7000);
  }
  function showErrors() {
    const entries = Object.entries(state.errors);
    const updating=state.refreshing && !state.loading?'<div class="notice" role="status" style="background:var(--purple-soft);color:var(--purple);border-color:var(--line)">Atualizando os dados. As informações já carregadas continuam disponíveis.</div>':'';
    $('#notifications').innerHTML = updating+entries.map(([key,message]) => `<div class="notice" role="alert"><div><strong>${esc(({clients:'Clientes',shipments:'Envios',statuses:'Status',invites:'Convites',catalog:'Catálogo',users:'Usuários',sellers:'Vendedores',documents:'Documentos',report:'Relatório',heatmap:'Mapa de calor'})[key] || key)}:</strong> ${esc(message)}${String(message).includes('sessão expirou') ? ` <a href="/login/${isAdmin ? 'administrador' : 'vendedor'}/">Entrar novamente</a>` : ''}</div></div>`).join('');
  }
  const dataReload=MegaboxAdminData.createReloadCoordinator(async({isCurrent})=>{
    const resources = [
      ['clients',`/api/clients?limit=${isAdmin ? 500 : 200}`],['shipments',`/api/shipments?limit=${isAdmin ? 500 : 200}`],['statuses','/api/shipment-statuses'],['invites','/api/invites'],['documents','/api/documents']
    ];
    if (isAdmin) resources.push(['catalog','/api/catalog?limit=200'],['users','/api/admin/users?limit=500'],['sellers','/api/seller/users?limit=500']);
    const results = await Promise.allSettled(resources.map(async ([key,path]) => {
      if (key==='users') return MegaboxAdminData.loadUserPages(api);
      let value;
      try {value = await api(path);} catch (error) {if (key !== 'clients' || error.status !== 404) throw error;value = await api('/api/partners');}
      return key === 'users' ? (Array.isArray(value?.users) ? value.users : asItems(value)) : key === 'sellers' ? (Array.isArray(value?.sellers) ? value.sellers : asItems(value)) : asItems(value);
    }));
    if(!isCurrent())return;
    results.forEach((result,index) => {const key = resources[index][0];if (result.status === 'fulfilled') {state[key] = result.value;state.loaded[key]=true;delete state.errors[key];} else state.errors[key] = errorText(result.reason);});
    state.loading = false;state.updatedAt = new Date().toISOString();$('#nav-shipment-count').textContent = state.loaded.shipments ? String(state.shipments.length) : '—';render();
  });
  function loadData(options={}) {
    state.refreshing=true;$('#refresh').disabled=true;syncDockUtilities();showErrors();$('#content').setAttribute('aria-busy','true');
    return dataReload.reload(options).finally(()=>{
      if(dataReload.isLoading())return;
      state.refreshing=false;$('#refresh').disabled=false;syncDockUtilities();showErrors();$('#content').setAttribute('aria-busy',String(state.loading));
      if(state.tab==='overview')render();
    });
  }
  function setTab(tab, updateURL = true) {
    if (!labels[tab] || (!isAdmin && !['overview','shipments','clients','heatmap'].includes(tab))) tab = 'overview';
    state.tab = tab;setMoreOpen(false,false);setMobileMenu(false,false);
    closePanelSearch();
    if (updateURL) history.replaceState(null,'',panelBase + (tab === 'overview' ? '' : `?tab=${enc(tab)}`));
    render();
    if(updateURL && !window.matchMedia('(prefers-reduced-motion: reduce)').matches){const content=$('#content');content.classList.remove('page-enter');void content.offsetWidth;content.classList.add('page-enter');}
    if(updateURL){window.scrollTo({top:0,behavior:'auto'});$('#page-title').focus({preventScroll:true});}
    if (tab === 'reports' && !state.report && !state.reportLoading) loadReport();
    if (tab === 'heatmap' && !state.heatmap && !state.heatLoading) loadHeatmap();
  }
  function headingActions() {
    switch (state.tab) {
      case 'overview':return button('Cadastrar cliente','client-new','','','users') + button('Registrar envio','shipment-new','','btn-primary','plus');
      case 'shipments':return button('Gerenciar status','statuses','','','filter') + button('Registrar envio','shipment-new','','btn-primary','plus');
      case 'clients':return button('Gerar convite','invite-new','','','link') + button('Cadastrar cliente','client-new','','btn-primary','plus');
      case 'users':return button('Criar usuário','user-new','','btn-primary','plus');
      case 'catalog':return button('Categorias','categories','','','filter') + button('Novo item','catalog-new','','btn-primary','plus');
      case 'reports':return button('Exportar CSV','report-csv','','','download') + button('Exportar PDF','report-print','','btn-primary','document');
      default:return '';
    }
  }
  function render() {
    const [title] = labels[state.tab],actions = headingActions();
    $('#page-title').textContent = title;$('#breadcrumb-current').textContent = title;$('#heading-actions').innerHTML = actions;$('#page-heading').hidden = !actions;
    document.body.dataset.activeTab = state.tab;
    renderPageBanner();
    document.querySelectorAll('[data-tab]').forEach(item => {item.classList.toggle('is-active',item.dataset.tab === state.tab);item.setAttribute('aria-current',item.dataset.tab === state.tab ? 'page' : 'false');});
    updateDockNavigation();
    showErrors();$('#content').setAttribute('aria-busy',String(state.loading || state.refreshing));
    if (state.loading) return;
    imageScheduler.reset();
    const resource={shipments:'shipments',clients:'clients',users:'users',catalog:'catalog'}[state.tab];
    if(resource && !state.loaded[resource]) {
      $('#content').innerHTML=`<section class="panel">${empty('Não foi possível carregar '+labels[state.tab][0].toLocaleLowerCase('pt-BR'),'A lista ficará disponível quando a consulta for concluída. Nenhum registro foi removido.',button('Tentar novamente','retry-load','','btn-primary','refresh'))}</section>`;
      return;
    }
    const attentionLabels={issues:'Envios com ocorrências pendentes',overdue:'Envios com previsão vencida',unassigned:'Unidades das contas sem vendedor'};
    const attentionLabel=['shipments','clients'].includes(state.tab)?attentionLabels[filter('attention')]:'';
    const attentionNotice=attentionLabel?`<div class="notice notice-info attention-filter"><span>${esc(attentionLabel)}</span><button type="button" class="btn-link" data-clear-attention>Limpar filtro ${icon('close')}</button></div>`:'';
    $('#content').innerHTML = attentionNotice + ({overview:renderOverview,shipments:renderShipments,clients:renderClients,users:renderUsers,catalog:renderCatalog,reports:renderReports,heatmap:renderHeatmap})[state.tab]();
    initializeSelections($('#content'));
    document.querySelectorAll('#content .table-scroll').forEach(table=>{table.tabIndex=0;table.setAttribute('role','region');table.setAttribute('aria-label','Tabela de '+labels[state.tab][0].toLocaleLowerCase('pt-BR'));});
    hydrateImages();

  }
  function renderOverview() {
    if(!window.MegaboxDashboard)return `<section class="panel">${empty('A visão geral não pôde ser carregada','Atualize a página para carregar os indicadores.',button('Tentar novamente','retry-load','','btn-primary','refresh'))}</section>`;
    return window.MegaboxDashboard.render(state,{esc,icon,button,statusBadge,formatDate,formatDateTime,clientName,sellerName,readOnly,isAdmin,user:config.user || {}});
  }
  function renderPageBanner() {
    const target=$('#page-banner');if(!target)return;
    const banners={
      shipments:['ENTREGAS CONECTADAS','Da saída à confirmação, acompanhe cada etapa.','Centralize os status, documentos e ocorrências de todos os seus envios.','truck'],
      clients:['RELACIONAMENTOS QUE MOVEM','Cada cliente, seus contatos e suas filiais.','Encontre cadastros, confira vínculos e compartilhe os acessos com clareza.','users'],
      users:['SUA EQUIPE, BEM ORGANIZADA','O acesso certo para cada pessoa.','Consulte os perfis, gerencie permissões e mantenha os usuários organizados.','users'],
      catalog:['SOLUÇÕES MEGABOX','Um catálogo à altura do seu negócio.','Organize produtos, serviços e categorias que aparecem no site.','box'],
      reports:['DADOS PARA DECIDIR','Entenda os interesses que chegam pelo site.','Explore os contatos por período e leve os relatórios para a sua análise.','chart'],
      heatmap:['COMPORTAMENTO NO SITE','Veja o caminho de quem visita a Megabox.','Analise acessos, origens e conversões por página, cidade e dispositivo.','heat']
    };
    const banner=state.tab==='heatmap'?null:banners[state.tab];target.hidden=!banner;if(!banner){target.innerHTML='';return;}
    const [kicker,heading,description]=banner;
    target.className='page-banner';target.innerHTML=`<div class="page-banner-copy"><p class="page-banner-kicker">${esc(kicker)}</p><h2>${esc(heading)}</h2><p class="page-banner-description">${esc(description)}</p></div><div class="page-banner-art" aria-hidden="true">${customImage(state.tab)}</div>`;
  }
  function closePanelSearch() {
    const results=$('#panel-search-results');if(results)results.hidden=true;
    $('#panel-search-input')?.setAttribute('aria-expanded','false');
  }
  function renderPanelSearch() {
    const input=$('#panel-search-input'),results=$('#panel-search-results');if(!input || !results)return;
    const query=input.value.trim();if(query.length<2){closePanelSearch();return;}
    const entries=[];
    if(state.loaded.shipments)state.shipments.filter(item=>matches([item.code,item.description,item.status,clientName(item)],query)).slice(0,4).forEach(item=>entries.push({tab:'shipments',action:'shipment-detail',id:item.id,label:item.code || item.id,copy:clientName(item),glyph:'truck'}));
    if(state.loaded.clients)state.clients.filter(item=>matches([branchClient(item),item.responsavel,item.email,item.cnpj],query)).slice(0,4).forEach(item=>entries.push({tab:'clients',action:'client-detail',id:item.id,label:branchClient(item),copy:item.cnpj || item.email || 'Cliente',glyph:'users'}));
    results.innerHTML=entries.length?entries.map(item=>`<button type="button" class="panel-search-result" data-search-result="${esc(item.tab)}" data-action="${esc(item.action)}" data-id="${esc(item.id)}">${icon(item.glyph)}<span class="panel-search-result-copy"><strong>${esc(item.label)}</strong><small>${esc(item.copy)}</small></span>${icon('eye')}</button>`).join(''):`<p class="panel-search-empty">${state.loading?'Aguarde o carregamento para buscar.':'Nenhum envio ou cliente encontrado nos dados carregados.'}</p>`;
    results.hidden=false;input.setAttribute('aria-expanded','true');
  }
  function applyDashboardLink(target) {
    const tab=target.dataset.dashboardLink;if(!['overview','shipments','clients','reports'].includes(tab))return;
    if(tab==='reports'&&!isAdmin)return;
    const attention=target.dataset.dashboardFilter || '';
    if(tab==='shipments')state.filters.shipments={q:'',status:'',seller:'',attention:['issues','overdue'].includes(attention)?attention:''};
    if(tab==='clients')state.filters.clients={q:'',status:'',seller:'',attention:attention==='unassigned'&&isAdmin?attention:''};
    state.pages[tab]=1;setTab(tab);
  }
  function paginate(items, headers, row, emptyCopy) {
    const size = 20;const pages = Math.max(1,Math.ceil(items.length/size));const current = Math.min(state.pages[state.tab] || 1,pages);state.pages[state.tab] = current;
    return items.length ? `<div class="table-scroll"><table class="data-table"><thead><tr>${headers.map(header => `<th scope="col">${esc(header)}</th>`).join('')}</tr></thead><tbody>${items.slice((current-1)*size,current*size).map(row).join('')}</tbody></table></div><div class="pagination"><span>${(current-1)*size+1}–${Math.min(current*size,items.length)} de ${items.length} registros</span><div>${current > 1 ? button('Anterior','page-prev','','btn-small') : ''} <span>Página ${current} de ${pages}</span> ${current < pages ? button('Próxima','page-next','','btn-small') : ''}</div></div>` : empty(emptyCopy,'Os registros aparecerão aqui assim que estiverem disponíveis.');
  }
  function renderShipments() {
    const finals = state.statuses.filter(item => item.isFinal).map(item => item.name);
    const pending = state.loaded.statuses?state.shipments.filter(item => !finals.includes(item.status)).length:null;
    const issues = state.shipments.reduce((count,item) => count + issueList(item).filter(issue => !issue.resolved).length,0);
    const attention=filter('attention');
    const items = state.shipments.filter(item => (!filter('status') || item.status === filter('status')) && (!filter('seller') || item.sellerId === filter('seller')) && (attention!=='issues' || issueList(item).some(issue=>!issue.resolved)) && (attention!=='overdue' || state.loaded.statuses && window.MegaboxDashboard?.isOverdue(item,state.statuses)) && matches([item.code,item.description,item.status,clientName(item),sellerName(item.sellerId),...issueList(item).map(issue => issue.description)],filter('q')));
    return `<div class="stats-grid">${stat('Envios registrados',state.shipments.length,'Total disponível na operação','truck')}${stat('Em andamento',pending,'Aguardando conclusão','clock')}${stat('Entregas concluídas',pending===null?null:state.shipments.length-pending,'Com status final','check')}${stat('Ocorrências pendentes',issues,'Precisam de acompanhamento','document')}</div><section class="panel"><div class="panel-header"><div><h2>Todos os envios <span class="section-count">${state.shipments.length}</span></h2><p>Histórico, documentos e atualizações das entregas.</p></div></div><div class="toolbar">${search('Buscar código, cliente ou descrição...')}${selectFilter('status',unique(state.statuses.map(item => item.name).concat(state.shipments.map(item => item.status))),'Todos os status')}${isAdmin ? selectFilter('seller',sellerOptions(),'Todos os vendedores') : ''}<span class="filter-count">${items.length} resultados</span></div>${paginate(items,['Envio','Cliente / filial',...(isAdmin ? ['Vendedor'] : []),'Previsão','Status','Ações'],item => `<tr><td><strong class="mono">${esc(item.code || item.id)}</strong>${issueList(item).some(issue => !issue.resolved) ? `<span class="subtext" style="color:var(--danger)">Ocorrência pendente</span>` : `<span class="subtext">${esc(formatDate(item.createdAt))}</span>`}</td><td><strong>${esc(clientName(item))}</strong><span class="subtext">${esc((item.description || '').slice(0,50))}</span></td>${isAdmin ? `<td>${esc(sellerName(item.sellerId))}</td>` : ''}<td>${esc(formatDate(item.eta))}</td><td><select class="inline-status"${readOnly || !state.loaded.statuses ? ' disabled aria-disabled="true"' : ''} data-status-id="${esc(item.id)}" aria-label="Status do envio ${esc(item.code || item.id)}">${options(unique([item.status,...state.statuses.map(status => status.name)]),item.status)}</select></td><td><div class="row-actions">${actionIcon('Ver detalhes','shipment-detail',item.id,'eye')}${actionIcon('Editar envio','shipment-edit',item.id,'edit')}${actionIcon('Excluir envio','shipment-delete',item.id,'trash','btn-danger-text')}</div></td></tr>`,'Nenhum envio encontrado')}</section>`;
  }
  function sellerOptions() {return unique(state.clients.concat(state.shipments).map(item => item.sellerId).concat(state.sellers.map(item => item.uid))).map(id => ({value:id,label:sellerName(id)}));}
  function renderClients() {
    const accounts = unique(state.clients.map(item => item.accountId || item.id));
    const active = state.clients.filter(item => !item.status || item.status === 'Ativo').length;
    const pending = state.loaded.invites?state.invites.filter(item => MegaboxAdminData.inviteState(item).pending).length:null;
    const unassignedIds=filter('attention')==='unassigned'&&isAdmin?new Set(window.MegaboxDashboard?.summarize(state).unassignedClientIds || []):null;
    const items = state.clients.filter(item => (!filter('status') || item.status === filter('status')) && (!filter('seller') || item.sellerId === filter('seller')) && (filter('attention')!=='unassigned' || unassignedIds?.has(item.id)) && matches([branchClient(item),item.responsavel,item.email,item.cnpj,item.telefone,item.city,item.sellerId,sellerName(item.sellerId)],filter('q')));
    return `<div class="stats-grid">${stat('Contas de clientes',accounts.length,'Relacionamentos cadastrados','users')}${stat('Unidades e filiais',state.clients.length,'Endereços vinculados às contas','box')}${stat('Unidades ativas',active,'Com cadastro ativo','check')}${stat('Convites pendentes',pending,'Links de acesso gerados','link')}</div><section class="panel"><div class="panel-header"><div><h2>Clientes e filiais <span class="section-count">${state.clients.length}</span></h2><p>Consulte os dados de contato e o histórico de cada unidade.</p></div></div><div class="toolbar">${search('Buscar empresa, responsável, e-mail ou CNPJ...')}${selectFilter('status',unique(state.clients.map(item => item.status)),'Todos os status')}${isAdmin ? selectFilter('seller',sellerOptions(),'Todos os vendedores') : ''}<span class="filter-count">${items.length} resultados</span></div>${paginate(items,['Empresa / filial','Responsável','Contato','Status','Ações'],item => `<tr><td><strong>${esc(branchClient(item))}</strong><span class="subtext">${esc(item.cnpj || 'CNPJ não informado')}</span></td><td>${esc(item.responsavel || item.name || '—')}<span class="subtext">${esc(item.city || item.endereco || '')}</span></td><td>${item.email ? `<a href="mailto:${esc(item.email)}">${esc(item.email)}</a>` : '—'}<span class="subtext">${esc(item.telefone || item.phone || '')}</span></td><td>${badge(item.status || 'Ativo',item.status === 'Inativo' ? 'neutral' : 'green')}</td><td><div class="row-actions">${actionIcon('Ver cliente','client-detail',item.id,'eye')}${actionIcon('Editar cliente','client-edit',item.id,'edit')}${actionIcon('Excluir cliente','client-delete',item.id,'trash','btn-danger-text')}</div></td></tr>`,'Nenhum cliente encontrado')}</section>${renderInvites()}`;
  }
  function inviteLinks(item) {
    const values = Array.isArray(item.links) ? [...item.links] : [];
    const current = item.passwordLink || item.link || item.url;
    if (current) values.unshift(current);
    if (!values.length && item.token) values.push(location.origin + '/cadastro/cliente/?token=' + enc(item.token));
    return unique(values).filter(value => /^https?:\/\//i.test(value) || String(value).startsWith('/'));
  }
  function renderInvites() {
    if(!state.loaded.invites)return `<section class="panel"><div class="panel-header"><h2>Convites e acessos</h2></div>${empty('Os convites não puderam ser carregados','Atualize a consulta para visualizar os links e seus estados.',button('Tentar novamente','retry-load','','btn-primary','refresh'))}</section>`;
    const rows=state.invites.map(item=>{
      const status=MegaboxAdminData.inviteState(item);
      return `<tr><td><strong>${esc(item.email || item.name || 'Cadastro do cliente')}</strong><span class="subtext">${esc(item.id || '')}</span></td><td>${esc(formatDateTime(item.createdAt))}<span class="subtext">Aberto: ${esc(formatDateTime(item.openedAt))}</span></td><td>${esc(formatDateTime(item.expiresAt))}<span class="subtext">Cadastro: ${esc(formatDateTime(item.usedAt))}</span></td><td>${badge(status.label,status.tone)}</td><td><div class="row-actions">${actionIcon('Ver e copiar link','invite-detail',item.id,'link')}${actionIcon('Excluir convite','invite-delete',item.id,'trash','btn-danger-text')}</div></td></tr>`;
    }).join('');
    return `<section class="panel"><div class="panel-header"><div><h2>Convites e acessos</h2><p>Links expirados ou concluídos são removidos automaticamente em até 24 horas.</p></div>${button('Gerar convite','invite-new','','btn-small','plus')}</div>${state.invites.length ? `<div class="table-scroll"><table class="data-table"><thead><tr><th>Convite</th><th>Criado / aberto</th><th>Validade / cadastro</th><th>Status</th><th>Ações</th></tr></thead><tbody>${rows}</tbody></table></div>` : empty('Nenhum convite gerado','Gere um link temporário para convidar um novo cliente.')}</section>`;
  }
  function renderUsers() {
    const items = state.users.filter(item => (!filter('role') || item.role === filter('role')) && matches([item.displayName,item.email,item.uid],filter('q')));
    return `<div class="stats-grid">${stat('Usuários cadastrados',state.users.length,'Todos os perfis','users')}${stat('Administradores',state.users.filter(item => item.role === 'admin').length,'Gestão completa do painel','users')}${stat('Vendedores',state.users.filter(item => item.role === 'seller').length,'Gestão comercial e de envios','users')}${stat('Acessos ativos',state.users.filter(item => !item.disabled).length,'Usuários habilitados','check')}</div><section class="panel"><div class="panel-header"><div><h2>Usuários e permissões</h2><p>O tipo de usuário define quais áreas podem ser acessadas.</p></div></div><div class="toolbar">${search('Buscar nome ou e-mail...')}${selectFilter('role',[{value:'admin',label:'Administrador'},{value:'seller',label:'Vendedor'},{value:'client',label:'Cliente'}],'Todos os perfis')}</div>${paginate(items,['Usuário','Perfil','Acesso','Último acesso','Ações'],item => `<tr><td><strong>${esc(item.displayName || item.email)}</strong><span class="subtext">${esc(item.email)}</span></td><td>${badge(roleName(item.role))}</td><td>${badge(item.disabled ? 'Inativo' : 'Ativo',item.disabled ? 'neutral' : 'green')}</td><td>${esc(formatDateTime(item.lastSignInAt))}</td><td><div class="row-actions">${button('Editar','user-edit',item.uid,'btn-small','edit')}</div></td></tr>`,'Nenhum usuário encontrado')}</section>`;
  }
  function renderCatalog() {
    const all = state.catalog.filter(item => item.type !== 'categoria');
    const items = all.filter(item => (!filter('type') || item.type === filter('type')) && (!filter('category') || item.category === filter('category')) && (!filter('status') || item.status === filter('status')) && matches([item.name,item.description,item.category,...(item.materials || [])],filter('q')));
    return `<div class="stats-grid">${stat('Itens no catálogo',all.length,'Produtos e serviços cadastrados','box')}${stat('Produtos',all.filter(item => item.type === 'produto').length,'Soluções para a operação','box')}${stat('Serviços',all.filter(item => item.type === 'servico' || item.type === 'serviço').length,'Serviços disponíveis','truck')}${stat('Categorias',state.catalog.filter(item => item.type === 'categoria').length,'Organização do catálogo','filter')}</div><section class="panel"><div class="panel-header"><div><h2>Catálogo Megabox <span class="section-count">${all.length}</span></h2><p>Os itens ativos ficam disponíveis no catálogo do site.</p></div><a href="/catalogo/" target="_blank" rel="noopener" class="btn btn-small">Visualizar catálogo</a></div><div class="toolbar">${search('Buscar produto ou serviço...')}${selectFilter('type',[{value:'produto',label:'Produtos'},{value:'servico',label:'Serviços'},{value:'serviço',label:'Serviços (legado)'}],'Todos os tipos')}${selectFilter('category',unique(state.catalog.map(item => item.category).concat(state.catalog.filter(item => item.type === 'categoria').map(item => item.name))),'Todas as categorias')}${selectFilter('status',unique(['Ativo','Inativo',...state.catalog.map(item=>item.status)]),'Todos os status')}</div>${items.length ? `<div class="cards-grid">${items.map(item => `<article class="catalog-card"><div class="catalog-card-image">${item.images?.[0] ? `<img data-file-path="${esc(item.images[0])}" alt="${esc(item.name)}" loading="lazy">` : icon('image')}</div><div class="catalog-card-body"><div class="catalog-meta">${badge(item.type === 'produto' ? 'Produto' : 'Serviço')}${badge(item.status || 'Ativo',item.status === 'Inativo' ? 'neutral' : 'green')}</div><h3>${esc(item.name)}</h3><p>${esc(item.description || 'Sem descrição.')}</p><span class="subtext">${esc(item.category || 'Sem categoria')}</span></div><div class="catalog-card-footer"><span>${Number.isFinite(item.price) ? esc(item.price.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})) : 'Sob consulta'}</span><div class="row-actions">${actionIcon('Editar item','catalog-edit',item.id,'edit')}${actionIcon('Excluir item','catalog-delete',item.id,'trash','btn-danger-text')}</div></div></article>`).join('')}</div>` : empty('Nenhum item encontrado','Cadastre seus produtos e serviços para organizar o catálogo.')}</section>`;
  }
  function periodFields(type) {
    const values = type === 'report' ? state.reportFilters : state.heatFilters;
    const periods=[{value:'7',label:'Últimos 7 dias'},{value:'14',label:'Últimos 14 dias'},{value:'30',label:'Últimos 30 dias'},{value:'90',label:'Últimos 90 dias'},...(type==='heat'?[{value:'all',label:'Todo o histórico'}]:[])];
    return `<div class="field"><span>Período</span><select name="days">${options(periods,values.days)}</select></div><label class="field"><span>Data inicial</span><input name="fromDay" type="date" value="${esc(values.fromDay)}"></label><label class="field"><span>Data final</span><input name="toDay" type="date" value="${esc(values.toDay)}"></label>`;
  }
  function filteredLeads() {
    const leads = Array.isArray(state.report?.leads) ? state.report.leads : [];
    return leads.filter(item => (!filter('interest') || (item.itemName || item.itemId || 'Não informado') === filter('interest')) && matches([item.leadName,item.leadCompany,item.leadEmail,item.leadPhone,item.leadCnpj,item.leadCity,item.leadState,item.itemName,item.leadMessage],filter('q')));
  }
  function renderReports() {
    const report = state.report;const totals = report?.totals || {};const leads = filteredLeads();const allLeads = Array.isArray(report?.leads) ? report.leads : [];
    const interests = unique(allLeads.map(item => item.itemName || item.itemId || 'Não informado'));
    return `<section class="panel"><div class="panel-body"><form id="report-filter" class="report-filter">${periodFields('report')}<button class="btn btn-primary" type="submit"${state.reportLoading ? ' disabled' : ''}>${icon('refresh')}${state.reportLoading ? 'Carregando...' : 'Atualizar relatório'}</button></form><p class="help" style="margin-top:12px">Preencha as duas datas para consultar um intervalo específico. ${report ? `Período carregado: ${esc(report.fromDay)} a ${esc(report.toDay)}.` : ''}</p></div></section>${report ? `<div class="stats-grid">${stat('Formulários enviados',totals.quoteFormSubmits,'Contatos recebidos pelo site','document')}${stat('Interesses únicos',interests.length,'Produtos e serviços solicitados','box')}${stat('Visitantes únicos',totals.uniqueVisitors,'Pessoas que acessaram o site','users')}${stat('Sessões únicas',totals.uniqueSessions,'Visitas no período selecionado','chart')}</div><div class="split-grid"><section class="panel"><div class="panel-header"><div><h2>Formulários por dia</h2><p>Distribuição dos contatos recebidos.</p></div></div><div class="panel-body">${renderChart(report.series || [])}</div></section><section class="panel"><div class="panel-header"><div><h2>Interesses do formulário</h2><p>Produtos e serviços mais solicitados no período.</p></div></div><div class="panel-body">${renderBreakdown(allLeads.map(item => item.itemName || item.itemId || 'Não informado'))}</div></section></div><div class="split-grid"><section class="panel"><div class="panel-header"><h2>Contatos por página</h2></div><div class="panel-body">${renderBreakdown(allLeads.map(item => item.page || '/'))}</div></section><section class="panel"><div class="panel-header"><h2>Contatos por dispositivo</h2></div><div class="panel-body">${renderBreakdown(allLeads.map(item => item.device || 'Não informado'))}</div></section></div><section class="panel"><div class="panel-header"><div><h2>Leads do formulário <span class="section-count">${allLeads.length}</span></h2><p>Consulte os dados e o interesse de cada contato.</p></div>${button('Exportar CSV','report-csv','','btn-small','download')}</div><div class="toolbar">${search('Buscar pessoa, empresa ou contato...')}${selectFilter('interest',interests,'Todos os interesses')}</div>${paginate(leads,['Data','Nome / empresa','Contato','Cidade / UF','Interesse','Ações'],(item) => `<tr><td>${esc(formatDateTime(item.ts))}</td><td><strong>${esc(item.leadName || 'Não informado')}</strong><span class="subtext">${esc(item.leadCompany || '')}</span></td><td>${esc(item.leadEmail || '—')}<span class="subtext">${esc(item.leadPhone || '')}</span></td><td>${esc([item.leadCity,item.leadState].filter(Boolean).join(' / ') || '—')}</td><td>${esc(item.itemName || item.itemId || 'Não informado')}</td><td>${actionIcon('Ver contato','lead-detail',String(allLeads.indexOf(item)),'eye')}</td></tr>`,'Nenhum lead encontrado')}</section>` : empty(state.reportLoading ? 'Carregando relatório...' : state.errors.report ? 'O relatório não pôde ser carregado' : 'Selecione um período',state.errors.report ? 'Tente novamente para consultar o período selecionado.' : 'Os dados reais do site serão exibidos após a consulta.',state.errors.report ? button('Tentar novamente','retry-report','','btn-primary','refresh') : '')}`;
  }
  function renderChart(series) {
    if (!series.length) return '<p class="help">Nenhum dado registrado no período.</p>';
    const max = Math.max(1,...series.map(item => Number(item.quoteFormSubmits || 0)));
    return `<div class="chart">${series.map(item => {const value = Number(item.quoteFormSubmits || 0);return `<div class="chart-column" title="${esc(item.day)}: ${value} formulários"><span class="chart-value">${value}</span><div class="chart-bar-wrap"><div class="chart-bar" style="height:${Math.max(1,value/max*100)}%"></div></div><span class="chart-label">${esc(String(item.day || '').slice(5).replace('-','/'))}</span></div>`;}).join('')}</div>`;
  }
  function renderBreakdown(values) {
    const map = new Map();values.forEach(value => map.set(value,(map.get(value)||0)+1));const list = [...map].sort((a,b) => b[1]-a[1]).slice(0,10);const max = Math.max(1,...list.map(item => item[1]));
    return list.length ? `<div class="report-breakdown">${list.map(([label,count]) => `<div class="breakdown-row"><span class="breakdown-label" title="${esc(label)}">${esc(label)}</span><div class="breakdown-track"><div class="breakdown-fill" style="width:${count/max*100}%"></div></div><strong>${count}</strong></div>`).join('')}</div>` : '<p class="help">Nenhum contato registrado no período.</p>';
  }
  async function loadReport() {
    if (state.reportLoading) return;
    state.reportLoading = true;render();
    try {const query = periodQuery(state.reportFilters);query.set('leadLimit','400');state.report = await api('/api/analytics/report?' + query);delete state.errors.report;} catch (error) {state.errors.report = errorText(error);toast(errorText(error),'error');}
    finally {state.reportLoading = false;if (state.tab === 'reports') render();}
  }
  function periodQuery(values) {
    const query = new URLSearchParams();
    if (values.fromDay && values.toDay) {query.set('fromDay',values.fromDay);query.set('toDay',values.toDay);} else if(values.days==='all')query.set('period','all');else query.set('days',values.days || '7');return query;
  }
  const heatPages = Array.isArray(config.analyticsPages) ? config.analyticsPages.filter(item=>window.MegaboxAnalyticsPanel?.path(item.value)) : [{value:'/',label:'Página inicial'},{value:'/catalogo',label:'Catálogo'}];
  let analyticsRequestId=0,analyticsLeadRequestId=0,analyticsTimer=null,analyticsLastRefresh=0,analyticsRevision=null,analyticsLastPoll=0;
  function formatAnalyticsDateTime(value){const date=new Date(value);return Number.isNaN(date.getTime())?'—':date.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});}
  const analyticsRevisionKey=value=>JSON.stringify([value?.leadRevision??null,value?.lastLeadAt??null]);
  function analyticsQuery(values=state.heatFilters) {
    const query=periodQuery(values);
    for(const name of ['page','device','geoBasis','city','state'])if(values[name]&&values[name]!=='all')query.set(name,values[name]);
    return query;
  }
  function analyticsMarkup() {
    return window.MegaboxAnalyticsPanel?.render(state.heatmap,{icon,dateTime:formatAnalyticsDateTime,mapData:window.MegaboxBrazilMapData},{query:filter('analyticsPage'),sort:filter('analyticsSort'),pageIndex:state.analyticsPageIndex||0,mapMetric:state.analyticsMapMetric||'pageViews',mapGroup:state.analyticsMapGroup||'states',leadQuery:filter('analyticsLead'),leadOrigin:filter('analyticsLeadOrigin')||'all',leadSort:filter('analyticsLeadSort')||'recent',leadPageIndex:state.analyticsLeadPageIndex||0,...state.heatFilters}) || '';
  }
  function analyticsLiveStatus() {
    if(!state.analyticsAuto)return 'Atualização automática pausada';
    if(state.heatLoading)return 'Atualizando indicadores...';
    if(!analyticsLastRefresh)return 'Aguardando primeira consulta';
    const label=new Date(analyticsLastRefresh).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',second:'2-digit'});
    return 'Atualizado às '+label+' · novas cotações verificadas a cada 30 s';
  }
  function syncAnalyticsStatus() {
    const status=$('#analytics-live-status');if(status){status.textContent=analyticsLiveStatus();status.classList.toggle('is-paused',!state.analyticsAuto);}
  }
  function renderHeatmap() {
    if(!isAdmin)return '<section class="panel">'+empty('Análise do site restrita','O acesso às métricas e às cotações do site está disponível para administradores.')+'</section>';
    const values=state.heatFilters,states=Array.isArray(config.analyticsStates)?config.analyticsStates:[];
    const cities=unique(heatPages.filter(page=>!values.state||page.state===values.state).map(page=>page.city).concat((state.heatmap?.geography||[]).filter(item=>(!values.state||item.state===values.state)&&item.basis===values.geoBasis).map(item=>item.city)).filter(Boolean));
    const filterSummary=[values.page==='all'?'Todas as páginas':heatPages.find(item=>item.value===values.page)?.label||values.page,values.city||values.state,values.device==='all'?'Todos os dispositivos':values.device,values.fromDay&&values.toDay?values.fromDay+' a '+values.toDay:values.days==='all'?'Todo o histórico':'Últimos '+values.days+' dias'].filter(Boolean).join(' · ');
    const content=state.heatLoading&&!state.analyticsBackground?'<div class="loading-state"><span class="spinner"></span><p>Consultando acessos, cidades e conversões...</p></div>':state.heatmap?.schemaVersion===2?analyticsMarkup():empty(state.errors.heatmap?'A análise do site não pôde ser carregada':'Consulte o movimento do site',state.errors.heatmap?'Confira o aviso acima e tente novamente.':'Selecione os filtros para consultar os registros disponíveis.',state.errors.heatmap?button('Tentar novamente','retry-heatmap','','btn-primary','refresh'):'');
    return '<section class="panel analytics-filter-panel"><details id="analytics-filters"'+(state.analyticsFiltersOpen?' open':'')+'><summary><strong>Filtros da análise</strong><span>'+esc(filterSummary)+'</span><b>Ajustar filtros</b></summary><div class="panel-body"><form id="heatmap-filter" class="analytics-filter"><label class="field analytics-filter-page"><span>Página acessada</span><select name="page">'+options([{value:'all',label:'Todas as páginas'},...heatPages],values.page)+'</select></label><label class="field"><span>Dispositivo</span><select name="device">'+options([{value:'all',label:'Todos os dispositivos'},{value:'desktop',label:'Desktop'},{value:'mobile',label:'Mobile'}],values.device)+'</select></label><label class="field"><span>Cidade considerada</span><select name="geoBasis">'+options([{value:'visitor',label:'Origem aproximada do visitante'},{value:'page',label:'Cidade da página acessada'},{value:'lead',label:'Cidade informada na cotação'}],values.geoBasis)+'</select></label><label class="field"><span>Estado</span><select name="state">'+options(states.map(item=>({value:item.code,label:item.name+' · '+item.code})),values.state,'Todos os estados')+'</select></label><label class="field"><span>Cidade</span><input type="search" name="city" list="analytics-city-options" placeholder="Digite a cidade..." value="'+esc(values.city||'')+'" maxlength="100"><datalist id="analytics-city-options">'+cities.map(city=>'<option value="'+esc(city)+'"></option>').join('')+'</datalist></label>'+periodFields('heat')+'<button class="btn btn-primary" type="submit"'+(state.heatLoading?' disabled':'')+'>'+icon('refresh')+(state.heatLoading?'Consultando...':'Aplicar filtros')+'</button><button type="button" class="btn" data-action="analytics-clear">Limpar filtros</button></form><p class="help" style="margin-top:12px">A cidade do visitante, a cidade da página e a cidade declarada na cotação são bases diferentes. O período é agregado em UTC.</p></div></details><div class="analytics-live-row"><span id="analytics-live-status" class="analytics-live-status'+(!state.analyticsAuto?' is-paused':'')+'" role="status">'+esc(analyticsLiveStatus())+'</span><label class="check-field"><input type="checkbox" id="analytics-auto-refresh"'+(state.analyticsAuto?' checked':'')+'> Atualizar automaticamente</label></div></section><div id="analytics-content" aria-busy="'+(state.heatLoading?'true':'false')+'">'+content+'</div>';
  }
  async function loadHeatmap({silent=false}={}) {
    if(!isAdmin)return;
    if(silent&&state.heatLoading)return;
    const requestId=++analyticsRequestId,values={...state.heatFilters};
    state.heatLoading=true;state.analyticsBackground=silent;
    if(!silent)render();else syncAnalyticsStatus();
    let revision=null;
    try{revision=await api('/api/analytics/revision');}catch{/* Insights still works if only the notification endpoint is unavailable. */}
    try{
      const data=await api('/api/analytics/insights?'+analyticsQuery(values));
      if(requestId!==analyticsRequestId)return;
      if(data?.schemaVersion!==2)throw new Error('A API de análise precisa estar atualizada para exibir estas métricas.');
      state.heatmap=data;delete state.errors.heatmap;analyticsLastRefresh=Date.now();
      if(revision)analyticsRevision=analyticsRevisionKey(revision);
      const url=new URLSearchParams({tab:'heatmap',...Object.fromEntries(Object.entries(values).filter(([,value])=>value!==''))});
      if(state.tab==='heatmap')history.replaceState(null,'',panelBase+'?'+url);
    }catch(error){
      if(requestId!==analyticsRequestId)return;
      state.errors.heatmap=errorText(error);if(!silent){state.heatmap=null;toast(errorText(error),'error');}
    }finally{
      if(requestId===analyticsRequestId){state.heatLoading=false;state.analyticsBackground=false;if(state.tab==='heatmap'){
        if(silent&&state.heatmap){const region=$('#analytics-content');if(region){region.innerHTML=analyticsMarkup();region.setAttribute('aria-busy','false');initializeSelections(region);region.querySelectorAll('.table-scroll').forEach(table=>{table.tabIndex=0;table.setAttribute('role','region');table.setAttribute('aria-label','Tabela de análise do site');});}showErrors();syncAnalyticsStatus();}
        else render();
      }}
    }
  }
  async function pollAnalytics() {
    if(!isAdmin||state.tab!=='heatmap'||!state.analyticsAuto||state.heatLoading||document.visibilityState==='hidden'||Date.now()-analyticsLastPoll<5000)return;
    const active=document.activeElement;if(active?.matches('input,select,textarea')&&active.closest('#content'))return;
    analyticsLastPoll=Date.now();
    try{const revision=await api('/api/analytics/revision'),key=analyticsRevisionKey(revision);if(analyticsRevision===null||key!==analyticsRevision||Date.now()-analyticsLastRefresh>=300000)await loadHeatmap({silent:true});}catch{const status=$('#analytics-live-status');if(status)status.textContent='Atualização automática indisponível. Use Atualizar dados para tentar novamente.';}
  }
  function exportAnalyticsCSV() {
    if(!state.heatmap||!window.MegaboxAnalyticsPanel)return;
    const content=window.MegaboxAnalyticsPanel.csv(state.heatmap.pages,filter('analyticsPage'),filter('analyticsSort'));
    const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download='megabox-paginas-'+state.heatmap.fromDay+'-a-'+state.heatmap.toDay+'.csv';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function exportAnalyticsLeadsCSV(){
    if(!isAdmin||!state.heatmap||!window.MegaboxAnalyticsPanel)return;
    const content=window.MegaboxAnalyticsPanel.leadsCSV(state.heatmap.leads,filter('analyticsLead'),filter('analyticsLeadOrigin')||'all',filter('analyticsLeadSort')||'recent');
    const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download='megabox-leads-resumo-'+state.heatmap.fromDay+'-a-'+state.heatmap.toDay+'.csv';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function openAnalyticsLead(id){
    if(!isAdmin||state.tab!=='heatmap'||typeof id!=='string'||!id)return;
    const requestId=++analyticsLeadRequestId;
    showDialog('Contato da cotação','Dados do formulário preservados', '<div class="loading-state"><span class="spinner"></span><p>Consultando contato...</p></div>',{kind:'analytics-lead',requestId});
    try{
      const response=await api('/api/analytics/lead-records/'+enc(id));
      if(state.modal?.kind!=='analytics-lead'||state.modal.requestId!==requestId||!dialog.open)return;
      const item=response?.lead;if(!item||typeof item!=='object')throw new Error('Os dados deste contato não foram encontrados.');
      const content=`<dl class="detail-grid">${detail('Recebido em',(window.MegaboxAnalyticsPanel?.leadDate(item,formatAnalyticsDateTime)||'Data não registrada')+(item.datePrecision==='day'&&typeof item.ts==='number'?' (sem horário)':''))}${detail('Nome',item.leadName)}${detail('Empresa',item.leadCompany)}${detail('E-mail',item.leadEmail)}${detail('Telefone',item.leadPhone)}${detail('CNPJ',item.leadCnpj)}${detail('Cidade / UF',[item.leadCity,item.leadState].filter(Boolean).join(' / '))}${detail('Interesse',item.itemName||item.itemId)}${detail('Página',item.page||'Página não registrada')}${detail('Dispositivo',item.device==='desktop'?'Desktop':item.device==='mobile'?'Mobile':'Não registrado')}${detail('Quantidade de anexos',String(item.leadAttachmentsCount??0))}${detail('Mensagem',item.leadMessage,true)}</dl><p class="help">Consulta de leitura. O registro original e os dados de contato não foram alterados.</p><div class="dialog-actions">${button('Fechar','dialog-close')}</div>`;
      showDialog('Contato da cotação','Dados do formulário preservados',content,{kind:'analytics-lead',requestId});
    }catch(error){
      if(state.modal?.kind==='analytics-lead'&&state.modal.requestId===requestId&&dialog.open)showDialog('Contato da cotação','Não foi possível concluir a consulta',`<p class="help">${esc(errorText(error))}</p><div class="dialog-actions">${button('Fechar','dialog-close')}</div>`,{kind:'analytics-lead',requestId});
    }
  }
  document.addEventListener('click',event=>{
    const place=event.target.closest?.('[data-analytics-place]');if(!place||state.tab!=='heatmap'||!isAdmin)return;
    event.preventDefault();state.heatFilters={...state.heatFilters,state:place.dataset.state||'',city:place.dataset.city||''};state.analyticsPageIndex=0;state.analyticsLeadPageIndex=0;loadHeatmap();
  });
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='hidden')pollAnalytics();});
  document.addEventListener('toggle',event=>{if(event.target.id==='analytics-filters'&&event.target.isConnected)state.analyticsFiltersOpen=event.target.open;},true);
  function startAnalyticsTimer(){if(analyticsTimer)clearInterval(analyticsTimer);if(isAdmin)analyticsTimer=setInterval(pollAnalytics,30000);}
  window.addEventListener('pagehide',()=>{if(analyticsTimer)clearInterval(analyticsTimer);analyticsTimer=null;});
  window.addEventListener('pageshow',event=>{if(event.persisted){startAnalyticsTimer();pollAnalytics();}});
  startAnalyticsTimer();

  function field(label,name,value = '',type = 'text',attributes = '',full = false,help = '') {
    return `<label class="field${full ? ' field-full' : ''}"><span>${esc(label)}${/\brequired\b/.test(attributes)?' <span class="required-mark" aria-hidden="true">*</span>':''}</span>${type === 'textarea' ? `<textarea name="${esc(name)}" ${attributes}>${esc(value)}</textarea>` : `<input type="${type}" name="${esc(name)}" value="${esc(value)}" ${attributes}>`}${help ? `<small>${esc(help)}</small>` : ''}</label>`;
  }
  function selectField(label,name,values,value = '',first = '',full = false) {
    return `<label class="field${full ? ' field-full' : ''}"><span>${esc(label)} <span class="required-mark" aria-hidden="true">*</span></span><select name="${esc(name)}" required>${options(MegaboxAdminData.withCurrentOption(values,value),value,first)}</select></label>`;
  }
  function showDialog(title,subtitle,body,modal = null) {
    setMoreOpen(false,false);
    if (dialogCleanup) {dialogCleanup();dialogCleanup=null;}
    state.modal = modal;
    if (modal && ['shipment','catalog'].includes(modal.kind)) {
      modal.newPhotos=[];modal.photoUrls=new Map();
      dialogCleanup=()=>{for(const url of modal.photoUrls.values())URL.revokeObjectURL(url);modal.photoUrls.clear();};
    }
    $('#dialog-content').innerHTML = `<div class="dialog-header"><div><h2 id="dialog-title">${esc(title)}</h2>${subtitle ? `<p id="dialog-description">${esc(subtitle)}</p>` : ''}</div><button type="button" class="icon-button" data-action="dialog-close" aria-label="Fechar">${icon('close')}</button></div><div class="dialog-body">${body}</div>`;
    initializeSelections(dialog);
    if(subtitle)dialog.setAttribute('aria-describedby','dialog-description');else dialog.removeAttribute('aria-describedby');
    if (!dialog.open) dialog.showModal();document.body.classList.add('panel-dialog-open');dialog.scrollTop = 0;hydrateImages(dialog);
    const firstField=$('form input:not([type="hidden"]):not([disabled]),form select:not([disabled]),form textarea:not([disabled])',dialog);firstField?.focus({preventScroll:true});
  }
  function clearDialogState() {if (dialogCleanup) {dialogCleanup();dialogCleanup=null;}state.modal=null;dialog.removeAttribute('aria-busy');document.body.classList.remove('panel-dialog-open');}
  function closeDialog() {if (state.busy) return;dialog.close();clearDialogState();}
  function lockDialog() {
    const controls=Array.from(dialog.querySelectorAll('button,input,select,textarea')).map(control=>({control,disabled:control.disabled}));
    controls.forEach(({control})=>control.disabled=true);dialog.setAttribute('aria-busy','true');
    return ()=>{controls.forEach(({control,disabled})=>{if(control.isConnected)control.disabled=disabled;});dialog.removeAttribute('aria-busy');};
  }
  function formBody(kind,fields,submitLabel = 'Salvar',after = '') {
    return `<form data-form="${esc(kind)}">${readOnly?'<p class="form-hint">Esta prévia permite consultar os dados e revisar os formulários. O salvamento está desativado.</p>':'<p class="form-hint">Os campos marcados com * são obrigatórios.</p>'}<div class="form-grid">${fields}</div>${after}<div class="form-error" role="alert" id="form-error" tabindex="-1"></div><div class="form-actions">${button('Cancelar','dialog-close')}<button class="btn btn-primary" type="submit"${readOnly?' disabled aria-disabled="true"':''}>${readOnly?'Somente consulta':esc(submitLabel)}</button></div></form>`;
  }
  function accountGroups() {
    const groups = new Map();state.clients.forEach(item => {const key=item.accountId || item.id;if (!groups.has(key)) groups.set(key,[]);groups.get(key).push(item);});
    groups.forEach(branches=>branches.sort((a,b)=>Number(Boolean(b.isMainBranch))-Number(Boolean(a.isMainBranch)) || MegaboxAdminData.branchLabel(a).localeCompare(MegaboxAdminData.branchLabel(b),'pt-BR')));
    return groups;
  }
  function shipmentCode() {
    const prefix = 'MBX-' + new Date().toISOString().slice(0,10).replace(/-/g,'') + '-';
    const max = state.shipments.reduce((value,item) => {const number = String(item.code || '').startsWith(prefix) ? Number(item.code.slice(prefix.length)) : 0;return Number.isFinite(number) ? Math.max(value,number) : value;},0);
    return prefix + String(max+1).padStart(4,'0');
  }
  function existingImages(paths) {
    return `<div class="existing-images">${paths.map((path,index) => `<div class="existing-image"><img data-file-path="${esc(path)}" alt="Imagem ${index+1}"><button type="button" data-action="image-remove" data-index="${index}" aria-label="Remover imagem ${index+1}">×</button></div>`).join('')}</div>`;
  }
  function renderNewPhotos() {
    const modal=state.modal,container=$('[data-preview="photos"]',dialog);
    if (!modal?.newPhotos || !container) return;
    for(const [file,url] of modal.photoUrls)if(!modal.newPhotos.includes(file)){URL.revokeObjectURL(url);modal.photoUrls.delete(file);}
    container.innerHTML=modal.newPhotos.length?`<div class="existing-images">${modal.newPhotos.map((file,index)=>{
      if(!modal.photoUrls.has(file))modal.photoUrls.set(file,URL.createObjectURL(file));
      return `<div class="existing-image"><img src="${esc(modal.photoUrls.get(file))}" alt="${esc(file.name)}"><button type="button" data-action="new-image-remove" data-index="${index}" aria-label="Remover nova foto ${index+1}">×</button></div>`;
    }).join('')}</div><p class="help" style="margin-top:10px">${modal.newPhotos.length} foto(s) nova(s). ${button('Limpar novas','new-images-clear','','btn-small')}</p>`:'';
  }
  function existingDocuments(documents) {
    return documents.map((item,index)=>{const file=MegaboxAdminData.documentFile(item);return `<div class="attachment-row"><span>${esc(file.name)}</span><div class="row-actions">${button('Baixar','file-open',file.path,'btn-small','download')}${actionIcon('Remover documento','document-remove',String(index),'trash')}</div></div>`;}).join('');
  }
  function uploadField(name,label,accept,multiple = true,help = '') {
    return `<div class="upload-field"><label for="upload-${esc(name)}">${esc(label)}</label><input type="file" id="upload-${esc(name)}" name="${esc(name)}" accept="${esc(accept)}"${multiple ? ' multiple' : ''}><p>${esc(help)}</p><div class="file-preview" data-preview="${esc(name)}"></div></div>`;
  }
  function openShipment(id = '') {
    if(!id && (!state.clients.length || !state.statuses.length)) {
      const needsClients=!state.clients.length,needsStatuses=!state.statuses.length;
      showDialog('Antes do primeiro envio','Organize os dados de destino e as etapas da entrega.',`<p class="form-hint">${needsClients && needsStatuses?'Cadastre um cliente e pelo menos um status para registrar o envio.':needsClients?'Cadastre um cliente para definir a filial de destino.':'Cadastre pelo menos um status para acompanhar a entrega.'}</p><div class="dialog-actions">${button('Fechar','dialog-close')}${needsStatuses?button('Gerenciar status','statuses','','','filter'):''}${needsClients?button('Cadastrar cliente','client-new','','btn-primary','plus'):''}</div>`);
      return;
    }
    const item = state.shipments.find(value => value.id === id) || {};
    const groups = accountGroups();const {accountId,branchId}=MegaboxAdminData.shipmentSelection(state.clients,item);
    const branchValues = (groups.get(accountId) || []).map(branch => ({value:branch.id,label:MegaboxAdminData.branchLabel(branch)}));
    const photos = [...(item.photos || [])];const documents = [...(item.documents || [])];
    const modal = {kind:'shipment',id,photos,documents};
    const fields = selectField('Cliente','clientId',[...groups].map(([key,branches]) => ({value:key,label:displayClient(branches.find(branch => branch.isMainBranch) || branches[0])})),accountId,'Selecione um cliente') + selectField('Filial','clientBranchId',branchValues,branchId,'Selecione uma filial') + field('Código do envio','code',item.code || shipmentCode(),'text','maxlength="100" required') + field('Entrega estimada','eta',item.eta || '','text','required inputmode="numeric" maxlength="10" placeholder="dd/mm/aaaa"') + selectField('Status','status',state.statuses.map(status => status.name),item.status || state.statuses.find(status => status.isInitial)?.name || '','Selecione um status') + field('Descrição','description',item.description || '','textarea','maxlength="12000"',true) + `<div class="field field-full"><span>Fotos do envio</span><div id="existing-images">${existingImages(photos)}</div>${uploadField('photos','Adicionar fotos','image/*',true,'Até 3 fotos no total. Cada arquivo pode ter no máximo 15 MB.')}</div><div class="field field-full"><span>Documentos do envio</span><div id="existing-documents">${existingDocuments(documents)}</div><div id="new-documents"></div>${button('Adicionar documento','document-add','','btn-small','plus')}<small>Até 10 documentos no total. Nomeie cada documento antes de enviar.</small></div>`;
    showDialog(id ? 'Editar envio' : 'Registrar envio','Vincule a entrega ao cliente e à filial de destino.',formBody('shipment',fields,id ? 'Salvar alterações' : 'Registrar envio'),modal);
  }
  function updateBranchOptions(form) {
    const account = form.elements.clientId.value;const select = form.elements.clientBranchId;const branches = accountGroups().get(account) || [];
    const selected=branches.find(item=>item.isMainBranch)?.id || branches[0]?.id || '';
    select.innerHTML = options(branches.map(item => ({value:item.id,label:MegaboxAdminData.branchLabel(item)})),selected,'Selecione uma filial');select.value=selected;
  }
  function openClient(id = '') {
    const item = state.clients.find(value => value.id === id) || {};
    const fields = field('Responsável','responsavel',item.responsavel || item.name || '','text','required maxlength="200"') + field('E-mail','email',item.email || '','email','required maxlength="254"') + field('Razão social','razaoSocial',item.razaoSocial || item.company || '','text','required maxlength="250"') + field('CNPJ','cnpj',item.cnpj || '','text','required maxlength="24" placeholder="00.000.000/0000-00"') + field('Telefone','telefone',item.telefone || item.phone || '','tel','required maxlength="30"') + selectField('Status','status',['Ativo','Inativo'],item.status || 'Ativo') + field('Endereço','endereco',item.endereco || item.city || '','text','required maxlength="500"',true) + field('Observações','notes',item.notes || '','textarea','maxlength="12000"',true);
    showDialog(id ? 'Editar cliente' : 'Cadastrar cliente',id ? 'Atualize os dados da unidade selecionada.' : 'Após o cadastro, envie o link para o cliente definir a senha.',formBody('client',fields,id ? 'Salvar alterações' : 'Cadastrar e gerar link'),{kind:'client',id});
  }
  function showInvite(item,title = 'Convite gerado') {
    const links = inviteLinks(item);
    showDialog(item.passwordLink ? 'Link de definição de senha' : title,item.passwordLink ? 'Envie este link ao cliente para ele definir a senha do portal.' : 'Envie o link ao cliente para que ele conclua o acesso.',`${links.length ? links.map(link => `<div class="invite-link"><input value="${esc(link)}" readonly aria-label="Link de acesso"><button class="btn btn-primary" type="button" data-action="copy-link">Copiar</button></div>`).join('') : '<div class="notice">O servidor não retornou um link de acesso. Atualize a lista ou tente novamente.</div>'}<p class="help" style="margin-top:15px">${item.expiresAt ? 'Válido até ' + esc(formatDateTime(item.expiresAt)) + '. ' : ''}O link é temporário e pode ser utilizado uma única vez.</p><div class="dialog-actions">${button('Fechar','dialog-close')}</div>`);
  }
  function openInvite() {showDialog('Gerar convite','Crie um acesso temporário para cadastrar um cliente.',formBody('invite',field('Validade do link (horas)','expiresInHours','48','number','required min="1" max="168" step="1"',true,'Escolha de 1 a 168 horas.'),'Gerar link'),{kind:'invite'});}
  function openUser(id = '') {
    const item = state.users.find(value => value.uid === id) || {};
    const currentRole=item.role || (id?'unknown':'seller');
    const roleOptions=[{value:'admin',label:'Administrador'},{value:'seller',label:'Vendedor'},{value:'client',label:'Cliente'}];
    const roleField= `<label class="field"><span>Perfil de acesso</span><select name="role" required>${!MegaboxAdminData.isRole(currentRole)?`<option value="${esc(currentRole)}" selected disabled>Sem perfil definido (manter)</option>`:''}${options(roleOptions,currentRole)}</select>${!MegaboxAdminData.isRole(currentRole)?'<small>Escolha outro perfil apenas se desejar alterar a permissão deste usuário.</small>':''}</label>`;
    const fields = field('Nome do usuário','displayName',item.displayName || '','text','maxlength="200"') + field('E-mail','email',item.email || '','email','required maxlength="254"') + roleField + selectField('Situação do acesso','access',[{value:'active',label:'Ativo'},{value:'inactive',label:'Inativo'}],item.disabled ? 'inactive' : 'active') + field(id ? 'Nova senha (opcional)' : 'Senha','password','','password',`${id ? '' : 'required '}minlength="6" autocomplete="new-password"`,true,id ? 'Deixe em branco para manter a senha atual.' : 'Use ao menos 6 caracteres.');
    const detail = id ? `<div class="detail-section"><p class="help">UID: ${esc(item.uid)}<br>Criado em: ${esc(formatDateTime(item.createdAt))}<br>Último acesso: ${esc(formatDateTime(item.lastSignInAt))}</p></div>` : '';
    showDialog(id ? 'Editar usuário' : 'Criar usuário','O perfil define os recursos disponíveis para este acesso.',formBody('user',fields,id ? 'Salvar alterações' : 'Criar usuário',detail),{kind:'user',id,originalRole:currentRole});
  }
  function openCatalog(id = '') {
    const item = state.catalog.find(value => value.id === id) || {};
    const photos = [...(item.images || [])];
    const categories = unique(state.catalog.filter(value => value.type === 'categoria' && value.status !== 'Inativo').map(value => value.name).concat(item.category || []));
    const fields = field('Nome do item','name',item.name || '','text','required maxlength="250"',true) + selectField('Tipo','type',[{value:'produto',label:'Produto'},{value:'servico',label:'Serviço'}],item.type || 'produto') + selectField('Status','status',['Ativo','Inativo'],item.status || 'Ativo') + `<label class="field"><span>Categoria</span><select name="category">${options(categories,item.category || '','Sem categoria')}</select></label>` + field('Preço (R$)','price',item.price ?? '','number','min="0" step="0.01" placeholder="Sob consulta"') + field('Materiais','materials',Array.isArray(item.materials) ? item.materials.join(', ') : item.materials || '','text','maxlength="1000"',true,'Separe os materiais por vírgulas.') + field('Descrição','description',item.description || '','textarea','maxlength="20000"',true) + `<div class="field field-full"><span>Fotos do item</span><div id="existing-images">${existingImages(photos)}</div>${uploadField('photos','Adicionar fotos','image/*',true,'Até 3 fotos no total. Cada arquivo pode ter no máximo 15 MB.')}</div>`;
    showDialog(id ? 'Editar item do catálogo' : 'Novo item do catálogo','Cadastre os detalhes que os clientes encontrarão no site.',formBody('catalog',fields,id ? 'Salvar alterações' : 'Cadastrar item'),{kind:'catalog',id,photos});
  }
  function openCategories() {
    const categories = state.catalog.filter(item => item.type === 'categoria');
    const rows = categories.map(item => `<div class="category-row"><strong>${esc(item.name)}</strong>${actionIcon('Editar categoria','category-edit',item.id,'edit')}${actionIcon('Excluir categoria','category-delete',item.id,'trash','btn-danger-text')}</div>`).join('');
    showDialog('Categorias do catálogo','Organize produtos e serviços com categorias claras.',`<div class="category-list">${rows || '<p class="help">Nenhuma categoria cadastrada.</p>'}</div>${formBody('category',field('Nome da categoria','name','','text','required maxlength="200"',true),'Adicionar categoria')}`,{kind:'category'});
  }
  function openCategoryEdit(id) {
    const item = state.catalog.find(value => value.id === id);if (!item) return;
    showDialog('Editar categoria','A mudança será salva no catálogo.',formBody('category',field('Nome da categoria','name',item.name,'text','required maxlength="200"',true)),{kind:'category',id});
  }
  function openStatuses(editId = '') {
    const current = state.statuses.find(item => item.id === editId) || {};
    const rows = state.statuses.map(item => `<div class="status-row"><span class="color-swatch" style="background:${statusColor(item.name) || '#730790'}"></span><span class="status-label">${esc(item.name)}</span>${item.isInitial ? badge('Inicial') : ''}${item.isFinal ? badge('Final','green') : ''}${actionIcon('Editar status','status-edit',item.id,'edit')}${actionIcon('Excluir status','status-delete',item.id,'trash','btn-danger-text')}</div>`).join('');
    const fields = field('Nome do status','name',current.name || '','text','required maxlength="100"') + `<label class="field"><span>Cor</span><input type="color" name="color" value="${esc(/^#[\da-f]{6}$/i.test(current.color || '') ? current.color : '#730790')}" style="height:39px;width:100%;border:1px solid var(--line);border-radius:9px;padding:4px"></label><label class="check-field"><input type="checkbox" name="isInitial"${current.isInitial ? ' checked' : ''}> Status inicial do envio</label><label class="check-field"><input type="checkbox" name="isFinal"${current.isFinal ? ' checked' : ''}> Status final do envio</label>`;
    showDialog('Gerenciar status','Defina as etapas usadas para acompanhar as entregas.',`<div class="status-list">${rows || '<p class="help">Nenhum status cadastrado. Adicione o primeiro status.</p>'}</div>${formBody('status',fields,editId ? 'Salvar status' : 'Adicionar status')}`,{kind:'status',id:editId});
  }

  async function signedURL(path) {
    if (!path) throw new Error('Arquivo sem caminho associado.');
    if (/^https?:\/\//i.test(path) || String(path).startsWith('/imagens_megabox/')) return path;
    return state.signed.get(path,async()=>{
      const value = await api('/api/uploads/signed-url',{method:'POST',body:{path,action:'read'}});
      if (!value?.url || !/^https?:\/\//i.test(value.url) && !String(value.url).startsWith('/')) throw new Error('O servidor não retornou um link de download válido.');
      return value.url;
    });
  }
  async function loadImage(image) {
    image.dataset.resolving='1';
    try {
      const url=await signedURL(image.dataset.filePath);
      if(!image.isConnected)return;
      image.addEventListener('error',()=>{image.alt='Imagem indisponível';},{once:true});image.src=url;
    } catch {
      if(!image.isConnected)return;
      image.alt='Imagem indisponível';image.title='Não foi possível carregar o arquivo.';
    }
  }
  const imageScheduler=MegaboxAdminData.createImageScheduler({
    observerFactory:typeof window.IntersectionObserver==='function'?callback=>new window.IntersectionObserver(callback,{rootMargin:'300px 0px'}):null,
    load:loadImage,
    isReady:image=>/^https?:\/\//i.test(image.dataset.filePath) || String(image.dataset.filePath).startsWith('/imagens_megabox/') || state.signed.peek(image.dataset.filePath)!==undefined
  });
  function hydrateImages(context = document) {
    context.querySelectorAll('img[data-file-path]:not([data-resolving]):not([data-observed])').forEach(image=>{
      imageScheduler.schedule(image,{immediate:context===dialog || Boolean(image.closest('dialog'))});
    });
  }
  function detail(label,value,full = false) {return `<div${full ? ' class="full"' : ''}><dt>${esc(label)}</dt><dd>${esc(value || '—')}</dd></div>`;}
  function openClientDetail(id) {
    const item = state.clients.find(value => value.id === id);if (!item) return;
    const digits = String(item.telefone || item.phone || '').replace(/\D/g,'');const whatsapp = digits ? 'https://wa.me/' + (digits.startsWith('55') ? digits : '55' + digits) : '';
    const shipments = state.shipments.filter(value => value.clientBranchId === id || value.clientId === id);
    showDialog('Detalhes do cliente',branchClient(item),`<dl class="detail-grid">${detail('Responsável',item.responsavel || item.name)}${detail('Razão social',item.razaoSocial || item.company)}${detail('CNPJ',item.cnpj)}${detail('Status',item.status || 'Ativo')}${detail('E-mail',item.email)}${detail('Telefone',item.telefone || item.phone)}${detail('Endereço',item.endereco || item.city,true)}${detail('Vendedor',sellerName(item.sellerId))}${detail('Atualizado em',formatDateTime(item.updatedAt))}${detail('Observações',item.notes,true)}</dl><div class="detail-section"><h3>Envios desta unidade</h3><p class="help">${shipments.length} envio(s) nos registros carregados.</p></div><div class="dialog-actions">${whatsapp ? `<a class="btn" href="${esc(whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${item.email ? `<a class="btn" href="mailto:${esc(item.email)}">E-mail</a>` : ''}${button('Editar cliente','client-edit',id,'btn-primary','edit')}</div>`);
  }
  function openShipmentDetail(id) {
    const item = state.shipments.find(value => value.id === id);if (!item) return;
    const issues = issueList(item);
    showDialog('Detalhes do envio',item.code || item.id,`<dl class="detail-grid">${detail('Cliente / filial',clientName(item),true)}${detail('Status',item.status)}${detail('Entrega estimada',formatDate(item.eta))}${detail('Vendedor',sellerName(item.sellerId))}${detail('Confirmado em',formatDateTime(item.confirmedAt))}${detail('Descrição',item.description,true)}</dl><div class="detail-section"><h3>Fotos do envio</h3>${item.photos?.length ? `<div class="gallery">${item.photos.map((path,index) => `<button type="button" class="btn" data-action="file-open" data-id="${esc(path)}" style="padding:0;border:0"><img data-file-path="${esc(path)}" alt="Foto do envio ${index+1}"></button>`).join('')}</div>` : '<p class="help">Nenhuma foto anexada.</p>'}</div><div class="detail-section"><h3>Documentos</h3><div class="attachment-list">${(Array.isArray(item.documents) ? item.documents : []).map(document => {const file=MegaboxAdminData.documentFile(document);return `<div class="attachment-row"><span>${icon('document')} ${esc(file.name)}</span>${button('Baixar','file-open',file.path,'btn-small','download')}</div>`;}).join('') || '<p class="help">Nenhum documento anexado.</p>'}</div></div><div class="detail-section"><h3>Ocorrências</h3>${issues.map(issue => `<div class="panel" style="padding:15px;margin-bottom:12px"><div style="display:flex;justify-content:space-between;gap:10px;margin-bottom:9px">${badge(issue.resolved ? 'Resolvida' : 'Pendente',issue.resolved ? 'green' : 'red')}<small class="help">${esc(formatDateTime(issue.createdAt))}</small></div><p style="font-size:12px;white-space:pre-wrap">${esc(issue.description)}</p>${issue.resolutionNote ? `<p class="help" style="margin-top:9px;color:var(--purple)">Observação da resolução: ${esc(issue.resolutionNote)}</p>` : ''}${issue.photos?.length ? `<div class="gallery" style="margin-top:12px">${issue.photos.map((path,index) => `<button type="button" class="btn" data-action="file-open" data-id="${esc(path)}" style="padding:0;border:0"><img data-file-path="${esc(path)}" alt="Foto da ocorrência ${index+1}"></button>`).join('')}</div>` : ''}<div style="margin-top:12px"><button type="button" class="btn btn-small" data-action="issue-resolve" data-id="${esc(item.id)}" data-issue="${esc(issue.id)}" data-resolved="${issue.resolved ? 'false' : 'true'}"${readOnly ? ' disabled aria-disabled="true"' : ''}>${issue.resolved ? 'Marcar como pendente' : 'Marcar como resolvida'}</button></div></div>`).join('') || '<p class="help">Nenhuma ocorrência registrada.</p>'}</div><div class="dialog-actions">${button('Fechar','dialog-close')}${button('Editar envio','shipment-edit',id,'btn-primary','edit')}</div>`);
  }
  function openLead(index) {
    const item = state.report?.leads?.[Number(index)];if (!item) return;
    showDialog('Contato do formulário',formatDateTime(item.ts),`<dl class="detail-grid">${detail('Nome',item.leadName)}${detail('Empresa',item.leadCompany)}${detail('E-mail',item.leadEmail)}${detail('Telefone',item.leadPhone)}${detail('CNPJ',item.leadCnpj)}${detail('Cidade / UF',[item.leadCity,item.leadState].filter(Boolean).join(' / '))}${detail('Interesse',item.itemName || item.itemId)}${detail('Página',item.page)}${detail('Dispositivo',item.device)}${detail('Quantidade de anexos',String(item.leadAttachmentsCount ?? 0))}${detail('Mensagem',item.leadMessage,true)}</dl><div class="dialog-actions">${button('Fechar','dialog-close')}${item.leadEmail ? `<a href="mailto:${esc(item.leadEmail)}" class="btn btn-primary">Enviar e-mail</a>` : ''}</div>`);
  }
  function openDelete(kind,id) {
    const names = {shipment:'este envio',client:'este cliente',invite:'este convite',catalog:'este item do catálogo',category:'esta categoria',status:'este status'};
    const client = kind === 'client' ? state.clients.find(item => item.id === id) : null;
    let countdown = client ? 10 : 0;
    const warning = client ? `A exclusão de ${displayClient(client)} é permanente e também remove os dados relacionados ao cliente. Confira os dados antes de continuar.` : `Deseja excluir ${names[kind] || 'este registro'}? Esta ação será aplicada à operação.`;
    showDialog('Confirmar exclusão','Revise o registro antes de excluir.',`<p style="font-size:13px">${esc(warning)}</p>${client ? `<div class="danger-zone"><strong>${esc(displayClient(client))}</strong><p>${esc(client.email || '')}<br>${esc(client.cnpj || '')}</p><label class="check-field"><input id="confirm-delete-check" type="checkbox"> Entendo que os dados serão excluídos permanentemente.</label></div>` : ''}<div id="form-error" class="form-error" role="alert"></div><div class="dialog-actions">${button('Cancelar','dialog-close')}<button class="btn btn-danger" id="confirm-delete" type="button" data-action="delete-confirm"${client ? ' disabled' : ''}>${client ? `Aguarde ${countdown}s` : 'Excluir registro'}</button></div>`,{kind:'delete',deleteKind:kind,id});
    if (client) {
      const update = () => {const target=$('#confirm-delete');if (!target) return;target.textContent=countdown > 0 ? `Aguarde ${countdown}s` : 'Excluir permanentemente';target.disabled=countdown>0 || !$('#confirm-delete-check')?.checked;};
      const interval = setInterval(() => {countdown--;update();if (countdown<=0) clearInterval(interval);},1000);
      $('#confirm-delete-check').addEventListener('change',update);dialogCleanup=()=>clearInterval(interval);
    }
  }
  function fileBase64(file) {return new Promise((resolve,reject) => {const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1] || '');reader.onerror=()=>reject(new Error('Não foi possível ler o arquivo ' + file.name));reader.readAsDataURL(file);});}
  async function upload(file,path,relatedType,relatedId,description,deferComplete = false) {
    if (file.size > 15*1024*1024) throw new Error(`O arquivo ${file.name} ultrapassa o limite de 15 MB.`);
    const contentType=file.type || 'application/octet-stream';const data=await fileBase64(file);
    const value=await api('/api/uploads/direct',{method:'POST',body:{filename:file.name,contentType,path,data}});
    if (!value?.path) throw new Error('O servidor não retornou o caminho do arquivo enviado.');
    const metadata={path:value.path,filename:file.name,contentType,size:Number(value.size ?? file.size),relatedType,relatedId:relatedId || '',description:description || ''};
    if (!deferComplete) await api('/api/uploads/complete',{method:'POST',body:metadata});
    return {name:description || file.name,path:value.path,contentType,size:metadata.size,uploadedAt:new Date().toISOString(),...(deferComplete ? {_metadata:metadata} : {})};
  }
  function selectedFiles(form,name) {return name==='photos' && state.modal?.newPhotos?state.modal.newPhotos:Array.from(form.elements[name]?.files || []);}
  function assertPhotos(files,total) {if (files.length && files.length+total>3) throw new Error('Envie no máximo 3 fotos no total.');}
  function cleanFileName(name) {return name.replace(/[^a-zA-Z0-9._-]/g,'_');}
  async function saveForm(form) {
    if (state.busy) return;
    const errorElement=$('#form-error',form);if (errorElement) errorElement.textContent='';
    if(readOnly){if(errorElement){errorElement.textContent='Esta prévia permite apenas consulta. Nenhuma alteração foi enviada.';errorElement.focus();}return;}
    const modal=state.modal;const values=Object.fromEntries(new FormData(form).entries());
    const submit=$('[type=submit]',form),oldLabel=submit?.textContent,unlock=lockDialog();state.busy=true;
    if(submit)submit.textContent='Salvando...';
    try {
      let result;let message='Alterações salvas.';let invite=null;
      switch (form.dataset.form) {
        case 'shipment': {
          const editing=Boolean(modal.id);
          if (!values.clientId || !values.clientBranchId) throw new Error('Selecione o cliente e a filial de destino.');
          const files=selectedFiles(form,'photos');assertPhotos(files,modal.photos.length);
          const rows=Array.from(form.querySelectorAll('[data-document-row]'));
          if (modal.documents.length+rows.length>10) throw new Error('Anexe no máximo 10 documentos.');
          for (const row of rows) if (!row.querySelector('[data-doc-name]').value.trim() || !row.querySelector('[data-doc-file]').files[0]) throw new Error('Informe o nome e selecione o arquivo de cada documento.');
          const photos=[...modal.photos];
          for (const file of files) {const uploaded=await upload(file,`shipments/${values.clientBranchId}/${Date.now()}-${cleanFileName(file.name)}`,'shipment-photo',modal.id,values.description);photos.push(uploaded.path);}
          const body={clientId:values.clientId,clientBranchId:values.clientBranchId,code:values.code.trim(),eta:values.eta,status:values.status,description:values.description.trim(),photos};
          result=await api('/api/shipments'+(modal.id ? '/'+enc(modal.id) : ''),{method:modal.id ? 'PATCH' : 'POST',body});
          const shipmentId=modal.id || result?.id;
          if (shipmentId) modal.id=shipmentId;
          modal.photos=photos;
          modal.newPhotos=[];renderNewPhotos();
          if (form.elements.photos) form.elements.photos.value='';
          $('#existing-images',form).innerHTML=existingImages(photos);hydrateImages(form);
          if (!shipmentId && rows.length) throw new Error('O envio foi salvo, mas o servidor não retornou o identificador para anexar os documentos.');
          const documents=[...modal.documents];
          for (const row of rows) {
            const file=row.querySelector('[data-doc-file]').files[0];const name=row.querySelector('[data-doc-name]').value.trim();
            const uploaded=row._megaboxUpload || await upload(file,`shipments/${values.clientBranchId}/docs/${Date.now()}-${cleanFileName(file.name)}`,'shipment-document',shipmentId,name);
            row._megaboxUpload=uploaded;documents.push(uploaded);
          }
          if (shipmentId) await api('/api/shipments/'+enc(shipmentId),{method:'PATCH',body:{documents}});
          message=editing ? 'Envio atualizado.' : 'Envio registrado.';break;
        }
        case 'client': {
          const body={responsavel:values.responsavel.trim(),email:values.email.trim(),razaoSocial:values.razaoSocial.trim(),cnpj:values.cnpj.trim(),endereco:values.endereco.trim(),telefone:values.telefone.trim(),status:values.status,notes:values.notes.trim()};
          result=await api('/api/clients/'+(modal.id ? enc(modal.id) : 'manual'),{method:modal.id ? 'PATCH' : 'POST',body});
          if (!modal.id) invite=result;message=modal.id ? 'Cliente atualizado.' : 'Cliente cadastrado.';break;
        }
        case 'invite':result=await api('/api/invites',{method:'POST',body:{email:'',name:'',expiresInHours:Number(values.expiresInHours)}});invite=result;message='Convite gerado.';break;
        case 'user': {
          const body={email:values.email.trim(),displayName:values.displayName.trim(),disabled:values.access === 'inactive'};
          const nextRole=modal.id?MegaboxAdminData.roleUpdate(modal.originalRole,values.role):values.role;
          if (nextRole!==undefined) body.role=nextRole;
          if (values.password) body.password=values.password;
          result=await api('/api/admin/users'+(modal.id ? '/'+enc(modal.id) : ''),{method:modal.id ? 'PATCH' : 'POST',body});message=modal.id ? 'Usuário atualizado.' : 'Usuário criado.';break;
        }
        case 'catalog': {
          const files=selectedFiles(form,'photos');assertPhotos(files,modal.photos.length);const images=[...modal.photos];
          const uploadedItems=modal.pendingUploads || [];modal.pendingUploads=uploadedItems;
          for (const file of files) {const uploaded=await upload(file,`catalog/${values.type}/${Date.now()}-${cleanFileName(file.name)}`,'catalog',modal.id,values.name,true);images.push(uploaded.path);uploadedItems.push(uploaded);}
          const body={name:values.name.trim(),type:values.type,status:values.status,category:values.category,description:values.description.trim(),materials:values.materials.split(',').map(value=>value.trim()).filter(Boolean),images};
          if (values.price !== '') {const price=Number(values.price);if (!Number.isFinite(price) || price<0) throw new Error('Informe um preço válido.');body.price=price;}
          else if (modal.id) body.price=null;
          const editing=Boolean(modal.id);
          result=await api('/api/catalog'+(modal.id ? '/'+enc(modal.id) : ''),{method:modal.id ? 'PATCH' : 'POST',body});
          modal.id=modal.id || result?.id;
          modal.photos=images;modal.newPhotos=[];renderNewPhotos();form.elements.photos.value='';$('#existing-images',form).innerHTML=existingImages(images);hydrateImages(form);
          if (uploadedItems.length && !modal.id) throw new Error('O item foi salvo, mas o servidor não retornou o identificador para vincular as fotos.');
          while (uploadedItems.length) {await api('/api/uploads/complete',{method:'POST',body:{...uploadedItems[0]._metadata,relatedId:modal.id}});uploadedItems.shift();}
          message=editing ? 'Item atualizado.' : 'Item cadastrado.';break;
        }
        case 'category':result=await api('/api/catalog'+(modal.id ? '/'+enc(modal.id) : ''),{method:modal.id ? 'PATCH' : 'POST',body:{name:values.name.trim(),type:'categoria',status:'Ativo'}});message=modal.id ? 'Categoria atualizada.' : 'Categoria criada.';break;
        case 'status':result=await api('/api/shipment-statuses'+(modal.id ? '/'+enc(modal.id) : ''),{method:modal.id ? 'PATCH' : 'POST',body:{name:values.name.trim(),isInitial:form.elements.isInitial.checked,isFinal:form.elements.isFinal.checked,color:values.color}});message=modal.id ? 'Status atualizado.' : 'Status adicionado.';break;
        default:throw new Error('Formulário não reconhecido.');
      }
      state.busy=false;closeDialog();toast(message);await loadData({force:true});if (invite) showInvite(invite);
      if (form.dataset.form === 'status') openStatuses();if (form.dataset.form === 'category') openCategories();
    } catch (error) {if (errorElement) {errorElement.textContent=errorText(error);errorElement.focus();}else toast(errorText(error),'error');}
    finally {state.busy=false;unlock();if (submit?.isConnected) submit.textContent=oldLabel;}
  }
  async function confirmDelete() {
    const modal=state.modal;if (!modal || modal.kind !== 'delete' || state.busy) return;
    const target=$('#confirm-delete');if (target?.disabled) return;const unlock=lockDialog();state.busy=true;
    const paths={shipment:'shipments',client:'clients',invite:'invites',catalog:'catalog',category:'catalog',status:'shipment-statuses'};
    try {await api('/api/'+paths[modal.deleteKind]+'/'+enc(modal.id),{method:'DELETE'});state.busy=false;closeDialog();toast('Registro excluído.');await loadData({force:true});if (modal.deleteKind === 'status') openStatuses();if (modal.deleteKind === 'category') openCategories();}
    catch (error) {$('#form-error').textContent=errorText(error);if (target) target.disabled=false;}
    finally {state.busy=false;unlock();}
  }
  function exportCSV() {
    if (!state.report) {toast('Carregue um relatório antes de exportar.','error');return;}
    const csv=MegaboxAdminData.csvReport(state.report);
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download=`megabox-leads-${state.report.fromDay}-a-${state.report.toDay}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  let pdfLibraries=null;
  function loadPDFLibraries() {
    if (pdfLibraries) return pdfLibraries;
    const load=url=>new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=url;script.onload=resolve;script.onerror=()=>{script.remove();reject(new Error('Não foi possível carregar o gerador de PDF. Tente novamente.'));};document.head.appendChild(script);});
    pdfLibraries=(async()=>{
      if (!window.jspdf?.jsPDF) await load('/assets/vendor/jspdf-4.1.0.umd.min.js');
      if (!window.jspdf?.jsPDF?.API?.autoTable) await load('/assets/vendor/jspdf-autotable-5.0.7.min.js');
      if (!window.jspdf?.jsPDF?.API?.autoTable) throw new Error('O gerador de tabelas do PDF não ficou disponível.');
      return window.jspdf.jsPDF;
    })().catch(error=>{pdfLibraries=null;throw error;});
    return pdfLibraries;
  }
  async function printReport(target) {
    if (!state.report) {toast('Carregue um relatório antes de exportar.','error');return;}
    const report=state.report,previous=target?.innerHTML;if(target){target.disabled=true;target.textContent='Gerando PDF...';}
    try {
      const PDF=await loadPDFLibraries(),doc=new PDF({orientation:'p',unit:'pt',format:'a4'});
      let logo=null;
      try {const response=await fetch('/imagens_megabox/logo%20minimalista.png');if(response.ok){const blob=await response.blob();logo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(blob);});}}catch{}
      MegaboxAdminData.writeReportPDF(doc,report,{logo});doc.save(`megabox-relatorio-${report.fromDay}-a-${report.toDay}.pdf`);
    } finally {if(target?.isConnected){target.disabled=false;target.innerHTML=previous;}}
  }
  function addDocumentRow() {
    const current=state.modal;if (!current || current.kind !== 'shipment') return;
    if (current.documents.length+document.querySelectorAll('[data-document-row]').length>=10) {toast('Anexe no máximo 10 documentos.','error');return;}
    const row=document.createElement('div');row.dataset.documentRow='1';row.className='upload-field';row.style.marginBottom='10px';
    row.innerHTML=`<div class="attachment-row" style="padding:0;border:0"><input data-doc-name placeholder="Nome do documento" aria-label="Nome do documento" required maxlength="200"><button class="icon-button" type="button" data-action="document-new-remove" aria-label="Remover novo documento">${icon('trash')}</button></div><input type="file" data-doc-file aria-label="Arquivo do documento" required>`;
    $('#new-documents').appendChild(row);row.querySelector('[data-doc-name]').focus();
  }
  async function handleAction(target) {
    const action=target.dataset.action,id=target.dataset.id || '';
    switch (action) {
      case 'retry-load':target.disabled=true;await loadData({force:true});break;
      case 'retry-report':await loadReport();break;
      case 'retry-heatmap':await loadHeatmap();break;
      case 'dialog-close':closeDialog();break;
      case 'shipment-new':openShipment();break;case 'shipment-edit':openShipment(id);break;case 'shipment-detail':openShipmentDetail(id);break;
      case 'client-new':openClient();break;case 'client-edit':openClient(id);break;case 'client-detail':openClientDetail(id);break;
      case 'invite-new':openInvite();break;case 'invite-detail':{const item=state.invites.find(value=>value.id===id);if(item)showInvite(item,'Link de convite');break;}
      case 'user-new':openUser();break;case 'user-edit':openUser(id);break;
      case 'catalog-new':openCatalog();break;case 'catalog-edit':openCatalog(id);break;
      case 'categories':openCategories();break;case 'category-edit':openCategoryEdit(id);break;
      case 'statuses':openStatuses();break;case 'status-edit':openStatuses(id);break;
      case 'shipment-delete':case 'client-delete':case 'invite-delete':case 'catalog-delete':case 'category-delete':case 'status-delete':openDelete(action.split('-')[0],id);break;
      case 'delete-confirm':await confirmDelete();break;
      case 'copy-link':{const input=target.parentElement.querySelector('input');try {await navigator.clipboard.writeText(input.value);target.textContent='Copiado';} catch {input.select();input.focus();toast('Selecione e copie o link com Ctrl+C.','error');}break;}
      case 'image-remove':if(state.modal?.photos){state.modal.photos.splice(Number(target.dataset.index),1);$('#existing-images').innerHTML=existingImages(state.modal.photos);hydrateImages(dialog);}break;
      case 'new-image-remove':if(state.modal?.newPhotos){state.modal.newPhotos.splice(Number(target.dataset.index),1);renderNewPhotos();}break;
      case 'new-images-clear':if(state.modal?.newPhotos){state.modal.newPhotos=[];renderNewPhotos();}break;
      case 'document-add':addDocumentRow();break;
      case 'document-remove':state.modal.documents.splice(Number(id),1);$('#existing-documents').innerHTML=existingDocuments(state.modal.documents);break;
      case 'document-new-remove':target.closest('[data-document-row]')?.remove();break;
      case 'file-open':{target.disabled=true;const tab=window.open('about:blank','_blank');if(tab)tab.opener=null;try{const url=await signedURL(id);if(tab)tab.location.replace(url);else toast('Permita pop-ups para abrir o arquivo.','error');}catch(error){if(tab)tab.close();toast(errorText(error),'error');}finally{target.disabled=false;}break;}
      case 'issue-resolve':{target.disabled=true;try{await api(`/api/shipments/${enc(id)}/issues/${enc(target.dataset.issue)}`,{method:'PATCH',body:{resolved:target.dataset.resolved==='true'}});toast('Ocorrência atualizada.');await loadData({force:true});openShipmentDetail(id);}catch(error){toast(errorText(error),'error');target.disabled=false;}break;}
      case 'analytics-csv':exportAnalyticsCSV();break;
      case 'analytics-leads-csv':exportAnalyticsLeadsCSV();break;
      case 'analytics-lead-detail':await openAnalyticsLead(id);break;
      case 'analytics-leads-prev':state.analyticsLeadPageIndex=Math.max(0,(state.analyticsLeadPageIndex||0)-1);render();break;
      case 'analytics-leads-next':state.analyticsLeadPageIndex=(state.analyticsLeadPageIndex||0)+1;render();break;
      case 'analytics-pages-prev':state.analyticsPageIndex=Math.max(0,(state.analyticsPageIndex||0)-1);render();break;
      case 'analytics-pages-next':state.analyticsPageIndex=(state.analyticsPageIndex||0)+1;render();break;
      case 'analytics-clear':state.heatFilters={page:'all',device:'all',geoBasis:'lead',city:'',state:'',days:'all',fromDay:'',toDay:''};state.analyticsMapMetric='quoteSubmits';state.analyticsPageIndex=0;state.analyticsLeadPageIndex=0;delete state.filters.heatmap;loadHeatmap();break;
      case 'analytics-page':if(heatPages.some(page=>page.value===id)){state.heatFilters={...state.heatFilters,page:id};state.analyticsPageIndex=0;state.analyticsLeadPageIndex=0;loadHeatmap();}break;
      case 'analytics-journey':{const journey=state.heatmap?.quoteJourneys?.[Number(id)];if(journey&&window.MegaboxAnalyticsPanel)showDialog('Caminho até a cotação','Páginas observadas no período consultado',window.MegaboxAnalyticsPanel.journey(journey,{dateTime:formatAnalyticsDateTime}));break;}
      case 'report-csv':exportCSV();break;case 'report-print':await printReport(target);break;case 'lead-detail':openLead(id);break;
      case 'page-prev':state.pages[state.tab]=Math.max(1,(state.pages[state.tab]||1)-1);render();break;
      case 'page-next':state.pages[state.tab]=(state.pages[state.tab]||1)+1;render();break;
    }
  }
  document.addEventListener('click',event => {
    if(state.busy)return;
    const dockTab=event.target.closest('[data-dock-tab]');if(dockTab){setTab(dockTab.dataset.dockTab);return;}
    const mobileTab=event.target.closest('[data-mobile-tab]');if(mobileTab){setTab(mobileTab.dataset.mobileTab);return;}
    const dockUtility=event.target.closest('[data-dock-utility]');if(dockUtility){
      const source=({theme:$('#theme-toggle'),refresh:$('#refresh'),logout:$('#logout'),site:$('.site-link')})[dockUtility.dataset.dockUtility];
      if(dockUtility.disabled || !source || source.disabled)return;
      setMoreOpen(false,true);source.click();return;
    }
    if(event.target.closest('[data-clear-attention]')){if(state.filters[state.tab])delete state.filters[state.tab].attention;state.pages[state.tab]=1;render();return;}
    const dashboardLink=event.target.closest('[data-dashboard-link]');if(dashboardLink){applyDashboardLink(dashboardLink);return;}
    const searchResult=event.target.closest('[data-search-result]');if(searchResult){setTab(searchResult.dataset.searchResult);$('#panel-search-input').value='';handleAction(searchResult).catch(error=>toast(errorText(error),'error'));return;}
    if(!event.target.closest('#panel-search'))closePanelSearch();
    const tab=event.target.closest('[data-tab]');if(tab){setTab(tab.dataset.tab);return;}
    const action=event.target.closest('[data-action]');if(action&&!action.disabled) handleAction(action).catch(error=>toast(errorText(error),'error'));
  });
  document.addEventListener('input',event => {
    const target=event.target;
    if(target.id==='panel-search-input'){renderPanelSearch();return;}
    if(target.name==='eta' && target.closest('[data-form="shipment"]')) {target.value=MegaboxAdminData.maskEta(target.value);return;}
    if(!target.matches('[data-filter]'))return;
    const key=target.dataset.filter;if(key==='analyticsPage'||key==='analyticsSort')state.analyticsPageIndex=0;if(['analyticsLead','analyticsLeadOrigin','analyticsLeadSort'].includes(key))state.analyticsLeadPageIndex=0;if(!state.filters[state.tab])state.filters[state.tab]={};state.filters[state.tab][key]=target.value;state.pages[state.tab]=1;
    const start=target.selectionStart,end=target.selectionEnd;render();const next=$(`[data-filter="${key}"]`);next?.focus();if(next?.type==='search')next.setSelectionRange(start,end);
  });
  document.addEventListener('change',async event => {
    const target=event.target;
    if(target.matches('[data-dashboard-period]')){state.dashboardDays=[7,30,90].includes(Number(target.value))?Number(target.value):30;render();$('[data-dashboard-period]')?.focus();return;}
    if(target.matches('[data-filter]'))target.dispatchEvent(new Event('input',{bubbles:true}));
    if(target.dataset.statusId){const item=state.shipments.find(value=>value.id===target.dataset.statusId);if(!item)return;const previous=item.status;target.disabled=true;try{await api('/api/shipments/'+enc(item.id),{method:'PATCH',body:{status:target.value}});item.status=target.value;toast('Status do envio atualizado.');render();await loadData({force:true});}catch(error){target.value=previous;toast(errorText(error),'error');}finally{target.disabled=false;}}
    if(target.name==='clientId'&&target.closest('[data-form="shipment"]'))updateBranchOptions(target.form);
    if(target.type==='file'&&target.name){
      if(target.name==='photos' && state.modal?.newPhotos){const selection=MegaboxAdminData.selectPhotoFiles(state.modal.photos.length,state.modal.newPhotos,Array.from(target.files||[]),state.modal.kind==='shipment');state.modal.newPhotos=selection.files;if(selection.rejected)toast('Limite de 3 fotos atingido. Os arquivos excedentes não foram adicionados.','error');target.value='';renderNewPhotos();}
      else {const preview=$(`[data-preview="${target.name}"]`,target.form);if(preview)preview.textContent=Array.from(target.files||[]).map(file=>file.name).join(', ');}
    }
    if(target.id==='analytics-auto-refresh'){state.analyticsAuto=target.checked;syncAnalyticsStatus();if(target.checked)pollAnalytics();}
    if(target.name==='days'&&target.form?.id==='heatmap-filter'&&target.value==='all'){target.form.elements.fromDay.value='';target.form.elements.toDay.value='';}
    if(target.matches('[data-analytics-map]')){
      if(target.dataset.analyticsMap==='group'){state.analyticsMapGroup=target.value==='cities'?'cities':'states';render();}
      else if(target.dataset.analyticsMap==='basis'){
        state.heatFilters.geoBasis=['visitor','page','lead'].includes(target.value)?target.value:'lead';if(state.heatFilters.geoBasis==='lead')state.analyticsMapMetric='quoteSubmits';state.analyticsLeadPageIndex=0;loadHeatmap();
      }else{
        state.analyticsMapMetric=target.value==='quoteSubmits'?'quoteSubmits':'pageViews';
        if(state.analyticsMapMetric==='pageViews'&&state.heatFilters.geoBasis==='lead'){state.heatFilters.geoBasis='visitor';state.analyticsLeadPageIndex=0;loadHeatmap();}else render();
      }
    }
  });
  document.addEventListener('submit',event => {
    const form=event.target;
    if(form.id==='panel-search'){
      event.preventDefault();const query=$('#panel-search-input').value.trim();if(query.length<2)return;
      const first=$('[data-search-result]',$('#panel-search-results'));if(first){first.click();return;}
      const tab=state.tab==='clients'?'clients':'shipments';state.filters[tab]={q:query};state.pages[tab]=1;setTab(tab);return;
    }
    if(form.dataset.form){event.preventDefault();saveForm(form);return;}
    if(form.id==='report-filter'||form.id==='heatmap-filter'){
      event.preventDefault();const values=Object.fromEntries(new FormData(form).entries());
      if(Boolean(values.fromDay)!==Boolean(values.toDay)){toast('Preencha a data inicial e a data final.','error');return;}
      if(values.fromDay&&values.fromDay>values.toDay){toast('A data inicial deve ser anterior à data final.','error');return;}
      if(form.id==='report-filter'){state.reportFilters=values;loadReport();}else{state.heatFilters=values;if(values.geoBasis==='lead')state.analyticsMapMetric='quoteSubmits';state.analyticsFiltersOpen=false;state.analyticsPageIndex=0;state.analyticsLeadPageIndex=0;loadHeatmap();}
    }
  });
  dialog.addEventListener('cancel',event=>{event.preventDefault();if(!state.busy)closeDialog();});
  dialog.addEventListener('close',()=>{if(!dialog.open)clearDialogState();});
  $('#refresh').addEventListener('click',()=>{loadData({force:true});if(state.tab==='reports')loadReport();if(state.tab==='heatmap')loadHeatmap();});
  $('#logout').addEventListener('click',async()=>{const target=$('#logout');target.disabled=true;syncDockUtilities();try{await api('/_system/logout',{method:'POST',body:{csrf:config.csrf}});location.assign('/login/'+(isAdmin?'administrador':'vendedor')+'/');}catch(error){toast(errorText(error),'error');target.disabled=false;}finally{syncDockUtilities();}});
  const mobileViewport=window.matchMedia('(max-width: 900px)');
  function setMobileMenu() {
    // The floating dock replaces the old mobile drawer. Keep desktop collapse
    // preferences, but never expose hidden sidebar controls on a small screen.
    document.body.classList.remove('sidebar-open');
    $('#sidebar').inert=mobileViewport.matches || document.body.classList.contains('more-open');
    if(mobileViewport.matches)$('#sidebar').setAttribute('aria-hidden','true');else $('#sidebar').removeAttribute('aria-hidden');
    for(const id of ['mobile-menu','mobile-menu-close']){const control=$('#'+id);control.hidden=true;control.disabled=true;control.setAttribute('aria-hidden','true');control.setAttribute('aria-expanded','false');}
  }
  function updateDockNavigation() {
    document.querySelectorAll('[data-dock-tab],[data-mobile-tab]').forEach(item=>{
      const active=(item.dataset.dockTab || item.dataset.mobileTab)===state.tab;
      item.classList.toggle('is-active',active);
      if(active)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');
    });
    const trigger=$('#dock-more');if(!trigger)return;
    const primary=Array.from(document.querySelectorAll('[data-dock-tab]')).map(item=>item.dataset.dockTab);
    const secondary=!primary.includes(state.tab),shortLabel=({users:'Usuários',catalog:'Catálogo',heatmap:'Mapa de calor'})[state.tab] || labels[state.tab][0];
    trigger.classList.toggle('is-active',secondary);
    trigger.setAttribute('aria-label',secondary?'Mais opções. Área atual: '+labels[state.tab][0]:'Mais opções');
    trigger.title=secondary?'Mais opções · '+labels[state.tab][0]:'Mais opções';
    const current=$('.dock-more-current',trigger);current.hidden=!secondary;current.textContent=secondary?shortLabel:'';
    const image=$('img',trigger);image.src='/assets/panel-icons/'+(secondary?state.tab:'more')+'.webp?v='+enc(config.iconVersion || '1');
  }
  function syncDockUtilities() {
    const dark=document.documentElement.dataset.theme==='dark';
    for(const kind of ['theme','refresh','logout']){
      const control=$('[data-dock-utility="'+kind+'"]');if(!control)continue;
      const source=$('#'+({theme:'theme-toggle',refresh:'refresh',logout:'logout'})[kind]);
      control.disabled=Boolean(source?.disabled);control.setAttribute('aria-disabled',String(control.disabled));
      const label=kind==='theme'?(dark?'Ativar tema claro':'Ativar tema escuro'):kind==='refresh'?(control.disabled?'Atualizando dados…':'Atualizar dados'):(control.disabled?'Saindo…':'Sair');
      control.setAttribute('aria-label',label);const copy=$('[data-utility-label]',control);if(copy)copy.textContent=label;
      if(kind==='theme')control.setAttribute('aria-pressed',String(dark));
    }
  }
  function moreFocusables() {
    return Array.from($('#mobile-more').querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(item=>!item.hidden && !item.closest('[hidden]') && item.getAttribute('aria-hidden')!=='true');
  }
  function setMoreOpen(open,restoreFocus=true) {
    const sheet=$('#mobile-more'),trigger=$('#dock-more');if(!sheet || !trigger)return;
    const wasOpen=!sheet.hidden,expanded=Boolean(open) && mobileViewport.matches && !dialog.open;
    if(expanded)closePanelSearch();
    document.body.classList.toggle('more-open',expanded);sheet.hidden=!expanded;sheet.inert=!expanded;
    $('#mobile-more-backdrop').hidden=!expanded;trigger.setAttribute('aria-expanded',String(expanded));
    $('.main-shell').inert=expanded;$('.skip-link').inert=expanded;
    setMobileMenu();syncDockUtilities();
    if(expanded){if(!wasOpen)(moreFocusables()[0] || sheet).focus({preventScroll:true});}
    else if(wasOpen && restoreFocus && mobileViewport.matches && !dialog.open)trigger.focus({preventScroll:true});
  }
  function updateCollapseControl(){const collapsed=document.body.classList.contains('nav-collapsed');$('#collapse-nav').setAttribute('aria-expanded',String(!collapsed));$('#collapse-nav').setAttribute('aria-label',collapsed?'Expandir menu':'Recolher menu');}
  function updateThemeControl(){const dark=document.documentElement.dataset.theme==='dark';$('#theme-toggle').setAttribute('aria-pressed',String(dark));$('#theme-toggle').setAttribute('aria-label',dark?'Ativar tema claro':'Ativar tema escuro');syncDockUtilities();}
  $('#dock-more').addEventListener('click',()=>setMoreOpen(true));
  $('#mobile-more-close').addEventListener('click',()=>setMoreOpen(false));
  $('#mobile-more-backdrop').addEventListener('click',()=>setMoreOpen(false));
  document.addEventListener('focusin',event=>{if(document.body.classList.contains('more-open') && !$('#mobile-more').contains(event.target))(moreFocusables()[0] || $('#mobile-more')).focus({preventScroll:true});});
  document.addEventListener('keydown',event=>{
    if(document.body.classList.contains('more-open')){
      if(event.key==='Escape'){event.preventDefault();setMoreOpen(false);return;}
      if(event.key==='Tab'){
        const controls=moreFocusables(),first=controls[0],last=controls[controls.length-1],current=document.activeElement;
        if(!first){event.preventDefault();$('#mobile-more').focus();}
        else if(event.shiftKey && (current===first || !$('#mobile-more').contains(current))){event.preventDefault();last.focus();}
        else if(!event.shiftKey && (current===last || !$('#mobile-more').contains(current))){event.preventDefault();first.focus();}
      }
      return;
    }
    if(event.key==='Escape')closePanelSearch();
    if(event.key==='/'&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!dialog.open&&!document.body.classList.contains('sidebar-open')&&!event.target.closest('input,textarea,select,[contenteditable="true"]')){event.preventDefault();$('#panel-search-input')?.focus();}
  });
  const updateMobileViewport=()=>{const wasOpen=document.body.classList.contains('more-open');setMoreOpen(false,false);setMobileMenu();if(wasOpen && !mobileViewport.matches && !dialog.open)$('#page-title').focus({preventScroll:true});};
  if(mobileViewport.addEventListener)mobileViewport.addEventListener('change',updateMobileViewport);else mobileViewport.addListener(updateMobileViewport);
  $('#collapse-nav').addEventListener('click',()=>{document.body.classList.toggle('nav-collapsed');updateCollapseControl();try{localStorage.setItem('megabox_admin_nav',document.body.classList.contains('nav-collapsed')?'collapsed':'expanded');}catch{}});
  $('#theme-toggle').addEventListener('click',()=>{const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=theme;updateThemeControl();try{localStorage.setItem('megabox_admin_theme',theme);}catch{}});
  try {document.documentElement.dataset.theme=localStorage.getItem('megabox_admin_theme')||'light';if(localStorage.getItem('megabox_admin_nav')==='collapsed')document.body.classList.add('nav-collapsed');}catch{}
  updateCollapseControl();updateThemeControl();
  $('#today').textContent=new Date().toLocaleDateString('pt-BR',{day:'2-digit',month:'long',year:'numeric'});
  const query=new URLSearchParams(location.search);const initialTab=location.pathname.replace(/\/$/,'').endsWith('/heatmap')?'heatmap':query.get('tab')||config.initialTab||'overview';
  if(initialTab==='heatmap'){for(const key of ['page','device','days','fromDay','toDay','geoBasis','city','state'])if(query.has(key))state.heatFilters[key]=query.get(key);if(state.heatFilters.page!=='all'&&!heatPages.some(item=>item.value===state.heatFilters.page))state.heatFilters.page='all';if(!['all','desktop','mobile'].includes(state.heatFilters.device))state.heatFilters.device='all';if(!['visitor','page','lead'].includes(state.heatFilters.geoBasis))state.heatFilters.geoBasis='lead';if(query.get('period')==='all')state.heatFilters.days='all';}
  setTab(initialTab,false);loadData();
})();
