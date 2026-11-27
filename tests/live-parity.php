<?php
declare(strict_types=1);
require __DIR__.'/live-parity-support.php';
$checks=0;
function live_check(bool $value,string $message):void{global $checks;$checks++;if(!$value)throw new RuntimeException($message);}
function same_json(mixed $a,mixed $b):bool{return json_encode(parity_normalize($a))===json_encode(parity_normalize($b));}
live_check(same_json(['totals'=>['hits'=>570]],['totals'=>['hits'=>570.0]]),'Integral JSON numbers remain equivalent.');
live_check(!same_json(['hits'=>570],['hits'=>'570']),'A numeric string is not silently coerced.');
live_check(!same_json(['hits'=>1],['hits'=>true]),'A boolean is not silently coerced to a number.');
live_check(same_json(['items'=>[['id'=>'b','name'=>'B'],['id'=>'a','name'=>'A']]],['items'=>[['name'=>'A','id'=>'a'],['name'=>'B','id'=>'b']]]),'Collection order does not change the compared records.');
live_check(!same_json(['items'=>[['id'=>'a','photos'=>['first','second']]]],['items'=>[['id'=>'a','photos'=>['second','first']]]]),'Photo sequence remains part of metadata parity.');
live_check(!same_json(['items'=>[['id'=>'a','issueReports'=>[['id'=>'x'],['id'=>'y']]]]],['items'=>[['id'=>'a','issueReports'=>[['id'=>'y'],['id'=>'x']]]]]),'Nested occurrence order is not normalized away.');
$v4='https://storage.googleapis.com/bucket/path?X-Goog-Date=one&X-Goog-Signature=first&response-content-disposition=inline';
live_check(parity_normalize($v4)===parity_normalize(str_replace(['one','first'],['two','second'],$v4)),'Fresh V4 signature parameters may differ.');
live_check(parity_normalize($v4)!==parity_normalize(str_replace('inline','attachment',$v4)),'Non-signature query parameters remain meaningful.');
$firebase='https://firebasestorage.googleapis.com/v0/b/bucket/o/path?alt=media&token=first';
live_check(parity_normalize($firebase)===$firebase,'A persisted Firebase download URL is not reduced to its path.');
live_check(parity_normalize($firebase)!==parity_normalize(str_replace('first','second',$firebase)),'A changed persisted download token is detected.');
$calls=[];
$result=parity_fetch_resource(function(string $path)use(&$calls):array{
    parse_str(parse_url($path,PHP_URL_QUERY)??'',$query);$calls[]=$query;
    $page=$query['pageToken']??'';
    $offset=$page===''?0:($page==='opaque/+ =two'?500:1000);
    $users=[];for($index=0;$index<($offset===1000?1:500);$index++)$users[]=['uid'=>'fixture-'.($offset+$index)];
    return ['status'=>200,'body'=>json_encode(['users'=>$users,'nextPageToken'=>$offset===0?'opaque/+ =two':($offset===500?'last-page':null)])];
},'/api/admin/users?limit=500',true);
live_check($result['complete']&&$result['pages']===3&&count($result['data']['users'])===1001,'All opaque-token user pages are compared.');
live_check($calls[1]['pageToken']==='opaque/+ =two'&&$calls[2]['pageToken']==='last-page','Opaque page tokens survive URL encoding unchanged.');
$result=parity_fetch_resource(fn()=>['status'=>200,'body'=>json_encode(['users'=>[['uid'=>'fixture']],'nextPageToken'=>'again'])],'/api/admin/users?limit=500',true);
live_check(!$result['complete']&&$result['pages']===2,'A repeated page token cannot report a complete list.');
$attempts=0;
$result=parity_fetch_resource(function()use(&$attempts):array{return $attempts++===0?['status'=>200,'body'=>json_encode(['users'=>[['uid'=>'fixture']],'nextPageToken'=>'next'])]:['status'=>503,'body'=>'{}'];},'/api/admin/users?limit=500',true);
live_check(!$result['complete']&&$result['status']===503,'Failure after the first page does not certify a partial list.');
$result=parity_fetch_resource(fn()=>['status'=>200,'body'=>'{"users":[{"email":"fixture@example.test"}]}'],'/api/admin/users?limit=500',true);
live_check(!$result['complete'],'A malformed user row is not silently discarded.');
live_check(parity_file_path(['path'=>'current','storagePath'=>'legacy','url'=>'expired'])==='current','Canonical path takes precedence over legacy metadata.');
live_check(parity_file_path(['storagePath'=>'legacy','filename'=>'fixture'])==='legacy','Legacy storagePath is sampled.');
live_check(parity_file_path(['downloadUrl'=>'https://example.test/fixture'])==='https://example.test/fixture','Legacy downloadUrl is sampled.');
$files=parity_attachment_candidates([['documents'=>[['storagePath'=>'doc']], 'photos'=>['photo'], 'issuePhotos'=>['old-issue'], 'issueReports'=>[['photos'=>['new-issue']]]]],'envios_filial_1');
live_check(count($files)===4,'Shipment and both occurrence formats supply attachment samples.');
$selected=parity_pick_attachments(array_merge([['path'=>'other-doc','kind'=>'documento_cadastrado']],$files),3);
live_check(count($selected)===3&&in_array('foto_ocorrencia',array_column($selected,'kind'),true),'Three samples cover documents, shipment photos and occurrences when available.');
echo json_encode(['ok'=>true,'checks'=>$checks,'productionRequests'=>0,'verified'=>['numeric JSON equivalence without type coercion','volatile signatures versus persisted URL metadata','complete opaque pagination','legacy and occurrence attachment coverage']],JSON_PRETTY_PRINT).PHP_EOL;
