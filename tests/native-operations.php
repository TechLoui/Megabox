<?php
declare(strict_types=1);
require_once __DIR__.'/native-support.php';

$operationChecks = 0;
function ops_check(bool $condition, string $message): void {
    global $operationChecks;
    test_check($condition, $message);
    $operationChecks++;
}
function ops_context(FakeContext $state, string $method, string $path, array $body=[], array $query=[], string $role='admin', ?string $uid=null): FakeContext {
    $ctx = test_context($method, $path, $body, $query, $role);
    $ctx->db = $state->db;
    $ctx->auth = $state->auth;
    $ctx->storage = $state->storage;
    if ($uid !== null) $ctx->user['uid'] = $uid;
    return $ctx;
}
function ops_call(FakeContext $state, string $method, string $path, array $body=[], array $query=[], string $role='admin', ?string $uid=null): array {
    return native_test_dispatch(ops_context($state, $method, $path, $body, $query, $role, $uid));
}
function ops_seed_client(FakeContext $state, string $id, string $account, string $seller='test-seller', string $cnpj='11111111000111'): void {
    $state->db->set('clients/'.$id, ['accountId'=>$account,'isMainBranch'=>$id===$account,'branchName'=>$id===$account?'Matriz':$id,
        'sellerId'=>$seller,'responsavel'=>'Responsável','razaoSocial'=>'Empresa','cnpj'=>$cnpj,'endereco'=>'Goiânia','telefone'=>'62999999999',
        'email'=>'client@example.test','city'=>'Goiânia','state'=>'GO','status'=>'Ativo','createdAt'=>'2026-01-01T10:00:00.000Z'], false);
}

// Staff ownership cannot be supplied by an untrusted request body.
$state = test_context('GET', '/');
$clientPayload = ['uid'=>'owned-account','name'=>'Maria','company'=>'Empresa A','cnpj'=>'11111111000111','city'=>'Goiânia','phone'=>'62999999999','email'=>'maria@example.test','sellerId'=>'another-seller'];
$result = ops_call($state, 'POST', '/api/clients', $clientPayload, [], 'seller');
ops_check($result['status']===201 && $state->db->get('clients/owned-account')['sellerId']==='test-seller', 'Seller ownership must come from authenticated identity.');
ops_check($state->db->get('clients/owned-account')['responsavel']==='Maria' && $state->db->get('clients/owned-account')['accountId']==='owned-account', 'Legacy aliases and account fields must survive client creation.');
ops_check(ops_call($state,'GET','/api/clients/owned-account',[],[],'seller','foreign-seller')['status']===404, 'Foreign seller cannot read another seller client.');
ops_check(ops_call($state,'PATCH','/api/clients/owned-account',['name'=>'Intruso'],[],'seller','foreign-seller')['status']===404, 'Foreign seller cannot update another seller client.');
ops_check(ops_call($state,'GET','/api/clients/owned-account',[],[],'client')['status']===403, 'Client cannot read a foreign account.');
ops_check(ops_call($state,'GET','/api/clients',[],[],'client')['status']===403, 'Client cannot enumerate staff client list.');

// Branch creation, inheritance and CNPJ ownership remain scoped to one account.
ops_seed_client($state, 'test-client', 'test-client');
$branchBody = ['branchName'=>'Filial São Paulo','cnpj'=>'22.222.222/0001-22','city'=>'São Paulo','state'=>'SP'];
$createdBranch = ops_call($state, 'POST', '/api/clients/me/branches', $branchBody, [], 'client');
ops_check($createdBranch['status']===201, 'Client must be able to create its branch.');
$branchId = $createdBranch['data']['id'];
ops_check($createdBranch['data']['accountId']==='test-client' && $createdBranch['data']['sellerId']==='test-seller' && $createdBranch['data']['isMainBranch']===false, 'New branch inherits account and seller without becoming the main branch.');
ops_check($state->db->get('client_branch_cnpj_index/test-client__22222222000122')['branchId']===$branchId, 'Branch CNPJ must have an ownership index.');
ops_check(ops_call($state,'POST','/api/clients/me/branches',$branchBody,[],'client')['status']===409, 'Formatted duplicate CNPJ must be rejected.');
ops_check(ops_call($state,'PATCH','/api/clients/me/branches/'.$branchId,['branchName'=>'Outra'],[],'client','foreign-client')['status']===404, 'A client cannot edit another account branch.');
$updated = ops_call($state,'PATCH','/api/clients/me/branches/'.$branchId,['cnpj'=>'33333333000133','notes'=>''],[],'client');
ops_check($updated['status']===200 && $state->db->get('client_branch_cnpj_index/test-client__22222222000122')===null && $state->db->get('client_branch_cnpj_index/test-client__33333333000133')['branchId']===$branchId, 'Changing CNPJ must move its index and remove the stale one.');
ops_check(ops_call($state,'PATCH','/api/clients/me/branches/'.$branchId,['cnpj'=>'11111111000111'],[],'client')['status']===409, 'Branch cannot take the main branch CNPJ.');
ops_check(ops_call($state,'GET','/api/clients/me',[],['branchId'=>$branchId],'client')['data']['id']===$branchId, 'Client branch selector must load the requested owned branch.');
ops_check(ops_call($state,'GET','/api/clients/me',[],['branchId'=>'owned-account'],'client')['status']===404, 'Client branch selector must reject another account branch.');

class OpsRaceDb extends MemoryDb {
    public bool $racePending = false;
    public function transaction(callable $callback): mixed {
        if ($this->racePending) {
            $this->racePending = false;
            $this->set('clients/racing-branch', ['accountId'=>'test-client','cnpj'=>'44444444000144'], false);
            $this->set('client_branch_cnpj_index/test-client__44444444000144', ['accountId'=>'test-client','branchId'=>'racing-branch','cnpjDigits'=>'44444444000144'], false);
        }
        return parent::transaction($callback);
    }
}
$race = test_context('GET','/');
$race->db = new OpsRaceDb();
ops_seed_client($race, 'test-client', 'test-client');
$race->db->racePending = true;
$raced = ops_call($race,'POST','/api/clients/me/branches',['branchName'=>'Concorrente','cnpj'=>'44444444000144','city'=>'Rio','state'=>'RJ'],[],'client');
ops_check($raced['status']===409 && count($race->db->list('clients',[['accountId','==','test-client']],null,'ASCENDING',0))===2, 'Transactional CNPJ check must prevent a competing branch created after the initial listing.');

// Manual client creation returns a password definition link, never an invite token.
$manual = ['responsavel'=>'João','razaoSocial'=>'Cliente novo','cnpj'=>'55555555000155','endereco'=>'Brasília','telefone'=>'61999999999','email'=>'new-client@example.test'];
$manualResult = ops_call($state,'POST','/api/clients/manual',$manual,[],'seller');
ops_check($manualResult['status']===201 && str_starts_with($manualResult['data']['passwordLink'] ?? '', 'https://'), 'Manual client creation must return passwordLink.');
$manualId = $manualResult['data']['id'];
ops_check($state->auth->getUser($manualId)['customClaims']['role']==='client' && $state->db->get('clients/'.$manualId)['sellerId']==='test-seller', 'New manual client gets client role and authenticated seller.');
$internalAttempt = ops_call($state,'POST','/api/clients/manual',array_replace($manual,['email'=>'admin@example.test']),[],'seller');
ops_check($internalAttempt['status']===409 && $state->auth->getUser('test-admin')['customClaims']['role']==='admin' && $state->db->get('clients/test-admin')===null, 'Manual client creation must not expose internal account reset links or demote internal users.');

// Status flags have one initial and one final entry and preserve Portuguese names.
$initial1 = ops_call($state,'POST','/api/shipment-statuses',['name'=>'Em Trânsito','isInitial'=>true,'color'=>'#730790']);
$initial2 = ops_call($state,'POST','/api/shipment-statuses',['name'=>'Preparação','isInitial'=>true]);
ops_check($initial1['data']['id']==='em-transito' && $initial2['data']['id']==='preparacao', 'Status slugs must normalize Portuguese accents.');
ops_check($state->db->get('shipment_statuses/em-transito')['isInitial']===false && $state->db->get('shipment_statuses/preparacao')['isInitial']===true, 'Selecting an initial status must clear the previous initial flag.');
$final = ops_call($state,'POST','/api/shipment-statuses',['name'=>'Entregue','isFinal'=>true]);
$newFinal = ops_call($state,'PATCH','/api/shipment-statuses/preparacao',['name'=>'Preparação','isFinal'=>true]);
ops_check($newFinal['status']===200 && $state->db->get('shipment_statuses/entregue')['isFinal']===false, 'Selecting a final status must clear the previous final flag.');
ops_check(ops_call($state,'GET','/api/shipment-statuses',[],[],'client')['status']===200, 'Clients must be able to load available statuses.');
ops_check(ops_call($state,'POST','/api/shipment-statuses',['name'=>'   '])['status']===400, 'Blank status name must be rejected.');

// Shipments are assigned to the selected branch and its actual owning seller.
$shipmentBody = ['clientId'=>'test-client','clientBranchId'=>$branchId,'code'=>'ENV-001','eta'=>'2026-12-10','status'=>'Em trânsito','description'=>'Entrega de paletes','photos'=>['photo-path']];
$shipmentResult = ops_call($state,'POST','/api/shipments',$shipmentBody,[],'seller');
ops_check($shipmentResult['status']===201, 'Seller can create shipment for an owned branch.');
$shipmentId = $shipmentResult['data']['id'];
$shipment = $state->db->get('shipments/'.$shipmentId);
ops_check($shipment['clientId']===$branchId && $shipment['clientBranchId']===$branchId && $shipment['clientAccountId']==='test-client' && $shipment['sellerId']==='test-seller', 'Shipment must retain branch, account and seller ownership fields.');
ops_check(ops_call($state,'POST','/api/shipments',array_replace($shipmentBody,['clientId'=>'wrong-account']),[],'seller')['status']===400, 'Account id must match the chosen branch.');
ops_check(ops_call($state,'POST','/api/shipments',$shipmentBody,[],'seller','foreign-seller')['status']===404, 'A seller cannot ship another seller branch.');
ops_check(ops_call($state,'GET','/api/shipments',[],[],'client')['status']===400, 'Client shipment listing requires an explicit branch.');
$state->db->set('shipments/legacy-owned', ['clientId'=>$branchId,'code'=>'LEGACY','eta'=>'2026-12-01','createdAt'=>new DateTimeImmutable('2026-01-02T12:30:00Z'),'issueDescription'=>'Embalagem danificada','issuePhotos'=>['legacy-photo']], false);
$state->db->set('shipments/foreign-shipment', ['clientId'=>'owned-account','clientBranchId'=>'owned-account','clientAccountId'=>'owned-account','sellerId'=>'foreign-seller','createdAt'=>'2026-01-01T00:00:00.000Z'], false);
$clientList = ops_call($state,'GET','/api/shipments',[],['branchId'=>$branchId],'client');
$clientItems = array_column($clientList['data']['items'],'id');
ops_check($clientList['status']===200 && in_array('legacy-owned',$clientItems,true) && in_array($shipmentId,$clientItems,true) && !in_array('foreign-shipment',$clientItems,true), 'Client listing includes old clientId-only records while excluding foreign branches.');
$legacyShipment = array_values(array_filter($clientList['data']['items'],static fn(array $item):bool=>$item['id']==='legacy-owned'))[0];
ops_check($legacyShipment['createdAt']==='2026-01-02T12:30:00.000Z' && $legacyShipment['issueReports'][0]['id']==='legacy-issue' && $legacyShipment['issueUnresolvedCount']===1, 'Timestamp fields and legacy issue records must be normalized for the current UI.');
$confirmation = ops_call($state,'PATCH','/api/shipments/'.$shipmentId,['status'=>'Entregue','confirmedAt'=>'2026-11-26T14:00:00.000Z','code'=>'UNAUTHORIZED','photos'=>['unauthorized']],['branchId'=>$branchId],'client');
$confirmed = $state->db->get('shipments/'.$shipmentId);
ops_check($confirmation['status']===200 && $confirmed['status']==='Entregue' && $confirmed['confirmedAt']==='2026-11-26T14:00:00.000Z' && $confirmed['code']==='ENV-001' && $confirmed['photos']===['photo-path'], 'Client confirmation can change delivery fields without changing staff fields.');
ops_check(ops_call($state,'PATCH','/api/shipments/foreign-shipment',['status'=>'Entregue'],['branchId'=>$branchId],'client')['status']===403, 'Client confirmation cannot cross the selected branch.');
$documents = [['name'=>'Nota.pdf','path'=>'clients/test-client/nota.pdf','contentType'=>'application/pdf','size'=>123,'uploadedAt'=>'2026-11-26T14:01:00.000Z']];
ops_check(ops_call($state,'PATCH','/api/shipments/'.$shipmentId,['documents'=>$documents],[],'seller')['status']===200 && $state->db->get('shipments/'.$shipmentId)['documents']===$documents, 'Shipment documents must preserve all current attachment fields.');

// Current issue lifecycle: report, edit, resolve, reopen, delete.
ops_check(ops_call($state,'POST','/api/shipments/'.$shipmentId.'/issues',[],['branchId'=>$branchId],'client')['status']===400, 'An empty issue report is invalid.');
foreach (['catalog/private-photo.png','admin/test-admin/private-photo.png'] as $forgedPhoto) {
    $forged = ops_call($state,'POST','/api/shipments/'.$shipmentId.'/issues',['description'=>'Referência forjada','photos'=>[$forgedPhoto]],['branchId'=>$branchId],'client');
    ops_check($forged['status']===403 && $state->db->get('shipments/'.$shipmentId)['issueReports']===[], 'Issue creation must reject forged internal storage references without writing them.');
}
$ownedIssuePhoto = 'shipments/'.$shipmentId.'/issues/1764165600000-photo.png';
$issueResult = ops_call($state,'POST','/api/shipments/'.$shipmentId.'/issues',['description'=>'  Palete avariado  ','photos'=>[' '.$ownedIssuePhoto.' ','',17]],['branchId'=>$branchId],'client');
ops_check($issueResult['status']===201 && $issueResult['data']['item']['description']==='Palete avariado' && $issueResult['data']['item']['photos']===[$ownedIssuePhoto], 'Issue report must retain current compiled upload paths, trim descriptions and filter invalid photos.');
$issueId = $issueResult['data']['item']['id'];
ops_check($state->db->get('shipments/'.$shipmentId)['status']==='Problema reportado', 'Reporting an issue updates shipment operational status.');
foreach (['catalog/private-photo.png','admin/test-admin/private-photo.png'] as $forgedPhoto) {
    $forged = ops_call($state,'PATCH','/api/shipments/'.$shipmentId.'/issues/'.$issueId,['photos'=>[$ownedIssuePhoto,$forgedPhoto]],['branchId'=>$branchId],'client');
    ops_check($forged['status']===403 && $state->db->get('shipments/'.$shipmentId)['issueReports'][0]['photos']===[$ownedIssuePhoto], 'Issue editing must reject newly forged internal storage references without changing stored photos.');
}
$legacyPhotoRecord = $state->db->get('shipments/'.$shipmentId);
$legacyPhotoRecord['issueReports'][0]['photos'][] = 'unchanged-legacy-reference';
unset($legacyPhotoRecord['id']);
$state->db->set('shipments/'.$shipmentId, $legacyPhotoRecord, false);
$photoUpdate = ops_call($state,'PATCH','/api/shipments/'.$shipmentId.'/issues/'.$issueId,['photos'=>[$ownedIssuePhoto,'unchanged-legacy-reference','client/test-client/own-photo.png']],['branchId'=>$branchId],'client');
ops_check($photoUpdate['status']===200 && $photoUpdate['data']['item']['photos']===[$ownedIssuePhoto,'unchanged-legacy-reference','client/test-client/own-photo.png'], 'Issue editing may preserve unchanged legacy references and add only authorized new paths.');
$forgedLegacyPatch = ops_call($state,'PATCH','/api/shipments/'.$shipmentId,['issuePhotos'=>['catalog/private-photo.png']],['branchId'=>$branchId],'client');
ops_check($forgedLegacyPatch['status']===403, 'Legacy issuePhotos mutation must enforce the same new-reference boundary.');
ops_check(ops_call($state,'PATCH','/api/shipments/'.$shipmentId.'/issues/'.$issueId,['resolved'=>true],['branchId'=>$branchId],'client')['status']===400, 'Client cannot resolve an issue through staff-only fields.');
$resolved = ops_call($state,'PATCH','/api/shipments/'.$shipmentId.'/issues/'.$issueId,['resolved'=>true,'resolutionNote'=>'Troca concluída']);
ops_check($resolved['status']===200 && $resolved['data']['item']['resolved']===true && $resolved['data']['item']['resolvedBy']==='test-admin', 'Admin can resolve and annotate a client issue.');
ops_check(ops_call($state,'PATCH','/api/shipments/'.$shipmentId.'/issues/'.$issueId,['resolved'=>false],[],'seller','foreign-seller')['status']===404, 'Foreign seller cannot resolve or reopen an issue.');
$reopened = ops_call($state,'PATCH','/api/shipments/'.$shipmentId.'/issues/'.$issueId,['resolved'=>false,'resolutionNote'=>''],[],'seller');
ops_check($reopened['status']===200 && !isset($reopened['data']['item']['resolvedAt'],$reopened['data']['item']['resolvedBy'],$reopened['data']['item']['resolutionNote']), 'Reopening and clearing notes must remove obsolete resolution fields.');
ops_check(ops_call($state,'PATCH','/api/shipments/'.$shipmentId.'/issues/'.$issueId,['description'=>'','photos'=>[]],['branchId'=>$branchId],'client')['status']===400, 'Client cannot erase all content of an issue.');
$issueDelete = ops_call($state,'DELETE','/api/shipments/'.$shipmentId.'/issues/'.$issueId,[],['branchId'=>$branchId],'client');
$afterIssueDelete = $state->db->get('shipments/'.$shipmentId);
ops_check($issueDelete['status']===204 && $afterIssueDelete['issueReports']===[] && $afterIssueDelete['issueDescription']==='' && $afterIssueDelete['issuePhotos']===[], 'Deleting the last issue clears legacy summaries so it cannot reappear.');
ops_check(ops_call($state,'DELETE','/api/shipments/'.$shipmentId,[],[],'seller','foreign-seller')['status']===404, 'Foreign seller cannot delete shipment.');

// Account deletion removes all account branches and linked records, not unrelated data.
$cascade = test_context('GET','/');
ops_seed_client($cascade,'test-client','test-client','test-seller','77777777000177');
ops_seed_client($cascade,'cascade-branch','test-client','test-seller','88888888000188');
ops_seed_client($cascade,'keep-account','keep-account','foreign-seller','99999999000199');
$cascade->db->set('shipments/by-account',['clientAccountId'=>'test-client'],false);
$cascade->db->set('shipments/by-client',['clientId'=>'cascade-branch'],false);
$cascade->db->set('shipments/by-branch',['clientBranchId'=>'test-client'],false);
$cascade->db->set('shipments/keep',['clientId'=>'keep-account','clientAccountId'=>'keep-account'],false);
$cascade->db->set('documents/to-delete',['clientId'=>'cascade-branch'],false);
$cascade->db->set('documents/to-keep',['clientId'=>'keep-account'],false);
$cascade->db->set('client_branch_cnpj_index/test-client__77777777000177',['branchId'=>'test-client'],false);
$cascade->db->set('client_branch_cnpj_index/test-client__88888888000188',['branchId'=>'cascade-branch'],false);
$cascade->db->set('clients/cascade-branch',['sellerId'=>'foreign-seller'],true);
ops_check(ops_call($cascade,'DELETE','/api/clients/test-client',[],[],'seller')['status']===404 && $cascade->db->get('shipments/by-account')!==null, 'Seller cannot cascade an account containing another seller branch, and no deletion starts.');
$cascadeResult = ops_call($cascade,'DELETE','/api/clients/cascade-branch');
ops_check($cascadeResult['status']===204 && $cascade->db->get('clients/test-client')===null && $cascade->db->get('clients/cascade-branch')===null, 'Deleting a branch through staff client endpoint preserves the account-wide deletion contract.');
ops_check($cascade->db->get('shipments/by-account')===null && $cascade->db->get('shipments/by-client')===null && $cascade->db->get('shipments/by-branch')===null && $cascade->db->get('documents/to-delete')===null, 'Cascade covers account, legacy client id, branch id and documents.');
ops_check($cascade->db->get('client_branch_cnpj_index/test-client__77777777000177')===null && $cascade->db->get('client_branch_cnpj_index/test-client__88888888000188')===null && !isset($cascade->auth->users['test-client']), 'Cascade removes branch indexes and Firebase account.');
ops_check($cascade->db->get('clients/keep-account')!==null && $cascade->db->get('shipments/keep')!==null && $cascade->db->get('documents/to-keep')!==null, 'Cascade must retain unrelated account data.');

// Existing UID-only rows keep their document ids and remain usable as the main branch.
$uidLegacy = test_context('GET','/');
$uidLegacy->db->set('clients/legacy-row', ['uid'=>'test-client','responsavel_nome'=>'Responsável legado','razao_social'=>'Empresa antiga','sellerId'=>'test-seller','cnpj'=>'12121212000112','city'=>'Goiânia','phone'=>'62999999999','email'=>'client@example.test','notes'=>null,'customLegacy'=>['contract'=>'preserved']], false);
$uidLegacy->db->set('shipments/legacy-row-shipment', ['clientId'=>'legacy-row','code'=>'LEGACY-UID','createdAt'=>new DateTimeImmutable('2020-02-03T10:00:00Z')], false);
$beforeLegacyReads = serialize($uidLegacy->db->records);
$uidBranches = ops_call($uidLegacy,'GET','/api/clients/me/branches',[],[],'client');
ops_check($uidBranches['status']===200 && array_column($uidBranches['data']['items'],'id')===['legacy-row'] && $uidBranches['data']['items'][0]['accountId']==='test-client' && $uidBranches['data']['items'][0]['isMainBranch']===true, 'UID-only client row must retain its id and be found as the owning main branch.');
$uidMe = ops_call($uidLegacy,'GET','/api/clients/me',[],[],'client');
ops_check($uidMe['status']===200 && $uidMe['data']['id']==='legacy-row' && $uidMe['data']['responsavel']==='Responsável legado' && $uidMe['data']['razaoSocial']==='Empresa antiga', 'Current compiled underscore field aliases must normalize without hiding legacy data.');
$uidShipments = ops_call($uidLegacy,'GET','/api/shipments',[],['branchId'=>'legacy-row'],'client');
ops_check($uidShipments['status']===200 && array_column($uidShipments['data']['items'],'id')===['legacy-row-shipment'], 'Shipment scope must use the same UID-only account identity as the branch list.');
ops_check(serialize($uidLegacy->db->records)===$beforeLegacyReads, 'Legacy discovery and normalization must not write or migrate database records.');
$uidListed = ops_call($uidLegacy,'GET','/api/clients',[],[],'seller');
ops_check($uidListed['status']===200 && array_column($uidListed['data']['items'],'id')===['legacy-row'] && $uidListed['data']['items'][0]['sellerId']==='test-seller', 'Seller client list must retain UID-only rows even without createdAt.');
$uidNewBranch = ops_call($uidLegacy,'POST','/api/clients/me/branches',['branchName'=>'Filial nova','cnpj'=>'13131313000113','city'=>'São Paulo','state'=>'SP'],[],'client');
ops_check($uidNewBranch['status']===201 && $uidNewBranch['data']['sellerId']==='test-seller' && $uidNewBranch['data']['responsavel']==='Responsável legado', 'Branch created from a UID-only main row inherits the existing seller and responsible person.');
$uidAfterBranch = ops_call($uidLegacy,'GET','/api/clients/me',[],[],'client');
ops_check($uidAfterBranch['status']===200 && $uidAfterBranch['data']['id']==='legacy-row' && $uidAfterBranch['data']['customLegacy']===['contract'=>'preserved'] && array_key_exists('notes',$uidAfterBranch['data']) && $uidAfterBranch['data']['notes']===null, 'Adding a branch must not replace the UID-only main branch or drop unknown and nullable fields.');
$uidShipmentCreated = ops_call($uidLegacy,'POST','/api/shipments',['clientId'=>'test-client','clientBranchId'=>'legacy-row','code'=>'NEW-LEGACY','eta'=>'2026-12-20'],[],'seller');
ops_check($uidShipmentCreated['status']===201 && $uidLegacy->db->get('shipments/'.$uidShipmentCreated['data']['id'])['clientAccountId']==='test-client', 'Seller can create a current shipment against the legacy row and logical account UID.');

// Legacy partners and current branches are merged rather than mutually exclusive.
$partnerLegacy = test_context('GET','/');
$partnerLegacy->db->set('partners/test-client', ['name'=>'Matriz antiga','company'=>'Empresa antiga','sellerId'=>'test-seller','cnpj'=>'14141414000114','city'=>'Goiânia','phone'=>'62999999999','email'=>'client@example.test','notes'=>null,'legacyContract'=>['active'=>true]], false);
$partnerMain = ops_call($partnerLegacy,'GET','/api/clients/me/branches',[],[],'client');
ops_check($partnerMain['status']===200 && $partnerMain['data']['items'][0]['sellerId']==='test-seller' && $partnerMain['data']['items'][0]['legacyContract']===['active'=>true] && $partnerMain['data']['items'][0]['notes']===null, 'Legacy partner DTO must preserve sellerId, unknown fields and explicit nulls.');
$partnerBranch = ops_call($partnerLegacy,'POST','/api/clients/me/branches',['branchName'=>'Filial moderna','cnpj'=>'15151515000115','city'=>'Campinas','state'=>'SP'],[],'client');
ops_check($partnerBranch['status']===201 && $partnerBranch['data']['sellerId']==='test-seller', 'New branch must inherit seller assignment from the existing partners main record.');
$partnerMerged = ops_call($partnerLegacy,'GET','/api/clients/me/branches',[],[],'client');
ops_check(count($partnerMerged['data']['items'])===2 && $partnerMerged['data']['items'][0]['id']==='test-client' && count(array_filter($partnerMerged['data']['items'],static fn(array $item):bool=>$item['id']==='test-client'))===1, 'Partner main and modern branch must coexist without a duplicate main record.');
ops_check(ops_call($partnerLegacy,'GET','/api/clients/me',[],[],'client')['data']['id']==='test-client', 'Default selected branch must remain the existing partner main.');
ops_check(ops_call($partnerLegacy,'GET','/api/clients/test-client',[],[],'seller')['status']===200, 'Owning seller must be able to load a legacy partner through the client endpoint.');
$partnerStaffList = ops_call($partnerLegacy,'GET','/api/clients',[],[],'seller');
ops_check(count($partnerStaffList['data']['items'])===2 && in_array('test-client',array_column($partnerStaffList['data']['items'],'id'),true), 'Staff client list must include both partner main and current branch without requiring createdAt.');
$partnerLegacy->db->set('partners/shared-id',['uid'=>'test-client','name'=>'Nome antigo','sellerId'=>'test-seller','legacyOnly'=>'keep'],false);
$partnerLegacy->db->set('clients/shared-id',['uid'=>'test-client','name'=>'Nome atual','sellerId'=>'test-seller','currentOnly'=>'keep'],false);
$sharedRecord = api_client_record($partnerLegacy,'shared-id');
$sharedBranches = ops_call($partnerLegacy,'GET','/api/clients/me/branches',[],[],'client');
ops_check($sharedRecord['name']==='Nome atual' && $sharedRecord['legacyOnly']==='keep' && $sharedRecord['currentOnly']==='keep' && count(array_filter($sharedBranches['data']['items'],static fn(array $item):bool=>$item['id']==='shared-id'))===1, 'Same exact id in both collections prefers modern values while keeping all extra legacy fields and one branch.');
$partnerLegacy->db->set('partners/reassigned-id',['uid'=>'test-client','sellerId'=>'test-seller'],false);
$partnerLegacy->db->set('clients/reassigned-id',['accountId'=>'foreign-account','sellerId'=>'foreign-seller'],false);
$safeBranches = ops_call($partnerLegacy,'GET','/api/clients/me/branches',[],[],'client');
$safeSellers = ops_call($partnerLegacy,'GET','/api/clients',[],[],'seller');
ops_check(!in_array('reassigned-id',array_column($safeBranches['data']['items'],'id'),true) && !in_array('reassigned-id',array_column($safeSellers['data']['items'],'id'),true), 'Stale legacy assignment cannot expose a record reassigned by the authoritative modern document.');
$partnerEdit = ops_call($partnerLegacy,'PATCH','/api/clients/me/branches/test-client',['branchName'=>'Matriz atualizada','notes'=>''],[],'client');
ops_check($partnerEdit['status']===200 && $partnerLegacy->db->get('partners/test-client')['branchName']==='Matriz atualizada' && $partnerLegacy->db->get('partners/test-client')['legacyContract']===['active'=>true] && $partnerLegacy->db->get('clients/test-client')===null, 'Explicit legacy branch edit updates its existing source document and preserves extras without forced migration.');
$takeover = ops_call($partnerLegacy,'POST','/api/clients/manual',array_replace($manual,['email'=>'client@example.test']),[],'seller','foreign-seller');
ops_check($takeover['status']===403 && $partnerLegacy->db->get('partners/test-client')['sellerId']==='test-seller', 'Manual upsert must honor legacy seller assignment and prevent another seller claiming the account.');

// A legacy main with an arbitrary id can still be explicitly edited by account email.
$uidManual = ops_call($uidLegacy,'POST','/api/clients/manual',array_replace($manual,['email'=>'client@example.test']),[],'seller');
ops_check($uidManual['status']===201 && $uidManual['data']['id']==='legacy-row' && $uidLegacy->db->get('clients/test-client')===null && $uidLegacy->db->get('clients/legacy-row')['customLegacy']===['contract'=>'preserved'], 'Manual edit of an existing UID-only account keeps its original document id and extra data.');

// Account cascade must cover legacy source documents and logical-UID references.
$legacyCascade = test_context('GET','/');
$legacyCascade->db->set('partners/old-main',['uid'=>'test-client','sellerId'=>'test-seller','cnpj'=>'16161616000116','legacyExtra'=>'still-here'],false);
$legacyCascade->db->set('clients/current-child',['accountId'=>'test-client','sellerId'=>'test-seller','isMainBranch'=>false,'cnpj'=>'17171717000117'],false);
$legacyCascade->db->set('partners/unrelated',['sellerId'=>'foreign-seller','name'=>'Keep'],false);
$legacyCascade->db->set('shipments/old-account-reference',['clientId'=>'test-client'],false);
$legacyCascade->db->set('documents/old-account-document',['clientId'=>'test-client'],false);
$legacyCascadeResult = ops_call($legacyCascade,'DELETE','/api/clients/old-main',[],[],'seller');
ops_check($legacyCascadeResult['status']===204 && $legacyCascade->db->get('partners/old-main')===null && $legacyCascade->db->get('clients/current-child')===null && $legacyCascade->db->get('partners/unrelated')!==null, 'Explicit account cascade removes both legacy and current source documents without touching another account.');
ops_check($legacyCascade->db->get('shipments/old-account-reference')===null && $legacyCascade->db->get('documents/old-account-document')===null, 'Account cascade covers old clientId references to the logical UID even when the main document has another id.');

// Old shipments may refer to the logical UID rather than the main row document id.
$aliases = test_context('GET','/');
$aliases->db->set('clients/main-old-id',['uid'=>'test-client','sellerId'=>'test-seller','name'=>'Matriz UID antiga'],false);
$aliases->db->set('clients/child-current-id',['accountId'=>'test-client','sellerId'=>'test-seller','isMainBranch'=>false],false);
$aliases->db->set('clients/foreign-branch',['accountId'=>'foreign-client','sellerId'=>'foreign-seller'],false);
$aliases->db->set('shipments/uid-reference',['clientId'=>'test-client','code'=>'OLD-UID','status'=>'Em trânsito'],false);
$aliases->db->set('shipments/row-reference',['clientId'=>'main-old-id','clientBranchId'=>'main-old-id','code'=>'ROW'],false);
$aliases->db->set('shipments/explicit-foreign-seller',['clientId'=>'main-old-id','sellerId'=>'foreign-seller'],false);
$aliases->db->set('shipments/foreign-reference',['clientId'=>'foreign-branch'],false);
$aliases->db->set('shipments/conflicting-branch',['clientId'=>'main-old-id','clientBranchId'=>'foreign-branch'],false);
$aliasBeforeReads = serialize($aliases->db->records);
$aliasClient = ops_call($aliases,'GET','/api/shipments',[],['branchId'=>'main-old-id'],'client');
$aliasIds = array_column($aliasClient['data']['items'],'id');
ops_check($aliasClient['status']===200 && in_array('uid-reference',$aliasIds,true) && in_array('row-reference',$aliasIds,true) && !in_array('foreign-reference',$aliasIds,true) && !in_array('conflicting-branch',$aliasIds,true), 'Identifiable legacy main branch sees both UID and document-id shipments, with final branch isolation.');
$aliasSeller = ops_call($aliases,'GET','/api/shipments',[],[],'seller');
$aliasSellerIds = array_column($aliasSeller['data']['items'],'id');
ops_check(in_array('uid-reference',$aliasSellerIds,true) && in_array('row-reference',$aliasSellerIds,true) && !in_array('explicit-foreign-seller',$aliasSellerIds,true) && !in_array('foreign-reference',$aliasSellerIds,true) && !in_array('conflicting-branch',$aliasSellerIds,true), 'Seller listing includes legacy client-owned shipments lacking sellerId but respects an explicit foreign owner and primary branch.');
ops_check(serialize($aliases->db->records)===$aliasBeforeReads, 'UID alias discovery must not backfill or copy any customer or shipment fields.');
$aliasConfirmation = ops_call($aliases,'PATCH','/api/shipments/uid-reference',['status'=>'Entregue','confirmedAt'=>'2026-11-26T18:00:00.000Z'],['branchId'=>'main-old-id'],'client');
ops_check($aliasConfirmation['status']===200 && $aliases->db->get('shipments/uid-reference')['clientId']==='test-client' && !isset($aliases->db->get('shipments/uid-reference')['clientBranchId']), 'Confirmation accepts an identified main alias while preserving the shipment original ownership fields.');
ops_check(ops_call($aliases,'GET','/api/shipments',[],['branchId'=>'main-old-id'],'client','foreign-client')['status']===404, 'Another authenticated client cannot use the legacy main alias.');
$filteredAliasSeller = ops_call($aliases,'GET','/api/shipments',[],['clientId'=>'main-old-id'],'seller');
ops_check(in_array('uid-reference',array_column($filteredAliasSeller['data']['items'],'id'),true) && !in_array('explicit-foreign-seller',array_column($filteredAliasSeller['data']['items'],'id'),true), 'Seller client filter retains legacy UID references without widening ownership.');

$explicitAlias = test_context('GET','/');
$explicitAlias->db->set('clients/declared-main',['accountId'=>'test-client','isMainBranch'=>true,'sellerId'=>'test-seller'],false);
$explicitAlias->db->set('clients/declared-child',['accountId'=>'test-client','isMainBranch'=>false,'sellerId'=>'test-seller'],false);
$explicitAlias->db->set('shipments/declared-uid-reference',['clientId'=>'test-client'],false);
$explicitAliasList = ops_call($explicitAlias,'GET','/api/shipments',[],['branchId'=>'declared-main'],'client');
ops_check($explicitAliasList['status']===200 && array_column($explicitAliasList['data']['items'],'id')===['declared-uid-reference'], 'A single explicitly declared main branch can resolve old logical-UID shipment references.');

$blankLegacy = test_context('GET','/');
$blankLegacy->db->set('partners/abandoned-shell',['name'=>'','company'=>'','email'=>'','city'=>'','phone'=>'','status'=>'Ativo','createdAt'=>new DateTimeImmutable('2020-01-01T00:00:00Z')],false);
$blankLegacy->db->set('partners/identified-legacy',['name'=>'Cliente legado','company'=>'Empresa legada','status'=>'Ativo'],false);
$blankLegacyList=ops_call($blankLegacy,'GET','/api/clients',[],[],'admin');
ops_check($blankLegacyList['status']===200&&array_column($blankLegacyList['data']['items'],'id')===['identified-legacy']&&$blankLegacy->db->get('partners/abandoned-shell')!==null,'Empty legacy shells remain stored without becoming phantom customers; identified legacy clients remain listed.');

$ambiguous = test_context('GET','/');
$ambiguous->db->set('clients/possible-main-a',['uid'=>'test-client','sellerId'=>'test-seller'],false);
$ambiguous->db->set('clients/possible-main-b',['uid'=>'test-client','sellerId'=>'test-seller'],false);
$ambiguous->db->set('shipments/ambiguous-uid',['clientId'=>'test-client'],false);
$ambiguous->db->set('shipments/unambiguous-row-a',['clientId'=>'possible-main-a'],false);
$ambiguousRead = ops_call($ambiguous,'GET','/api/shipments',[],['branchId'=>'possible-main-a'],'client');
ops_check(api_client_main_branch($ambiguous,'test-client')===null && $ambiguousRead['status']===200 && array_column($ambiguousRead['data']['items'],'id')===['unambiguous-row-a'], 'Multiple UID-only rows cannot silently alias their account UID to an arbitrary first branch.');
ops_check(ops_call($ambiguous,'PATCH','/api/shipments/ambiguous-uid',['status'=>'Entregue'],['branchId'=>'possible-main-a'],'client')['status']===403 && !isset($ambiguous->db->get('shipments/ambiguous-uid')['status']), 'An ambiguous main alias cannot authorize confirmation against a guessed branch.');

echo json_encode(['ok'=>true,'checks'=>$operationChecks,'areas'=>['clients','branches','cnpj-transaction','manual-account-safety','statuses','shipments','issues','confirmation','documents','legacy-dates','cascade','legacy-client-records','legacy-seller-linkage'],'productionRequests'=>0], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES).PHP_EOL;
