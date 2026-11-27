<?php
declare(strict_types=1);
require_once __DIR__.'/native-support.php';
$key=openssl_pkey_new(['config'=>__DIR__.'/openssl.cnf','private_key_bits'=>2048,'private_key_type'=>OPENSSL_KEYTYPE_RSA]);
test_check($key!==false,'Generate fixture RSA key');openssl_pkey_export($key,$private,null,['config'=>__DIR__.'/openssl.cnf']);
$public=openssl_pkey_get_details($key)['key'];
$directory=__DIR__.'/../.runtime/adapter-'.getmypid();if(!is_dir($directory))mkdir($directory,0700,true);
$fixtureConfig=$config+[];$fixtureConfig['firebase_private_key']=$private;$fixtureConfig['firebase_client_email']='fixture@example.test';$fixtureConfig['firebase_project_id']='fixture-project';$fixtureConfig['firebase_storage_bucket']='fixture-bucket';$fixtureConfig['storage_path']=$directory;
$calls=[];$checks=0;$abortNextCommit=false;
function adapter_check(bool $value,string $message):void{global $checks;test_check($value,$message);$checks++;}
$transport=function(string $url,string $method,?string $body,array $headers)use(&$calls,$public,$key,&$abortNextCommit):array{
    $data=$body!==null?json_decode($body,true):null;$calls[]=compact('url','method','body','headers','data');
    $reply=static fn(mixed $payload,int $status=200):array=>['status'=>$status,'body'=>json_encode($payload)];
    if($url==='https://oauth2.googleapis.com/token'){
        parse_str($body,$params);$parts=explode('.',$params['assertion']);$claims=json_decode(base64_decode(strtr($parts[1],'-_','+/')),true);
        adapter_check($claims['aud']==='https://oauth2.googleapis.com/token','OAuth audience');
        adapter_check(openssl_verify($parts[0].'.'.$parts[1],base64_decode(strtr($parts[2],'-_','+/')),$public,OPENSSL_ALGO_SHA256)===1,'OAuth RSA signature');
        return $reply(['access_token'=>'fixture-access-token','expires_in'=>3600]);
    }
    if(str_contains($url,'/robot/v1/metadata/x509/'))return $reply(['fixture-key'=>$public]);
    if(str_contains($url,'firestore.googleapis.com')){
        $base='projects/fixture-project/databases/(default)/documents/';
        if(str_contains($url,':beginTransaction'))return $reply(['transaction'=>'fixture-transaction']);
        if(str_contains($url,':commit')&&$abortNextCommit){$abortNextCommit=false;return $reply(['error'=>['code'=>409,'status'=>'ABORTED','message'=>'Concurrent change']],409);}
        if(str_contains($url,':commit')||str_contains($url,':rollback'))return $reply(['writeResults'=>[]]);
        if(str_contains($url,':batchGet'))return $reply([['found'=>['name'=>$base.'catalog/b','fields'=>['name'=>['stringValue'=>'B']]]],['missing'=>$base.'catalog/missing'],['found'=>['name'=>$base.'catalog/a','fields'=>['name'=>['stringValue'=>'A']]]]]);
        if(str_contains($url,':runQuery'))return $reply([['document'=>['name'=>$base.'catalog/a','fields'=>['name'=>['stringValue'=>'A']]]]]);
        if(str_contains($url,'/missing'))return $reply(['error'=>['code'=>404,'message'=>'NOT_FOUND']],404);
        if(str_contains($url,'literal%252Fname'))return $reply(['name'=>$base.'catalog/literal%2Fname','fields'=>[]]);
        return $reply(['name'=>$base.'catalog/a','fields'=>['count'=>['integerValue'=>'2'],'active'=>['booleanValue'=>false],'empty'=>['arrayValue'=>[]],'purgeAt'=>['timestampValue'=>'2026-01-02T03:04:05Z']]]);
    }
    if(str_contains($url,'identitytoolkit.googleapis.com')){
        $user=['localId'=>'fixture-user','email'=>'fixture@example.test','customAttributes'=>'{"role":"admin"}','createdAt'=>'1767225600000','lastLoginAt'=>'1767225600000'];
        if(str_contains($url,':lookup'))return $reply(['users'=>[$user]]);
        if(str_contains($url,':batchGet'))return $reply(['users'=>[$user],'nextPageToken'=>'next-fixture']);
        if($url==='https://identitytoolkit.googleapis.com/v1/projects/fixture-project/accounts'&&$method==='POST')return $reply(['localId'=>'fixture-user']);
        if(str_contains($url,':sendOobCode'))return $reply(['oobLink'=>'https://example.test/reset']);
        return $reply([]);
    }
    if(str_contains($url,'storage.googleapis.com'))return $reply(['size'=>'3']);
    throw new RuntimeException('Unexpected fixture URL '.$url);
};
try{
    $client=new GoogleServiceClient($fixtureConfig,$transport);$db=new FirestoreRest($client);
    $claims=['aud'=>'fixture-project','iss'=>'https://securetoken.google.com/fixture-project','sub'=>'fixture-user','email'=>'fixture@example.test','role'=>'partner','iat'=>time()-1,'auth_time'=>time()-1,'exp'=>time()+300];
    $jwt=function(array $payload,string $algorithm='RS256')use($key):string{$input=GoogleServiceClient::b64(json_encode(['alg'=>$algorithm,'kid'=>'fixture-key'])).'.'.GoogleServiceClient::b64(json_encode($payload));openssl_sign($input,$signature,$key,OPENSSL_ALGO_SHA256);return $input.'.'.GoogleServiceClient::b64($signature);};
    adapter_check($client->verifyIdToken($jwt($claims))['role']==='client','Legacy partner normalized');
    $keyRequests=count(array_filter($calls,fn($call)=>str_contains($call['url'],'/robot/')));$unknown=explode('.',$jwt($claims));$unknown[0]=GoogleServiceClient::b64(json_encode(['alg'=>'RS256','kid'=>'unknown-key']));
    try{$client->verifyIdToken(implode('.',$unknown));throw new RuntimeException('Unknown kid accepted');}catch(ApiError $error){adapter_check($error->status===401&&count(array_filter($calls,fn($call)=>str_contains($call['url'],'/robot/')))===$keyRequests,'Unknown kid rejected without fetching fresh keys');}
    foreach([array_replace($claims,['aud'=>'other']),array_replace($claims,['exp'=>time()-1]),array_replace($claims,['sub'=>'']),array_replace($claims,['iss'=>'untrusted'])] as $bad){try{$client->verifyIdToken($jwt($bad));throw new RuntimeException('Invalid token accepted');}catch(ApiError $error){adapter_check($error->status===401,'Invalid JWT rejected');}}
    try{$client->verifyIdToken($jwt($claims,'none'));throw new RuntimeException('none alg accepted');}catch(ApiError $error){adapter_check($error->status===401,'JWT algorithm enforced');}
    $tampered=$jwt($claims);$parts=explode('.',$tampered);$signature=base64_decode(strtr($parts[2],'-_','+/'));$signature[0]=chr(ord($signature[0])^1);$parts[2]=GoogleServiceClient::b64($signature);
    try{$client->verifyIdToken(implode('.',$parts));throw new RuntimeException('Tampered signature accepted');}catch(ApiError $error){adapter_check($error->status===401,'Tampered signature rejected');}
    $doc=$db->get('catalog/a');adapter_check($doc['count']===2&&$doc['active']===false&&$doc['empty']===[],'Firestore typed decoding');adapter_check($doc['purgeAt'] instanceof DateTimeImmutable,'Timestamp decoded');adapter_check($db->get('catalog/missing')===null,'Missing document');
    adapter_check($db->get('catalog/literal%2Fname')['id']==='literal%2Fname','Literal percent document ID preserved');
    try{$db->get('clients/../admins/target');throw new RuntimeException('Traversal accepted');}catch(ApiError $error){adapter_check($error->status===422,'Invalid document path rejected');}
    $db->set('catalog/a',['materials'=>[],'settings'=>['visible'=>true],'purgeAt'=>new DateTimeImmutable('2026-01-02T00:00:00Z')],true);
    $write=end($calls)['data']['writes'][0];adapter_check($write['update']['fields']['materials']['arrayValue']['values']===[],'Empty array encoded');adapter_check(in_array('settings.visible',$write['updateMask']['fieldPaths'],true),'Nested merge mask');adapter_check(isset($write['update']['fields']['purgeAt']['timestampValue']),'Timestamp encoded');
    $db->create('catalog',['name'=>'Created'],'fixture-new');$write=end($calls)['data']['writes'][0];adapter_check($write['currentDocument']['exists']===false,'Create precondition');
    $db->increment('analytics_heatmap_bins/test',['hits'=>1,'counts.0_0'=>1],['day'=>'2026-01-01']);$write=end($calls)['data']['writes'][0];adapter_check($write['updateTransforms'][1]['fieldPath']==='counts.`0_0`','Numeric field path escaped');
    $db->list('clients/account/branches',[['status','==','Ativo'],['sellerId','in',['a','b']]],'createdAt','DESCENDING',0);$query=end($calls)['data']['structuredQuery'];adapter_check(!isset($query['limit']),'Unbounded query supported');adapter_check($query['from'][0]['collectionId']==='branches'&&$query['where']['compositeFilter']['filters'][1]['fieldFilter']['op']==='IN','Subcollection structured query');
    $many=$db->getAll(['catalog/a','catalog/missing','catalog/b']);adapter_check($many[0]['name']==='A'&&$many[1]===null&&$many[2]['name']==='B','BatchGet order and missing slots');
    $count=count($calls);$db->transaction(function($transaction){$transaction->get('catalog/a');$transaction->set('catalog/a',['name'=>'Atomic']);$transaction->create('branch_cnpj_index',['branchId'=>'a'],'unique');});
    $transactionCalls=array_slice($calls,$count);$commit=end($transactionCalls);adapter_check($commit['data']['transaction']==='fixture-transaction'&&count($commit['data']['writes'])===2,'Atomic transaction writes');adapter_check(str_contains($transactionCalls[1]['url'],'transaction=fixture-transaction'),'Transaction read token');
    try{$db->transaction(function($transaction){$transaction->set('catalog/a',['name'=>'Rejected']);throw new ApiError('Conflict',409);});}catch(ApiError){}
    adapter_check(str_contains(end($calls)['url'],':rollback'),'Transaction rollback');
    $abortNextCommit=true;$attempts=0;$db->transaction(function($transaction)use(&$attempts){$attempts++;$transaction->get('catalog/a');$transaction->set('catalog/a',['name'=>'Retry']);});adapter_check($attempts===2,'Google ABORTED transaction retried');
    $auth=new FirebaseAuthRest($client);$user=$auth->getUser('fixture-user');adapter_check($user['uid']==='fixture-user'&&$user['customClaims']['role']==='admin','Auth user mapping');adapter_check($auth->listUsers(10)['pageToken']==='next-fixture','Auth pagination');
    adapter_check($user['metadata']['creationTime']==='Thu, 01 Jan 2026 00:00:00 GMT'&&$user['metadata']['lastSignInTime']==='Thu, 01 Jan 2026 00:00:00 GMT','Auth metadata retains Firebase Admin SDK date format');
    $streamErrorClient=new GoogleServiceClient($fixtureConfig,fn()=>['status'=>400,'body'=>json_encode([['error'=>['code'=>400,'status'=>'FAILED_PRECONDITION','message'=>'The query requires an index.']]])]);
    try{$streamErrorClient->request('https://firestore.googleapis.com/v1/fixture:runQuery','POST',[]);throw new RuntimeException('Streaming error accepted');}catch(ApiError $error){adapter_check($error->status===400&&$error->details['google_status']==='FAILED_PRECONDITION'&&str_contains($error->getMessage(),'requires an index'),'Streaming Firestore errors preserve index fallback information');}
    $auth->setClaims('fixture-user',['role'=>'seller','other'=>true]);$request=end($calls);adapter_check(json_decode($request['data']['customAttributes'],true)['other']===true,'Custom claims payload');
    $auth->updateUser('fixture-user',['disabled'=>true]);$updates=array_values(array_filter($calls,fn($c)=>str_contains($c['url'],':update')));adapter_check(end($updates)['data']['disableUser']===true,'Auth disable field');
    adapter_check($auth->createUser(['email'=>'fixture@example.test','password'=>'test-only'])['uid']==='fixture-user','Auth create');adapter_check($auth->generatePasswordResetLink('fixture@example.test')==='https://example.test/reset','Password reset link');
    $storage=new FirebaseStorageRest($client);
    foreach(['read','write'] as $action){$url=$storage->signedUrl('catalog/arquivo com espaço.png',$action,'image/png',900);$parts=parse_url($url);parse_str($parts['query'],$query);$signature=hex2bin($query['X-Goog-Signature']);unset($query['X-Goog-Signature']);ksort($query);$headers=$action==='write'?"content-type:image/png\nhost:storage.googleapis.com\n":"host:storage.googleapis.com\n";$signed=$action==='write'?'content-type;host':'host';$canonical=($action==='read'?'GET':'PUT')."\n".$parts['path']."\n".http_build_query($query,'','&',PHP_QUERY_RFC3986)."\n".$headers."\n".$signed."\nUNSIGNED-PAYLOAD";$scope=substr($query['X-Goog-Credential'],strpos($query['X-Goog-Credential'],'/')+1);$input="GOOG4-RSA-SHA256\n".$query['X-Goog-Date']."\n".$scope."\n".hash('sha256',$canonical);adapter_check(openssl_verify($input,$signature,$public,OPENSSL_ALGO_SHA256)===1,'Storage V4 '.$action.' signature');adapter_check($query['X-Goog-Expires']==='900','Storage TTL '.$action);}
    adapter_check($storage->upload('fixture/file','abc','text/plain')['size']===3,'Binary storage upload');
    adapter_check(count(array_filter($calls,fn($c)=>$c['url']==='https://oauth2.googleapis.com/token'))===1,'OAuth token cached');
    echo json_encode(['ok'=>true,'checks'=>$checks,'verified'=>['RS256 JWT validation','OAuth service account signing','Firestore types/queries/atomic commits','Auth administration','Storage V4 read/write signatures']],JSON_PRETTY_PRINT).PHP_EOL;
}finally{foreach(glob($directory.'/*') as $file)unlink($file);rmdir($directory);}
