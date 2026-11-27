<?php
declare(strict_types=1);
require_once __DIR__.'/native-support.php';

$contentChecks=0;
function content_check(bool $condition,string $message):void { global $contentChecks;$contentChecks++;test_check($condition,$message); }
function content_context(string $method,string $path,array $body=[],array $query=[],?string $role='admin',?ApiContext $previous=null):ApiContext {
    $ctx=test_context($method,$path,$body,$query,$role);
    if($previous){$ctx->db=$previous->db;$ctx->storage=$previous->storage;}
    return $ctx;
}

// Catalog: public reads and search remain public; all writes remain admin-only.
$catalog=content_context('POST','/api/catalog',['name'=>'Palete de Plástico','type'=>'produto','materials'=>'Polietileno, Aço','price'=>'12.50','images'=>['catalog/photo.png']]);
$result=native_test_dispatch($catalog);
content_check($result['status']===201&&!empty($result['data']['id']),'Catalog creation returns an ID.');
$productId=$result['data']['id'];$stored=$catalog->db->get('catalog/'.$productId);
content_check($stored['slug']==='palete-de-plastico'&&$stored['nameLower']==='palete de plástico','Catalog preserves Portuguese normalization.');
content_check($stored['materials']===['Polietileno','Aço']&&abs($stored['price']-12.5)<.001,'Catalog normalizes materials and price.');
$result=native_test_dispatch(content_context('GET','/api/catalog',[],['search'=>'palete','type'=>'produto'],null,$catalog));
content_check($result['status']===200&&count($result['data']['items'])===1&&str_contains($result['data']['items'][0]['imageUrls'][0],'expires=3600'),'Anonymous catalog search returns photos signed for one hour.');
$result=native_test_dispatch(content_context('POST','/api/catalog/search',['filters'=>['category'=>'inexistente']],[],null,$catalog));
content_check($result['status']===200&&$result['data']['items']===[],'Public POST catalog search applies filters.');
$result=native_test_dispatch(content_context('POST','/api/catalog',['name'=>'Proibido','type'=>'produto'],[],'seller',$catalog));
content_check($result['status']===403,'Seller cannot create catalog items.');
$result=native_test_dispatch(content_context('POST','/api/catalog',['name'=>'Proibido','type'=>'produto'],[],null,$catalog));
content_check($result['status']===401,'Anonymous catalog write is denied.');
$result=native_test_dispatch(content_context('PATCH','/api/catalog/'.$productId,['materials'=>[],'images'=>[],'price'=>0,'name'=>'Palete atualizado'],[],'admin',$catalog));
$stored=$catalog->db->get('catalog/'.$productId);
content_check($result['status']===200&&$stored['materials']===[]&&$stored['images']===[]&&$stored['price']==0,'Catalog supports clearing photos/materials and zero price.');
$result=native_test_dispatch(content_context('GET','/api/catalog/'.$productId,[],[],null,$catalog));
content_check($result['status']===200&&$result['data']['name']==='Palete atualizado','Catalog item detail stays public.');
$result=native_test_dispatch(content_context('DELETE','/api/catalog/'.$productId,[],[],'admin',$catalog));
content_check($result['status']===204&&$catalog->db->get('catalog/'.$productId)===null,'Catalog delete removes the record.');

// Storage: the supplied paths and base64 transfer format match existing clients.
$upload=content_context('POST','/api/uploads/direct',['data'=>'data:text/plain;base64,'.base64_encode('Olá'),'filename'=>'teste.txt','path'=>'catalog/teste.txt','contentType'=>'text/plain']);
$result=native_test_dispatch($upload);
content_check($result['status']===200&&$result['data']['path']==='catalog/teste.txt'&&$result['data']['size']===strlen('Olá'),'Direct upload preserves path and byte length.');
content_check($upload->storage->files['catalog/teste.txt']['raw']==='Olá'&&$upload->storage->files['catalog/teste.txt']['contentType']==='text/plain','Storage receives decoded bytes and content type.');
$result=native_test_dispatch(content_context('POST','/api/uploads/direct',['data'=>base64_encode('abc'),'filename'=>'teste.txt'],[],'seller',$upload));
content_check($result['status']===200&&str_starts_with($result['data']['path'],'seller/'),'Default upload path includes role and user.');
$result=native_test_dispatch(content_context('POST','/api/uploads/direct',['data'=>'','filename'=>'teste.txt'],[],'admin',$upload));
content_check($result['status']===400,'Empty upload is rejected.');
$result=native_test_dispatch(content_context('POST','/api/uploads/direct',['data'=>base64_encode('abc'),'filename'=>'teste.txt'],[],null,$upload));
content_check($result['status']===401,'Anonymous upload is rejected.');
$result=native_test_dispatch(content_context('POST','/api/uploads/signed-url',['action'=>'read'],[],'client',$upload));
content_check($result['status']===400,'Signed download requires a path.');
$result=native_test_dispatch(content_context('POST','/api/uploads/signed-url',['action'=>'read','path'=>'client/test-client/teste.txt'],[],'client',$upload));
content_check($result['status']===200&&$result['data']['method']==='GET'&&$result['data']['action']==='read'&&str_contains($result['data']['url'],'expires=900'),'Authenticated download gets a read URL signed for fifteen minutes.');
$result=native_test_dispatch(content_context('POST','/api/uploads/signed-url',['filename'=>'outro.txt','contentType'=>'text/plain'],[],'admin',$upload));
content_check($result['status']===200&&$result['data']['method']==='PUT'&&$result['data']['action']==='write','Signed upload defaults to write.');
$complete=content_context('POST','/api/uploads/complete',['path'=>'client/test-client/teste.txt','size'=>3,'relatedType'=>'shipment-issue','relatedId'=>'test','tags'=>['teste']],[],'client',$upload);
$result=native_test_dispatch($complete);$metadata=$complete->db->get('uploads/'.$result['data']['id']);
content_check($result['status']===201&&$metadata['ownerRole']==='client'&&$metadata['ownerId']===$complete->user['uid']&&$metadata['tags']===['teste'],'Completion records owner and metadata.');

// The old upload endpoint trusted arbitrary paths. Native mode now enforces
// ownership while retaining the exact issue paths sent by the published client.
$security=content_context('POST','/api/uploads/direct',[],[],'client');
$security->db->set('clients/owned-branch',['accountId'=>'test-client','sellerId'=>'test-seller','isMainBranch'=>true],false);
$security->db->set('clients/foreign-branch',['accountId'=>'other-client','sellerId'=>'other-seller'],false);
$security->db->set('shipments/owned-shipment',['clientId'=>'owned-branch','clientBranchId'=>'owned-branch','clientAccountId'=>'test-client','sellerId'=>'test-seller','photos'=>['legacy/import/photo.jpg'],'documents'=>[['path'=>'shipments/owned-branch/docs/doc.pdf']],'issueReports'=>[['photos'=>['private/admin.pdf']]]],false);
$security->db->set('shipments/foreign-shipment',['clientId'=>'foreign-branch','clientBranchId'=>'foreign-branch','clientAccountId'=>'other-client','sellerId'=>'other-seller','photos'=>['private/foreign-photo.jpg'],'documents'=>[['path'=>'private/foreign-document.pdf']]],false);
$security->db->set('shipments/legacy-shipment',['clientId'=>'test-client'],false);
$security->db->set('documents/own-document',['clientId'=>'test-client','storagePath'=>'private/account-document.pdf'],false);
$security->db->set('documents/foreign-document',['clientId'=>'other-client','storagePath'=>'private/foreign-document.pdf'],false);
$security->db->set('uploads/staff-legacy',['path'=>'legacy/uploads/old.pdf','ownerRole'=>'admin','ownerId'=>'test-admin','relatedId'=>'owned-shipment'],false);
$security->db->set('uploads/forged-legacy',['path'=>'private/admin.pdf','ownerRole'=>'client','ownerId'=>'test-client','relatedId'=>'owned-shipment'],false);
foreach(['catalog/overwrite.png','admin/test-admin/overwrite.png','client/test-client-other/file.png','shipments/foreign-shipment/issues/file.png'] as $path){
 $result=native_test_dispatch(content_context('POST','/api/uploads/direct',['data'=>base64_encode('bad'),'filename'=>'file.png','path'=>$path],[],'client',$security));
 content_check($result['status']===403&&!isset($security->storage->files[$path]),'Client write is denied without a storage mutation: '.$path);
}
$result=native_test_dispatch(content_context('POST','/api/uploads/signed-url',['action'=>'write','path'=>'catalog/overwrite.png'],[],'client',$security));
content_check($result['status']===403,'Client cannot bypass path ownership using a signed write URL.');
$result=native_test_dispatch(content_context('POST','/api/uploads/complete',['path'=>'catalog/overwrite.png','relatedId'=>'owned-shipment'],[],'client',$security));
content_check($result['status']===403,'Client cannot forge completion metadata for an unauthorized path.');
$issuePath='shipments/owned-shipment/issues/1700000000000-photo.png';
$result=native_test_dispatch(content_context('POST','/api/uploads/direct',['data'=>base64_encode('abc'),'filename'=>'photo.png','path'=>$issuePath,'contentType'=>'image/png'],[],'client',$security));
content_check($result['status']===200&&$result['data']['path']===$issuePath&&$security->storage->files[$issuePath]['raw']==='abc','Published client issue upload format remains authorized for its shipment.');
$result=native_test_dispatch(content_context('POST','/api/uploads/complete',['path'=>$issuePath,'relatedType'=>'shipment-issue-photo','relatedId'=>'owned-shipment'],[],'client',$security));
content_check($result['status']===201,'An authorized issue upload can record completion metadata.');
$result=native_test_dispatch(content_context('POST','/api/uploads/signed-url',['action'=>'read','path'=>$issuePath],[],'client',$security));
content_check($result['status']===200,'Client can preview an issue photo before storing its reference.');
$result=native_test_dispatch(content_context('POST','/api/uploads/direct',['data'=>base64_encode('abc'),'filename'=>'file.txt','path'=>'shipments/legacy-shipment/issues/file.txt'],[],'client',$security));
content_check($result['status']===200,'Legacy shipment ownership falls back to clientId equal to the user.');
foreach(['shipments/owned-branch/docs/doc.pdf','legacy/import/photo.jpg','private/account-document.pdf','legacy/uploads/old.pdf'] as $path){
 $result=native_test_dispatch(content_context('POST','/api/uploads/signed-url',['action'=>'read','path'=>$path],[],'client',$security));
 content_check($result['status']===200,'Owned staff-provided documents/photos remain readable: '.$path);
}
foreach(['private/foreign-document.pdf','private/foreign-photo.jpg','private/admin.pdf','shipments/foreign-shipment/issues/file.png'] as $path){
 $result=native_test_dispatch(content_context('POST','/api/uploads/signed-url',['action'=>'read','path'=>$path],[],'client',$security));
 content_check($result['status']===403,'Foreign paths and forged issue/metadata references do not authorize reads: '.$path);
}
$result=native_test_dispatch(content_context('POST','/api/uploads/direct',['data'=>base64_encode('abc'),'filename'=>'seller.pdf','path'=>'shipments/owned-branch/docs/seller.pdf'],[],'seller',$security));
content_check($result['status']===200,'Seller can upload to an assigned client branch namespace.');
$result=native_test_dispatch(content_context('POST','/api/uploads/direct',['data'=>base64_encode('abc'),'filename'=>'seller.pdf','path'=>'shipments/foreign-branch/docs/seller.pdf'],[],'seller',$security));
content_check($result['status']===403,'Seller cannot write into another seller branch namespace.');
foreach(['client/test-client/../catalog/file.png','client/test-client/./file.png',"client/test-client/file\0.png",'client/test-client//file.png'] as $path){
 $result=native_test_dispatch(content_context('POST','/api/uploads/direct',['data'=>base64_encode('abc'),'filename'=>'file.png','path'=>$path],[],'admin',$security));
 content_check($result['status']===400,'Invalid storage paths are rejected even for administrators.');
}
$result=native_test_dispatch(content_context('POST','/api/uploads/direct',['data'=>base64_encode('abc'),'filename'=>'file.png','path'=>'catalog/header.png','contentType'=>"image/png\r\nX-Injected: bad"],[],'admin',$security));
content_check($result['status']===400&&!isset($security->storage->files['catalog/header.png']),'Content type header injection is rejected before transfer.');

// Documents: seller ownership is enforced, including legacy records without sellerId.
$documents=content_context('GET','/api/documents',[],[],'seller');$documents->requireAuth();$sellerId=$documents->user['uid'];
$documents->db->set('clients/owned',['sellerId'=>$sellerId],false);
$documents->db->set('clients/foreign',['sellerId'=>'other-seller'],false);
$documents->db->set('documents/owned',['clientId'=>'owned','sellerId'=>$sellerId,'name'=>'Meu documento','createdAt'=>'2026-01-02T00:00:00Z'],false);
$documents->db->set('documents/foreign',['clientId'=>'foreign','sellerId'=>'other-seller','name'=>'Outro documento','createdAt'=>'2026-01-03T00:00:00Z'],false);
$documents->db->set('documents/legacy',['clientId'=>'owned','name'=>'Documento legado','createdAt'=>'2026-01-01T00:00:00Z'],false);
$result=native_test_dispatch($documents);
content_check($result['status']===200&&count($result['data']['items'])===2&&in_array('owned',array_column($result['data']['items'],'id'),true)&&in_array('legacy',array_column($result['data']['items'],'id'),true),'Seller list includes owned legacy documents and excludes foreign records.');
$result=native_test_dispatch(content_context('GET','/api/documents',[],['clientId'=>'foreign'],'seller',$documents));
content_check($result['status']===404,'Seller cannot enumerate foreign client documents.');
$result=native_test_dispatch(content_context('PATCH','/api/documents/foreign',['name'=>'Tentativa'],[],'seller',$documents));
content_check($result['status']===404,'Seller cannot edit foreign documents.');
$result=native_test_dispatch(content_context('PATCH','/api/documents/legacy',['description'=>'Atualizado'],[],'seller',$documents));
content_check($result['status']===200&&$documents->db->get('documents/legacy')['sellerId']===$sellerId,'Legacy document resolves ownership through its client.');
$result=native_test_dispatch(content_context('PATCH','/api/documents/owned',['clientId'=>'foreign'],[],'seller',$documents));
content_check($result['status']===404,'Seller cannot move documents to a foreign client.');
$result=native_test_dispatch(content_context('POST','/api/documents',['clientId'=>'owned','name'=>'Anexo','storagePath'=>'documents/file.pdf','sellerId'=>'spoofed'],[],'admin',$documents));
$documentId=$result['data']['id'];
content_check($result['status']===201&&$documents->db->get('documents/'.$documentId)['sellerId']===$sellerId,'Document creation uses the client owner rather than a spoofed seller.');
$client=content_context('GET','/api/documents',[],['clientId'=>'foreign'],'client',$documents);$client->requireAuth();
$client->db->set('documents/client-own',['clientId'=>$client->user['uid'],'name'=>'Documento do cliente','createdAt'=>'2026-01-04T00:00:00Z'],false);
$result=native_test_dispatch($client);
content_check($result['status']===200&&count($result['data']['items'])===1&&$result['data']['items'][0]['id']==='client-own','Client document scope ignores requested clientId.');
$result=native_test_dispatch(content_context('DELETE','/api/documents/'.$documentId,[],[],'seller',$documents));
content_check($result['status']===204&&$documents->db->get('documents/'.$documentId)===null,'Owner seller can delete a document.');

// Legacy published data may use uid instead of accountId and partners instead
// of clients. Reads must preserve that ownership without rewriting records.
$legacy=content_context('GET','/api/documents',[],[],'client');
$legacy->db->set('partners/legacy-unit',['uid'=>'test-client','sellerId'=>'test-seller','company'=>'Empresa legada','customField'=>'preservado'],false);
$legacy->db->set('clients/legacy-unit',['accountId'=>'','uid'=>'test-client','status'=>'Ativo'],false);
$legacy->db->set('partners/foreign-unit',['uid'=>'other-client','sellerId'=>'other-seller'],false);
$legacy->db->set('documents/legacy-unit-doc',['clientId'=>'legacy-unit','storagePath'=>'legacy/partner-document.pdf','name'=>'Documento legado','createdAt'=>new DateTimeImmutable('2026-01-02T00:00:00Z')],false);
$legacy->db->set('documents/foreign-unit-doc',['clientId'=>'foreign-unit','storagePath'=>'legacy/foreign-document.pdf','createdAt'=>'2026-01-03T00:00:00Z'],false);
$legacy->db->set('shipments/legacy-unit-shipment',['clientId'=>'legacy-unit','photos'=>['legacy/partner-photo.jpg'],'documents'=>[['path'=>'legacy/partner-file.pdf']]],false);
$legacy->db->set('shipments/foreign-unit-shipment',['clientId'=>'foreign-unit'],false);
$beforeLegacy=$legacy->db->records;
$result=native_test_dispatch($legacy);
content_check($result['status']===200&&array_column($result['data']['items'],'id')===['legacy-unit-doc'],'Client sees documents attached to a uid-based legacy partner branch.');
content_check($legacy->db->records===$beforeLegacy,'Legacy ownership reads do not rewrite database records.');
$result=native_test_dispatch(content_context('GET','/api/documents',[],['clientId'=>'legacy-unit'],'seller',$legacy));
content_check($result['status']===200&&array_column($result['data']['items'],'id')===['legacy-unit-doc'],'Seller sees legacy partner documents without document sellerId.');
$result=native_test_dispatch(content_context('GET','/api/documents',[],['clientId'=>'foreign-unit'],'seller',$legacy));
content_check($result['status']===404,'Legacy partner fallback does not bypass seller ownership.');
foreach(['legacy/partner-document.pdf','legacy/partner-photo.jpg','legacy/partner-file.pdf'] as $path){
 $result=native_test_dispatch(content_context('POST','/api/uploads/signed-url',['action'=>'read','path'=>$path],[],'client',$legacy));
 content_check($result['status']===200,'Client can read an existing uid/partner-backed attachment: '.$path);
}
$result=native_test_dispatch(content_context('POST','/api/uploads/direct',['data'=>base64_encode('abc'),'filename'=>'current.png','path'=>'shipments/legacy-unit-shipment/issues/current.png'],[],'client',$legacy));
content_check($result['status']===200,'Client can report an issue on a uid-based legacy partner shipment.');
$result=native_test_dispatch(content_context('POST','/api/uploads/signed-url',['action'=>'read','path'=>'legacy/foreign-document.pdf'],[],'client',$legacy));
content_check($result['status']===403,'Legacy uid fallback does not expose another account attachment.');
$result=native_test_dispatch(content_context('POST','/api/documents',['clientId'=>'legacy-unit','name'=>'Anexo de vendedor','storagePath'=>'documents/legacy-unit/seller.pdf'],[],'seller',$legacy));
content_check($result['status']===201&&$legacy->db->get('documents/'.$result['data']['id'])['sellerId']==='test-seller','Seller can create documents for an assigned legacy partner.');

// Some old rows reference the logical Firebase UID although the unique main
// branch has a different document ID. Resolve that exact alias, never guess.
$logical=content_context('GET','/api/documents',[],[],'seller');
$logical->db->set('clients/main-arbitrary-id',['accountId'=>'test-client','isMainBranch'=>true,'sellerId'=>'test-seller'],false);
$logical->db->set('clients/secondary-arbitrary-id',['accountId'=>'test-client','isMainBranch'=>false,'sellerId'=>'test-seller'],false);
$logical->db->set('clients/foreign-main-id',['accountId'=>'foreign-account','isMainBranch'=>true,'sellerId'=>'other-seller'],false);
$logical->db->set('documents/logical-document',['clientId'=>'test-client','storagePath'=>'legacy/logical-main.pdf','createdAt'=>'2026-01-01T00:00:00Z'],false);
$logical->db->set('documents/foreign-logical-document',['clientId'=>'foreign-account','storagePath'=>'legacy/foreign-main.pdf','createdAt'=>'2026-01-01T00:00:00Z'],false);
$logical->db->set('shipments/logical-shipment',['clientId'=>'test-client','photos'=>['legacy/logical-photo.jpg']],false);
$result=native_test_dispatch($logical);
content_check($result['status']===200&&array_column($result['data']['items'],'id')===['logical-document'],'Seller document listing resolves a logical UID to its unique main branch.');
$result=native_test_dispatch(content_context('GET','/api/documents',[],['clientId'=>'test-client'],'seller',$logical));
content_check($result['status']===200&&array_column($result['data']['items'],'id')===['logical-document'],'Seller document filter accepts the same unique logical UID alias.');
$result=native_test_dispatch(content_context('POST','/api/uploads/signed-url',['action'=>'read','path'=>'legacy/logical-main.pdf'],[],'seller',$logical));
content_check($result['status']===200,'Seller can download a document linked by logical account UID.');
$result=native_test_dispatch(content_context('POST','/api/uploads/signed-url',['action'=>'read','path'=>'legacy/logical-photo.jpg'],[],'seller',$logical));
content_check($result['status']===200,'Seller finds legacy shipment attachments through a unique main branch alias.');
$result=native_test_dispatch(content_context('POST','/api/uploads/direct',['data'=>base64_encode('abc'),'filename'=>'file.pdf','path'=>'shipments/test-client/docs/file.pdf'],[],'seller',$logical));
content_check($result['status']===200,'Seller upload namespace can resolve an assigned logical account UID.');
$result=native_test_dispatch(content_context('POST','/api/uploads/direct',['data'=>base64_encode('abc'),'filename'=>'issue.png','path'=>'shipments/logical-shipment/issues/issue.png'],[],'client',$logical));
content_check($result['status']===200,'Client issue upload resolves its logical UID shipment to the unique main branch.');
$result=native_test_dispatch(content_context('POST','/api/uploads/signed-url',['action'=>'read','path'=>'legacy/foreign-main.pdf'],[],'seller',$logical));
content_check($result['status']===403,'Logical UID fallback never grants another seller account.');
$logical->db->set('clients/secondary-arbitrary-id',['isMainBranch'=>true],true);
$result=native_test_dispatch(content_context('GET','/api/documents',[],['clientId'=>'test-client'],'seller',$logical));
content_check($result['status']===404,'Ambiguous logical account with two main branches is not guessed for document ownership.');
$result=native_test_dispatch(content_context('POST','/api/uploads/direct',['data'=>base64_encode('abc'),'filename'=>'file.pdf','path'=>'shipments/test-client/docs/ambiguous.pdf'],[],'seller',$logical));
content_check($result['status']===403,'Ambiguous logical account does not authorize a seller upload namespace.');
$result=native_test_dispatch(content_context('POST','/api/uploads/signed-url',['action'=>'read','path'=>'legacy/logical-main.pdf'],[],'client',$logical));
content_check($result['status']===403,'Ambiguous logical account does not authorize a client attachment read.');

// Analytics: public events, bounded strings and atomic 60x40 heatmap bins.
$analytics=content_context('POST','/api/analytics/events',['type'=>'page_view','page'=>'/','anonId'=>'visitor-a','sessionId'=>'session-a'],[],null);
$result=native_test_dispatch($analytics);
content_check($result['status']===202,'Anonymous analytics event is accepted.');
foreach([
 ['type'=>'page_view','page'=>'/catalogo','anonId'=>'visitor-a','sessionId'=>'session-b'],
 ['type'=>'catalog_details_open','page'=>'/catalogo','itemId'=>'item-a','itemType'=>'produto','itemName'=>'Item A'],
 ['type'=>'catalog_details_close','page'=>'/catalogo','itemId'=>'item-a','durationMs'=>1200],
 ['type'=>'catalog_details_close','page'=>'/catalogo','itemId'=>'item-a','durationMs'=>2400],
 ['type'=>'catalog_photo_view','page'=>'/catalogo','itemId'=>'item-a','photoIndex'=>2],
 ['type'=>'catalog_whatsapp_click','page'=>'/catalogo','itemId'=>'item-a'],
 ['type'=>'quote_form_submit','page'=>'/','lead'=>['name'=>str_repeat('N',130),'email'=>'teste@example.test','attachmentsCount'=>99,'company'=>['bad']]],
 ['type'=>'heat_click','page'=>'/','device'=>'desktop','clientX'=>1000,'clientY'=>1000,'viewportW'=>100,'viewportH'=>100,'scrollY'=>0,'docH'=>100],
 ['type'=>'heat_click','page'=>'/','device'=>'desktop','clientX'=>1000,'clientY'=>1000,'viewportW'=>100,'viewportH'=>100,'scrollY'=>0,'docH'=>100],
] as $event){$result=native_test_dispatch(content_context('POST','/api/analytics/events',$event,[],null,$analytics));content_check($result['status']===202,'Analytics fixture event is accepted: '.$event['type']);}
$bins=$analytics->db->get('analytics_heatmap_bins/home_desktop_'.gmdate('Y-m-d'));
content_check($bins['gridW']===60&&$bins['gridH']===40&&$bins['hits']===2&&$bins['counts']['59_39']===2,'Heatmap clamps edge coordinates and increments the same bin atomically.');
$totals=$analytics->db->get('analytics_item_totals/item-a');
content_check($totals['detailsOpens']===1&&$totals['photoViews']===1&&$totals['whatsappClicks']===1,'Catalog events increment item totals.');
$leads=$analytics->db->list('analytics_leads',[],null,'ASCENDING',0);
content_check(count($leads)===1&&strlen($leads[0]['leadName'])===120&&$leads[0]['leadAttachmentsCount']===20&&!isset($leads[0]['leadCompany']),'Only deliberate quotes create leads and lead values are sanitized.');
$events=$analytics->db->list('analytics_events',[],null,'ASCENDING',0);
content_check(count($events)===8,'Aggregated heat clicks do not create one event document per click.');
$result=native_test_dispatch(content_context('GET','/api/analytics/report',[],['days'=>7],'admin',$analytics));
$report=$result['data'];
content_check($result['status']===200&&$report['totals']['pageViewsHome']==1&&$report['totals']['pageViewsCatalog']==1&&$report['totals']['uniqueVisitors']===1&&$report['totals']['uniqueSessions']===2,'Report counts pages and unique visitors/sessions.');
content_check($report['totals']['avgDetailsDurationMs']===1800&&$report['totals']['quoteFormSubmits']===1&&$report['totals']['heatClicksHome']==2&&count($report['leads'])===1,'Report combines durations, submissions, heat bins and leads.');
$result=native_test_dispatch(content_context('GET','/api/analytics/heatmap',[],['page'=>'/','device'=>'desktop','days'=>7],'admin',$analytics));
content_check($result['status']===200&&$result['data']['hits']===2&&$result['data']['max']==2&&$result['data']['counts']['59_39']==2,'Heatmap sums requested page and device bins.');
$result=native_test_dispatch(content_context('GET','/api/analytics/report',[],[],'seller',$analytics));
content_check($result['status']===403,'Analytics reports preserve administrator-only access.');
$result=native_test_dispatch(content_context('GET','/api/analytics/heatmap',[],[],null,$analytics));
content_check($result['status']===401,'Anonymous analytics reporting is denied.');
$result=native_test_dispatch(content_context('GET','/api/analytics/report',[],['fromDay'=>'2026-01-03','toDay'=>'2026-01-01','leadLimit'=>0],'admin',$analytics));
content_check($result['status']===200&&$result['data']['fromDay']==='2026-01-01'&&$result['data']['toDay']==='2026-01-03'&&$result['data']['days']===3&&$result['data']['leads']===[],'Report sorts reversed date bounds and supports zero lead limit.');
$result=native_test_dispatch(content_context('GET','/api/analytics/report',[],['fromDay'=>'2026-01-01','toDay'=>'2026-05-01'],'admin',$analytics));
content_check($result['status']===400&&$result['data']['error']==='range_too_long','Report rejects ranges beyond 90 days.');
$result=native_test_dispatch(content_context('GET','/api/analytics/heatmap',[],['fromDay'=>'invalid','toDay'=>'2026-01-01'],'admin',$analytics));
content_check($result['status']===400&&$result['data']['error']==='invalid_day_range','Heatmap rejects malformed date bounds.');
$result=native_test_dispatch(content_context('POST','/api/analytics/events',['type'=>['bad'],'page'=>'/'],[],null,$analytics));
content_check($result['status']===400,'Non-string event type is rejected.');

echo json_encode(['ok'=>true,'checks'=>$contentChecks,'verified'=>['catalog permissions and CRUD','document ownership and legacy records','base64 uploads and metadata','upload/read scope and published client issue paths','event sanitization','atomic heatmap bins','analytics report metrics and ranges']],JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE).PHP_EOL;
