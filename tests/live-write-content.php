<?php
declare(strict_types=1);
// Explicit, isolated QA only. Never updates an existing business record.
require __DIR__.'/../public_html/_app/bootstrap.php';
require __DIR__.'/../public_html/_app/native.php';
require __DIR__.'/live-parity-support.php';
if(PHP_SAPI!=='cli'||!in_array('--confirm-isolated-qa',$argv,true)){fwrite(STDERR,"Use --confirm-isolated-qa somente para a homologação isolada autorizada.\n");exit(2);}
$statePath=getenv('MEGABOX_QA_STATE')?:__DIR__.'/../.runtime/real-write-state.private.json';
$accountPath=getenv('MEGABOX_QA_SERVICE_ACCOUNT')?:__DIR__.'/../.runtime/railway-service-account.json';
$finishedPath=__DIR__.'/../.runtime/real-content-qa.finished.json';
$handle=fopen($statePath,'rb');if(!$handle)throw new RuntimeException('Estado privado de QA indisponível.');flock($handle,LOCK_SH);$state=json_decode(stream_get_contents($handle),true);flock($handle,LOCK_UN);fclose($handle);
$account=json_decode(file_get_contents($accountPath),true);
if(!is_array($state)||!is_array($account)||($account['project_id']??'')!=='megabox-2f011')throw new RuntimeException('Configuração privada de QA inválida.');
$run=(string)($state['runId']??'');$qaClient=(string)($state['clientId']??'');
if(!preg_match('/^[a-zA-Z0-9_-]{6,100}$/',$run)||!str_starts_with($qaClient,'qa-'))throw new RuntimeException('O cliente deve ser um registro QA novo e explicitamente identificado.');
$tokens=[];foreach(['admin','seller','qaClient'] as $role)if(is_string($state['profiles'][$role]['idToken']??null))$tokens[$role]=$state['profiles'][$role]['idToken'];
if(empty($tokens['admin'])||empty($tokens['seller']))throw new RuntimeException('Tokens privados dos perfis de QA ausentes.');
$config['firebase_project_id']=$account['project_id'];$config['firebase_client_email']=$account['client_email'];$config['firebase_private_key']=$account['private_key'];$config['api_mode']='native';
$tag='QA_TMP_CONTENT_'.$run.'_'.bin2hex(random_bytes(4));$storagePrefix='qa/'.$run.'/content-'.bin2hex(random_bytes(4)).'/';$storagePath=$storagePrefix.'probe.txt';
$config['storage_path']=__DIR__.'/../.runtime/content-qa-cache-'.hash('sha256',$tag);if(!is_dir($config['storage_path']))mkdir($config['storage_path'],0700,true);
$client=new GoogleServiceClient($config);$db=new FirestoreRest($client);$storage=new FirebaseStorageRest($client);
$steps=[];$errors=[];$cleanup=['catalog'=>0,'statuses'=>0,'documents'=>0,'uploadMetadata'=>0,'storagePathsVerifiedAbsent'=>0,'verifiedAbsent'=>false,'pending'=>0];
$catalogNames=[$tag,$tag.'_DENIED'];$statusName=$tag.'_STATUS';$statusId=null;$statusOwned=false;$created=['catalog'=>[],'documents'=>[],'uploads'=>[]];$started=false;$ok=true;
$statusBaseline=[];
function content_live_check(bool $value,string $action,?int $status=null):void{global $steps;$steps[]=['action'=>$action,'status'=>$status,'ok'=>$value];if(!$value)throw new RuntimeException('QA assertion failed: '.$action);}
function content_live_call(string $actor,string $method,string $path,array $body=[]):array{
    global $tokens;
    if(empty($tokens[$actor]))throw new RuntimeException('QA actor unavailable');
    return native_dispatch($path,$method,[],$body,'Bearer '.$tokens[$actor]);
}
function content_live_status_snapshot(FirestoreRest $db,?string $exclude=null):array{
    $result=[];foreach($db->list('shipment_statuses',[],null,'ASCENDING',0) as $record)if($record['id']!==$exclude)$result[$record['id']]=['initial'=>$record['isInitial']??null,'final'=>$record['isFinal']??null];ksort($result);return $result;
}
try{
    $qa=$db->get('clients/'.$qaClient);$qaCompany=(string)($qa['razaoSocial']??$qa['company']??'');
    content_live_check($qa!==null&&$qaClient==='qa-'.$run&&str_contains($qaCompany,'TESTE HOMOLOGACAO')&&str_contains($qaCompany,$run),'qa_client_preflight');
    $statusBaseline=content_live_status_snapshot($db);
    // The payload is a harmless text fixture; no existing path is ever probed by a write.
    $started=true;$raw='Temporary isolated QA storage fixture.';
    $response=content_live_call('admin','POST','/api/uploads/direct',['data'=>base64_encode($raw),'filename'=>'probe.txt','path'=>$storagePath,'contentType'=>'text/plain']);
    content_live_check($response['status']===200&&($response['data']['path']??'')===$storagePath&&($response['data']['size']??-1)===strlen($raw),'upload_admin_bytes',$response['status']);
    $response=content_live_call('admin','POST','/api/uploads/complete',['path'=>$storagePath,'contentType'=>'text/plain','size'=>strlen($raw),'relatedType'=>'qa-validation','relatedId'=>$qaClient,'description'=>$tag,'tags'=>['QA_DISPOSABLE']]);
    if(is_string($response['data']['id']??null))$created['uploads'][]=$response['data']['id'];
    content_live_check($response['status']===201&&!empty($response['data']['id']),'upload_metadata_create',$response['status']);
    $response=content_live_call('admin','POST','/api/uploads/signed-url',['path'=>$storagePath,'action'=>'read']);
    $url=$response['data']['url']??'';$parts=is_string($url)?parse_url($url):[];
    content_live_check($response['status']===200&&($parts['host']??'')==='storage.googleapis.com','upload_signed_read',$response['status']);
    $probe=parity_probe_file($url);content_live_check(in_array($probe['status'],[200,206],true),'upload_real_read',$probe['status']);
    $download=remote_request($url,'GET',null,['Range: bytes=0-'.(strlen($raw)-1)]);content_live_check(in_array($download['status'],[200,206],true)&&hash_equals(hash('sha256',$raw),hash('sha256',$download['body'])),'upload_exact_byte_roundtrip',$download['status']);unset($url,$download);
    if(isset($tokens['qaClient'])){
        $deniedPath=$storagePrefix.'client-denied.txt';
        $response=content_live_call('qaClient','POST','/api/uploads/direct',['data'=>base64_encode('QA denied fixture'),'filename'=>'denied.txt','path'=>$deniedPath,'contentType'=>'text/plain']);
        // If authorization regresses, cleanup still owns this unique QA path.
        content_live_check($response['status']===403,'client_cannot_write_admin_qa_namespace',$response['status']);
    }
    $response=content_live_call('admin','POST','/api/catalog',['name'=>$tag,'type'=>'produto','category'=>'QA_DISPOSABLE','description'=>$tag,'materials'=>['QA'],'images'=>[],'status'=>'Inativo','price'=>0]);
    if(is_string($response['data']['id']??null))$created['catalog'][]=$response['data']['id'];
    content_live_check($response['status']===201&&!empty($response['data']['id']),'catalog_create_inactive',$response['status']);$catalogId=$response['data']['id'];
    $response=content_live_call('admin','GET','/api/catalog/'.$catalogId);
    content_live_check($response['status']===200&&($response['data']['status']??'')==='Inativo'&&($response['data']['name']??'')===$tag,'catalog_read',$response['status']);
    $response=content_live_call('admin','PATCH','/api/catalog/'.$catalogId,['description'=>$tag.' updated','materials'=>[],'images'=>[],'price'=>1.25,'status'=>'Inativo']);
    $record=$db->get('catalog/'.$catalogId);
    content_live_check($response['status']===200&&($record['materials']??null)===[]&&($record['price']??null)==1.25&&($record['status']??'')==='Inativo','catalog_update_own_fixture',$response['status']);
    $response=content_live_call('seller','POST','/api/catalog',['name'=>$catalogNames[1],'type'=>'produto','status'=>'Inativo','description'=>$tag]);
    if(is_string($response['data']['id']??null))$created['catalog'][]=$response['data']['id'];
    content_live_check($response['status']===403,'seller_catalog_write_denied',$response['status']);
    require_once __DIR__.'/../public_html/_app/api/statuses.php';$statusId=api_status_slug($statusName);
    content_live_check($db->get('shipment_statuses/'.$statusId)===null,'status_new_id_preflight');
    $statusOwned=true;
    $response=content_live_call('admin','POST','/api/shipment-statuses',['name'=>$statusName,'isInitial'=>false,'isFinal'=>false,'color'=>'#777777']);
    content_live_check($response['status']===201,'status_create_without_exclusivity',$response['status']);
    $response=content_live_call('admin','PATCH','/api/shipment-statuses/'.$statusId,['name'=>$statusName,'isInitial'=>false,'isFinal'=>false,'color'=>'#666666']);
    $record=$db->get('shipment_statuses/'.$statusId);
    content_live_check($response['status']===200&&($record['isInitial']??null)===false&&($record['isFinal']??null)===false,'status_update_own_fixture',$response['status']);
    content_live_check(content_live_status_snapshot($db,$statusId)===$statusBaseline,'existing_status_flags_unchanged');
    $response=content_live_call('admin','POST','/api/documents',['clientId'=>$qaClient,'name'=>$tag.'_DOCUMENT','type'=>'qa-validation','description'=>$tag,'storagePath'=>$storagePath]);
    if(is_string($response['data']['id']??null))$created['documents'][]=$response['data']['id'];
    content_live_check($response['status']===201&&!empty($response['data']['id']),'document_create_for_qa_client',$response['status']);$documentId=$response['data']['id'];
    $response=content_live_call('seller','PATCH','/api/documents/'.$documentId,['description'=>$tag.' seller update']);
    content_live_check($response['status']===200&&($db->get('documents/'.$documentId)['clientId']??'')===$qaClient,'assigned_seller_document_update',$response['status']);
}catch(Throwable $error){$ok=false;$errors[]=['phase'=>'test','class'=>get_class($error),'status'=>$error instanceof ApiError?$error->status:null];}
finally{
    if($started){
        // Recover IDs even if a create succeeded but its response was interrupted.
        try{foreach($catalogNames as $name)foreach($db->list('catalog',[['name','==',$name]],null,'ASCENDING',0) as $record)$created['catalog'][]=$record['id'];}catch(Throwable $e){$errors[]=['phase'=>'catalog_cleanup_discovery','class'=>get_class($e)];}
        try{foreach($db->list('documents',[['clientId','==',$qaClient]],null,'ASCENDING',0) as $record)if(str_starts_with((string)($record['name']??''),$tag))$created['documents'][]=$record['id'];}catch(Throwable $e){$errors[]=['phase'=>'document_cleanup_discovery','class'=>get_class($e)];}
        try{foreach($db->list('uploads',[['path','==',$storagePath]],null,'ASCENDING',0) as $record)$created['uploads'][]=$record['id'];}catch(Throwable $e){$errors[]=['phase'=>'upload_cleanup_discovery','class'=>get_class($e)];}
        foreach(['documents','uploads','catalog'] as $collection)foreach(array_unique($created[$collection]) as $id){
            try{$record=$db->get($collection.'/'.$id);if(!$record)continue;
                $owned=$collection==='uploads'?($record['path']??'')===$storagePath:($collection==='documents'?($record['clientId']??'')===$qaClient&&str_starts_with((string)($record['name']??''),$tag):in_array($record['name']??'',$catalogNames,true));
                if(!$owned)throw new RuntimeException('Cleanup ownership guard');
                $db->delete($collection.'/'.$id);if($db->get($collection.'/'.$id)!==null)throw new RuntimeException('Cleanup verification');$cleanup[$collection==='uploads'?'uploadMetadata':$collection]++;
            }catch(Throwable $e){$cleanup['pending']++;$errors[]=['phase'=>$collection.'_cleanup','class'=>get_class($e)];}
        }
        if($statusOwned&&$statusId){try{$record=$db->get('shipment_statuses/'.$statusId);if($record){if(($record['name']??'')!==$statusName)throw new RuntimeException('Cleanup status guard');$db->delete('shipment_statuses/'.$statusId);if($db->get('shipment_statuses/'.$statusId)!==null)throw new RuntimeException('Cleanup status verification');$cleanup['statuses']++;}}catch(Throwable $e){$cleanup['pending']++;$errors[]=['phase'=>'status_cleanup','class'=>get_class($e)];}}
        foreach([$storagePath,$storagePrefix.'client-denied.txt'] as $object){try{if(!str_starts_with($object,$storagePrefix)||!str_starts_with($object,'qa/'))throw new RuntimeException('Cleanup storage guard');$storage->delete($object);$probe=parity_probe_file($storage->signedUrl($object,'read','',60));if($probe['status']!==404)throw new RuntimeException('Cleanup storage verification');$cleanup['storagePathsVerifiedAbsent']++;}catch(Throwable $e){$cleanup['pending']++;$errors[]=['phase'=>'storage_cleanup','class'=>get_class($e)];}}
        try{content_live_check(content_live_status_snapshot($db)===$statusBaseline,'existing_status_flags_preserved_after_cleanup');}catch(Throwable $e){$ok=false;$errors[]=['phase'=>'status_baseline','class'=>get_class($e)];}
    }
    $cleanup['verifiedAbsent']=$started&&$cleanup['pending']===0&&!array_filter($errors,fn($error)=>str_contains($error['phase'],'cleanup'));
    $ok=$ok&&$cleanup['verifiedAbsent'];
    $report=['ok'=>$ok,'runId'=>$run,'scope'=>'isolated_new_qa_records_only','checks'=>count($steps),'steps'=>$steps,'cleanup'=>$cleanup,'errors'=>$errors,'existingOperationalRecordsEdited'=>0,'analyticsEventsCreated'=>0,'emailsRequested'=>0,'finishedAt'=>gmdate('c')];
    file_put_contents($finishedPath,json_encode($report,JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES).PHP_EOL);echo json_encode($report,JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES).PHP_EOL;
}
exit($ok?0:1);
