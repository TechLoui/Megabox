const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const data=require('../public_html/assets/admin.js');

async function run() {
  const matrix={id:'account-a',accountId:'account-a',isMainBranch:true,branchName:'Matriz',city:'Goiânia',cnpj:'matrix-cnpj'};
  const branch={id:'branch-b',accountId:'account-a',isMainBranch:false,branchName:'Matriz',city:'Anápolis',cnpj:'branch-cnpj'};
  for (const clients of [[matrix,branch],[branch,matrix]]) {
    assert.equal(data.findClient(clients,'account-a'),matrix,'Exact matrix id must win over another branch with the same accountId');
    assert.equal(data.findClient(clients,'branch-b'),branch,'Exact branch id retained');
    assert.deepEqual(data.shipmentSelection(clients,{clientId:'account-a',clientBranchId:'branch-b'}),{accountId:'account-a',branchId:'branch-b'});
  }
  assert.equal(data.findClient([{...branch,accountId:'legacy-account'},{...matrix,id:'matrix-id',accountId:'legacy-account'}],'legacy-account').id,'matrix-id','Account lookup chooses its declared matrix');
  assert.deepEqual(data.shipmentSelection([{id:'legacy-branch',branchName:'Unidade'}],{clientBranchId:'legacy-branch'}),{accountId:'legacy-branch',branchId:'legacy-branch'},'Legacy client without accountId remains selected');
  assert.notEqual(data.branchLabel(matrix),data.branchLabel(branch),'Same-name branches remain distinguishable by destination and CNPJ');
  assert.equal(data.findClient([matrix],undefined),undefined);
  for (const oldRole of ['unknown',undefined,null,'legacy']) {
    assert.equal(data.roleUpdate(oldRole,oldRole),undefined,'Saving unknown role without explicit selection must preserve claims');
    assert.equal(data.roleUpdate(oldRole,undefined),undefined,'Disabled current-role option omitted from FormData must not become admin');
  }
  assert.equal(data.roleUpdate('seller','seller'),undefined,'Unchanged role omitted');
  assert.equal(data.roleUpdate('unknown','seller'),'seller','Explicit recognized role can be assigned');
  assert.equal(data.roleUpdate('client','admin'),'admin','Explicit administrator selection remains available');
  assert.equal(data.roleUpdate('admin','arbitrary'),undefined);
  assert.equal(data.friendlyError('Forbidden',403),'Seu perfil não tem permissão para esta operação.');
  assert.equal(data.friendlyError('Cannot demote current admin',400),'Você não pode remover seu próprio perfil de administrador.');
  assert.equal(data.friendlyError('Expired token',401),'Sua sessão expirou. Entre novamente para continuar.');
  assert.deepEqual(data.withCurrentOption(['Ativo','Inativo'],'Bloqueado')[0],{value:'Bloqueado',label:'Bloqueado (atual)'},'Existing custom status must remain selectable without being overwritten by the first predefined option');
  assert.equal(data.withCurrentOption(['Ativo','Inativo'],'Ativo').length,2);
  assert.equal(data.storedDate('05/06/2026'),'05/06/2026','Ambiguous Brazilian ETA must not become May 6');
  assert.equal(data.storedDate('25/12/2026'),'25/12/2026','Existing Brazilian ETA stays visible');
  assert.equal(data.storedDate('2026-06-05'),'05/06/2026','ISO legacy ETA remains understandable');
  assert.equal(data.maskEta('25122026'),'25/12/2026','New ETA submissions follow the existing Brazilian API contract');
  assert.equal(data.maskEta('25/12/2026'),'25/12/2026');
  const originalDocument={storagePath:'shipments/old/report.pdf',filename:'Relatório antigo.pdf'};
  assert.deepEqual(data.documentFile(originalDocument),{path:'shipments/old/report.pdf',name:'Relatório antigo.pdf'});
  assert.deepEqual(originalDocument,{storagePath:'shipments/old/report.pdf',filename:'Relatório antigo.pdf'},'Rendering a legacy document must not mutate its stored metadata');
  assert.deepEqual(data.documentFile({path:'fresh/path.pdf',storagePath:'legacy/path.pdf',url:'https://example.test/stale-signed-link',name:'Comprovante'}),{path:'fresh/path.pdf',name:'Comprovante'},'Storage path takes precedence over potentially expired saved URLs');
  assert.deepEqual(data.documentFile({url:'https://example.test/file.pdf',filename:'Arquivo.pdf'}),{path:'https://example.test/file.pdf',name:'Arquivo.pdf'});
  const photoA={name:'a.jpg'},photoB={name:'b.heic'},photoC={name:'c.gif'};
  const firstSelection=data.selectPhotoFiles(0,[],[photoA],true);
  assert.deepEqual(data.selectPhotoFiles(0,firstSelection.files,[photoB,photoC],true).files,[photoA,photoB,photoC],'Shipment photo selection accumulates across multiple chooser actions');
  assert.deepEqual(data.selectPhotoFiles(1,[photoA],[photoB,photoC],true),{files:[photoA,photoB],rejected:1},'New selections respect the three-photo limit without dropping existing selections');
  assert.deepEqual(data.selectPhotoFiles(1,[photoA],[photoB],false).files,[photoB],'Catalog chooser keeps its original replacement behavior');
  const legacy=data.issues({issueReports:[{},null,{description:'  '}],issueDescription:' Problema antigo ',issuePhotos:[' old.jpg ',''],createdAt:'2026-01-01'});
  assert.equal(legacy[0].id,'legacy-issue');assert.equal(legacy[0].description,'Problema antigo');assert.deepEqual(legacy[0].photos,['old.jpg']);assert.equal(legacy[0].createdAt,'2026-01-01');
  const issues=data.issues({issueReports:[{}, {description:' Falta produto ',photos:[' a.png ',''],resolutionNote:'Reposição enviada',resolved:true},{photos:['b.png']}]});
  assert.deepEqual(issues.map(issue=>issue.id),['issue-2','issue-3'],'Stable backend-compatible issue ids retain original array indices');
  assert.equal(issues[0].resolutionNote,'Reposição enviada');assert.equal(issues[0].resolved,true);assert.equal(issues[1].description,'Problema reportado');
  let now=100,calls=0;
  const cache=data.createSignedCache({now:()=>now,ttl:840000});
  const loader=async()=>`signed-${++calls}`;
  const concurrent=await Promise.all([cache.get('photo',loader),cache.get('photo',loader)]);
  assert.deepEqual(concurrent,['signed-1','signed-1']);assert.equal(calls,1,'Concurrent image/download requests share one signing request');
  now+=839999;assert.equal(await cache.get('photo',loader),'signed-1');
  now+=1;assert.equal(await cache.get('photo',loader),'signed-2','Expired signed link refreshes before backend 15-minute expiry');
  await assert.rejects(cache.get('failed',async()=>{throw new Error('HTTP failure');}));
  assert.equal(await cache.get('failed',async()=>'recovered'),'recovered','Signing failure must not poison the cache');
  assert.equal(cache.peek('photo'),'signed-2');
  now+=840000;assert.equal(cache.peek('photo'),undefined,'Off-screen images with expired links must be signed again when needed');
  const gates=[],committed=[];let cycles=0;
  const reload=data.createReloadCoordinator(async({isCurrent})=>{
    const cycle=++cycles;await new Promise(resolve=>gates.push(resolve));
    if(isCurrent())committed.push(cycle);
    return cycle;
  });
  const firstReload=reload.reload();await Promise.resolve();
  assert.equal(reload.reload(),firstReload,'Overlapping ordinary reloads share one request cycle');
  assert.equal(reload.reload({force:true}),firstReload);
  assert.equal(reload.reload({force:true}),firstReload);
  gates[0]();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(cycles,2,'Several writes while a read is active queue one fresh follow-up cycle');
  assert.deepEqual(committed,[],'Pre-mutation read cannot overwrite the visible records');
  gates[1]();assert.equal(await firstReload,2);
  assert.deepEqual(committed,[2],'Every caller waits until the fresh post-mutation snapshot is committed');
  assert.equal(reload.isLoading(),false);
  let recoveryCycles=0,releaseFailure;
  const recovery=data.createReloadCoordinator(async()=>{
    if(++recoveryCycles===1){await new Promise(resolve=>releaseFailure=resolve);throw new Error('Old request failed');}
    return 'fresh';
  });
  const recovering=recovery.reload();await Promise.resolve();recovery.reload({force:true});releaseFailure();
  assert.equal(await recovering,'fresh','A queued forced refresh still completes if the superseded read fails');
  let observerCallback,disconnected=0,observations=0;
  const imageLoads=[];
  const load=image=>{image.dataset.resolving='1';imageLoads.push(image.name);};
  const scheduler=data.createImageScheduler({observerFactory:callback=>{observerCallback=callback;return {observe(){observations++;},unobserve(){},disconnect(){disconnected++;}};},load,isReady:image=>image.cached===true});
  const hidden={name:'below-fold',dataset:{},isConnected:true},visible={name:'visible',dataset:{},isConnected:true},gallery={name:'gallery',dataset:{},isConnected:true},cachedImage={name:'cached',cached:true,dataset:{},isConnected:true};
  scheduler.schedule(hidden);scheduler.schedule(hidden);scheduler.schedule(visible);
  assert.equal(observations,2,'Each unloaded thumbnail is observed once');
  assert.deepEqual(imageLoads,[],'Below-fold catalog thumbnails do not request signed URLs immediately');
  observerCallback([{target:visible,isIntersecting:true}]);
  assert.deepEqual(imageLoads,['visible'],'Visible thumbnails load when they approach the viewport');
  scheduler.schedule(gallery,{immediate:true});scheduler.schedule(cachedImage);
  assert.deepEqual(imageLoads,['visible','gallery','cached'],'Open galleries and already-ready paths are handled immediately');
  scheduler.reset();assert.equal(disconnected,1);assert.equal(hidden.dataset.observed,undefined,'Rerender clears observations for detached or retained nodes');
  const eager=data.createImageScheduler({load});
  eager.schedule({name:'fallback',dataset:{},isConnected:true});assert.equal(imageLoads.at(-1),'fallback','Browsers without IntersectionObserver preserve eager image loading');
  const requests=[];
  const users=await data.loadUserPages(async url=>{
    const query=new URL(url,'https://example.test').searchParams;requests.push(Object.fromEntries(query));
    const page=query.get('pageToken') || 'first';
    if(page==='first')return {users:Array.from({length:500},(_,index)=>({uid:`user-${index}`})),nextPageToken:'second'};
    if(page==='second')return {users:Array.from({length:500},(_,index)=>({uid:`user-${index+500}`})),nextPageToken:'third'};
    return {users:[{uid:'user-1000'}],nextPageToken:null};
  });
  assert.equal(users.length,1001,'All Firebase user pages are available, beyond the previous 500-user window');
  assert.deepEqual(requests,[{limit:'500'},{limit:'500',pageToken:'second'},{limit:'500',pageToken:'third'}],'Opaque continuation tokens are sent back unmodified');
  await assert.rejects(data.loadUserPages(async()=>({users:[{uid:'one'}],nextPageToken:'same'})),/incompleto/,'Repeated pagination token must fail instead of quietly claiming the list is complete');
  let pageAttempts=0;
  await assert.rejects(data.loadUserPages(async()=>{if(pageAttempts++===0)return {users:[{uid:'partial'}],nextPageToken:'next'};throw new Error('Service unavailable');}),/Service unavailable/,'Page failure must reject the load instead of replacing stored users with a partial list');
  const reference=Date.parse('2026-05-01T12:00:00Z');
  assert.deepEqual(data.inviteState({status:'active',expiresAt:'2026-04-30T00:00:00Z'},reference),{label:'Expirado',tone:'orange',pending:false},'Expired active invites do not inflate pending invitations');
  assert.equal(data.inviteState({status:'active',expiresAt:'2026-05-02T00:00:00Z',openedAt:'2026-05-01T10:00:00Z'},reference).label,'Aberto');
  assert.equal(data.inviteState({status:'used',expiresAt:'2026-04-30T00:00:00Z'},reference).label,'Cadastro concluído');
  const report={fromDay:'2026-01-01',toDay:'2026-01-07',totals:{quoteFormSubmits:3,pageViewsHome:11,pageViewsCatalog:7,uniqueVisitors:4,uniqueSessions:5},leads:[
    {leadName:'Cliente A',leadCompany:'Empresa, SA',leadEmail:'a@example.test',itemName:'Palete',page:'/',device:'desktop',leadMessage:'Texto "cotado"'},
    {leadName:'Cliente B',leadCompany:'Empresa B',leadEmail:'b@example.test',itemName:'Palete',page:'/catalogo',device:'mobile'},
    {leadName:'Cliente C',leadEmail:'c@example.test',itemName:'Racks',page:'/catalogo',device:'mobile'}
  ]};
  const csv=data.csvReport(report);
  assert.equal(csv.split('\n').length,4,'CSV includes every loaded lead in the period, independent of the on-screen filter');
  assert.ok(csv.startsWith('"data_hora","nome","empresa","email"'),'Original comma CSV contract retained');
  assert.ok(csv.includes('"Empresa, SA"') && csv.includes('"Texto ""cotado"""'),'Commas and quotes survive the exported contact data');
  assert.ok(csv.includes('Cliente A') && csv.includes('Cliente B') && csv.includes('Cliente C'));
  const grouped=data.reportData(report);assert.equal(grouped.interests[0].count,2);assert.equal(grouped.interests[0].pct,2/3*100);
  const sandbox={console,TextEncoder,TextDecoder,atob:value=>Buffer.from(value,'base64').toString('binary'),btoa:value=>Buffer.from(value,'binary').toString('base64'),Blob,Uint8Array,ArrayBuffer,Date,setTimeout,clearTimeout,navigator:{userAgent:'node-test'},document:{createElement:()=>({style:{},dispatchEvent(){}}),createEvent:()=>({initMouseEvent(){}})}};
  sandbox.window=sandbox;sandbox.self=sandbox;sandbox.globalThis=sandbox;vm.createContext(sandbox);
  for(const vendor of ['jspdf-4.1.0.umd.min.js','jspdf-autotable-5.0.7.min.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../public_html/assets/vendor',vendor),'utf8'),sandbox);
  const document=new sandbox.jspdf.jsPDF({unit:'pt',format:'a4'}),tables=[],autoTable=document.autoTable;
  document.autoTable=function(options){tables.push(options);return autoTable.call(this,options);};
  data.writeReportPDF(document,report,{generatedAt:new Date('2026-01-08T12:00:00Z')});
  assert.equal(tables.length,5,'PDF includes summary, interests, pages, devices and lead contacts');
  assert.deepEqual(tables[0].body.find(row=>row[0]==='Visualizações (Home + Catálogo)'),['Visualizações (Home + Catálogo)','18']);
  assert.deepEqual(tables[0].body.find(row=>row[0]==='Interesses únicos'),['Interesses únicos','2']);
  assert.deepEqual(tables[1].body[0],['Palete','2','66.7%']);
  assert.equal(tables[4].body.length,3,'PDF retains all period contacts');
  const pdf=Buffer.from(document.output('arraybuffer'));assert.ok(pdf.subarray(0,8).toString().startsWith('%PDF-1.3'));assert.ok(pdf.length>10000,'Actual vendor-generated PDF contains the complete report');
  const output=path.resolve(__dirname,'../.runtime/qa');fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'admin-report.pdf'),pdf);
  console.log(JSON.stringify({ok:true,verified:['matrix and branch order permutations','legacy shipment mapping','branch destination labels','no accidental role or status changes','Brazilian and ISO ETA preservation','legacy document paths and filenames','photo selection across chooser actions','legacy occurrence normalization','resolution notes','signed URL expiry and concurrency','coalesced reloads with fresh post-mutation snapshot','lazy thumbnail signing with immediate galleries and eager fallback','full opaque-token user pagination','expiry-aware invitation statuses','period-wide comma CSV and escaping','real five-section PDF generation'],pdfBytes:pdf.length},null,2));
}
run().catch(error=>{console.error(error);process.exitCode=1;});
