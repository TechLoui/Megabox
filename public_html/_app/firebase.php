<?php
declare(strict_types=1);

class ApiError extends RuntimeException {
    public function __construct(string $message, public int $status = 400, public array $details = []) { parent::__construct($message); }
}
class ApiResponse extends RuntimeException {
    public function __construct(public array $data, public int $status = 200) { parent::__construct('API response'); }
}
function api_normalize(mixed $value): mixed {
    if ($value instanceof DateTimeInterface) return DateTimeImmutable::createFromInterface($value)->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s.v\Z');
    if (is_array($value)) return array_map('api_normalize', $value);
    return $value;
}

/** Firebase administration over HTTPS: no gRPC, Composer or Node runtime required. */
class GoogleServiceClient {
    public ?Closure $transport;
    private ?array $token = null;
    public function __construct(public array $config, ?callable $transport = null) { $this->transport = $transport ? Closure::fromCallable($transport) : null; }
    public function http(string $url, string $method = 'GET', mixed $body = null, array $headers = []): array {
        $encoded = is_array($body) || is_object($body) ? json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) : $body;
        $response = $this->transport ? ($this->transport)($url, $method, $encoded, $headers) : remote_request($url, $method, $encoded, $headers);
        $response['data'] = json_decode($response['body'] ?? '', true);
        return $response;
    }
    public static function b64(string $value): string { return rtrim(strtr(base64_encode($value), '+/', '-_'), '='); }
    public function signedJwt(array $claims): string {
        $input = self::b64('{"alg":"RS256","typ":"JWT"}') . '.' . self::b64(json_encode($claims, JSON_UNESCAPED_SLASHES));
        if (!openssl_sign($input, $signature, $this->config['firebase_private_key'], OPENSSL_ALGO_SHA256)) throw new ApiError('A chave privada Firebase não pôde ser utilizada.', 503);
        return $input . '.' . self::b64($signature);
    }
    public function accessToken(): string {
        if ($this->token && $this->token['expires_at'] > time() + 90) return $this->token['access_token'];
        $cache = $this->config['storage_path'] . '/google-' . hash('sha256', $this->config['firebase_client_email'] . $this->config['firebase_private_key']) . '.json';
        $saved = is_file($cache) ? json_decode(file_get_contents($cache), true) : null;
        if (is_array($saved) && ($saved['expires_at'] ?? 0) > time() + 90) { $this->token = $saved; return $saved['access_token']; }
        $now = time();
        $jwt = $this->signedJwt(['iss' => $this->config['firebase_client_email'], 'scope' => 'https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit', 'aud' => 'https://oauth2.googleapis.com/token', 'iat' => $now, 'exp' => $now + 3600]);
        $result = $this->http('https://oauth2.googleapis.com/token', 'POST', http_build_query(['grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion' => $jwt]), ['Content-Type: application/x-www-form-urlencoded']);
        if ($result['status'] !== 200 || empty($result['data']['access_token'])) throw new ApiError('Não foi possível autenticar a conta de serviço Firebase.', 503);
        $this->token = ['access_token' => $result['data']['access_token'], 'expires_at' => $now + (int)($result['data']['expires_in'] ?? 3600)];
        if (!is_dir($this->config['storage_path'])) mkdir($this->config['storage_path'], 0700, true);
        file_put_contents($cache, json_encode($this->token), LOCK_EX); @chmod($cache, 0600);
        return $this->token['access_token'];
    }
    public function request(string $url, string $method = 'GET', mixed $body = null): array {
        $response = $this->http($url, $method, $body, ['Authorization: Bearer ' . $this->accessToken(), 'Content-Type: application/json']);
        if ($response['status'] < 200 || $response['status'] >= 300) {
            // Streaming Firestore RPCs (runQuery/batchGet) wrap failures in a
            // one-item JSON array. Preserve the real status so index fallbacks
            // and transaction retries can recognize these responses as well.
            $error = $response['data']['error'] ?? $response['data'][0]['error'] ?? [];
            $message = is_array($error) ? (string)($error['message'] ?? '') : (string)$error;
            // Google messages describe validation/index issues; never include request credentials.
            throw new ApiError($message ?: 'O serviço Firebase não concluiu a operação.', (int)$response['status'], ['code' => is_array($error) ? ($error['code'] ?? null) : null, 'google_status' => is_array($error) ? ($error['status'] ?? null) : null]);
        }
        return is_array($response['data']) ? $response['data'] : [];
    }
    public function verifyIdToken(string $jwt): array {
        $parts = explode('.', $jwt);
        if (count($parts) !== 3) throw new ApiError('Invalid auth token', 401);
        $header = json_decode(base64_decode(strtr($parts[0], '-_', '+/')), true);
        $claims = json_decode(base64_decode(strtr($parts[1], '-_', '+/')), true);
        $project = $this->config['firebase_project_id'];
        if (!is_array($header) || !is_array($claims) || ($header['alg'] ?? '') !== 'RS256' || empty($header['kid']) || ($claims['aud'] ?? '') !== $project || ($claims['iss'] ?? '') !== 'https://securetoken.google.com/' . $project || !is_string($claims['sub'] ?? null) || $claims['sub'] === '' || strlen($claims['sub']) > 128 || ($claims['exp'] ?? 0) <= time() || ($claims['iat'] ?? PHP_INT_MAX) > time() + 30 || ($claims['auth_time'] ?? PHP_INT_MAX) > time() + 30) throw new ApiError('Invalid auth token', 401);
        $cache = $this->config['storage_path'] . '/firebase-public-keys.json';
        $saved = is_file($cache) ? json_decode(file_get_contents($cache), true) : null;
        if (!$saved || ($saved['expires_at'] ?? 0) <= time()) {
            $response = $this->http('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com');
            if ($response['status'] !== 200 || !is_array($response['data'])) throw new ApiError('Não foi possível verificar a autenticação.', 503);
            $saved = ['keys' => $response['data'], 'expires_at' => time() + 300];
            if (!is_dir($this->config['storage_path'])) mkdir($this->config['storage_path'], 0700, true);
            file_put_contents($cache, json_encode($saved), LOCK_EX);
        }
        $certificate = $saved['keys'][$header['kid']] ?? '';
        if ($certificate === '' || openssl_verify($parts[0] . '.' . $parts[1], base64_decode(strtr($parts[2], '-_', '+/')), $certificate, OPENSSL_ALGO_SHA256) !== 1) throw new ApiError('Invalid auth token', 401);
        $rawRole = $claims['role'] ?? 'unknown';
        return ['uid' => $claims['sub'], 'email' => $claims['email'] ?? null, 'role' => $rawRole === 'partner' ? 'client' : (in_array($rawRole, ['admin','seller','client'], true) ? $rawRole : 'unknown')];
    }
}

class FirestoreRest {
    private string $base;
    private ?string $transactionId = null;
    private array $pending = [];
    public function __construct(private GoogleServiceClient $client) { $this->base = 'https://firestore.googleapis.com/v1/projects/' . rawurlencode($client->config['firebase_project_id']) . '/databases/(default)/documents'; }
    public static function value(mixed $value): array {
        if ($value instanceof DateTimeInterface) return ['timestampValue' => api_normalize($value)];
        if ($value === null) return ['nullValue' => null];
        if (is_bool($value)) return ['booleanValue' => $value];
        if (is_int($value)) return ['integerValue' => (string)$value];
        if (is_float($value)) return ['doubleValue' => $value];
        if (is_string($value)) return ['stringValue' => $value];
        if (is_object($value)) return ['mapValue' => ['fields' => self::fields((array)$value) ?: (object)[]]];
        if (is_array($value) && array_is_list($value)) return ['arrayValue' => ['values' => array_map([self::class,'value'], $value)]];
        if (is_array($value)) return ['mapValue' => ['fields' => self::fields($value)]];
        throw new ApiError('Tipo de campo inválido.', 422);
    }
    public static function fields(array $data): array { $result=[]; foreach ($data as $key=>$value) $result[(string)$key]=self::value($value); return $result; }
    public static function decode(array $value): mixed {
        if (isset($value['integerValue'])) return (int)$value['integerValue'];
        if (isset($value['doubleValue'])) return (float)$value['doubleValue'];
        if (isset($value['booleanValue'])) return (bool)$value['booleanValue'];
        if (isset($value['timestampValue'])) return new DateTimeImmutable($value['timestampValue']);
        if (isset($value['stringValue'])) return $value['stringValue'];
        if (isset($value['arrayValue'])) return array_map([self::class,'decode'], $value['arrayValue']['values'] ?? []);
        if (isset($value['mapValue'])) { $map=[]; foreach($value['mapValue']['fields'] ?? [] as $key=>$field) $map[$key]=self::decode($field); return $map; }
        if (isset($value['referenceValue'])) return $value['referenceValue'];
        return null;
    }
    private function document(array $doc): array { $data=[]; foreach($doc['fields'] ?? [] as $key=>$value) $data[$key]=self::decode($value); return ['id'=>basename($doc['name'] ?? '')] + $data; }
    private function validPath(string $path):void { foreach(explode('/',$path) as $part)if($part===''||$part==='.'||$part==='..'||str_contains($part,"\0"))throw new ApiError('Identificador de registro inválido.',422); }
    private function url(string $path): string { $this->validPath($path);return $this->base . '/' . implode('/',array_map('rawurlencode',explode('/',$path))); }
    private function name(string $path): string { $this->validPath($path);return substr($this->base,strlen('https://firestore.googleapis.com/v1/')) . '/' . $path; }
    public function get(string $path): ?array {
        try { return $this->document($this->client->request($this->url($path) . ($this->transactionId ? '?transaction=' . rawurlencode($this->transactionId) : ''))); }
        catch (ApiError $error) { if ($error->status===404) return null; throw $error; }
    }
    public function getAll(array $paths):array {
        if(!$paths)return [];
        $payload=['documents'=>array_map(fn($path)=>$this->name($path),$paths)];if($this->transactionId)$payload['transaction']=$this->transactionId;
        $rows=$this->client->request($this->base.':batchGet','POST',$payload);$found=[];
        foreach($rows as $row)if(isset($row['found']))$found[$row['found']['name']]=$this->document($row['found']);
        return array_map(fn($path)=>$found[$this->name($path)]??null,$paths);
    }
    public function list(string $collection, array $filters=[], ?string $orderBy=null, string $direction='ASCENDING', int $limit=500): array {
        $parts=explode('/',$collection);$id=array_pop($parts);$parent=implode('/',$parts);
        $query=['from'=>[['collectionId'=>$id]]];
        $ops=['=='=>'EQUAL','!='=>'NOT_EQUAL','>'=>'GREATER_THAN','>='=>'GREATER_THAN_OR_EQUAL','<'=>'LESS_THAN','<='=>'LESS_THAN_OR_EQUAL','in'=>'IN','not-in'=>'NOT_IN','array-contains'=>'ARRAY_CONTAINS','array-contains-any'=>'ARRAY_CONTAINS_ANY'];
        $conditions=[];foreach($filters as [$field,$op,$value]) $conditions[]=['fieldFilter'=>['field'=>['fieldPath'=>$field],'op'=>$ops[$op]??'EQUAL','value'=>self::value($value)]];
        if($conditions) $query['where']=count($conditions)===1?$conditions[0]:['compositeFilter'=>['op'=>'AND','filters'=>$conditions]];
        if($orderBy) $query['orderBy']=[['field'=>['fieldPath'=>$orderBy],'direction'=>in_array(strtoupper($direction),['DESC','DESCENDING'],true)?'DESCENDING':'ASCENDING']];
        if($limit>0) $query['limit']=$limit;
        $payload=['structuredQuery'=>$query];if($this->transactionId)$payload['transaction']=$this->transactionId;
        $rows=$this->client->request(($parent?$this->url($parent):$this->base).':runQuery','POST',$payload);
        $items=[];foreach($rows as $row)if(isset($row['document']))$items[]=$this->document($row['document']);return $items;
    }
    private static function fieldName(string $key): string { return preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/',$key)?$key:'`'.str_replace(['\\','`'],['\\\\','\\`'],$key).'`'; }
    private static function masks(array $data,string $prefix=''):array {
        $result=[];foreach($data as $key=>$value){$field=$prefix.self::fieldName((string)$key);if(is_array($value)&&$value&&!array_is_list($value))$result=array_merge($result,self::masks($value,$field.'.'));else$result[]=$field;}return $result;
    }
    private function write(string $path,array $data,bool $merge=true,bool $create=false):array {
        $write=['update'=>['name'=>$this->name($path),'fields'=>self::fields($data) ?: (object)[]]];
        if($merge)$write['updateMask']=['fieldPaths'=>self::masks($data)];
        if($create)$write['currentDocument']=['exists'=>false];return $write;
    }
    private function commit(array $writes):void {
        if($this->transactionId){$this->pending=array_merge($this->pending,$writes);return;}
        foreach(array_chunk($writes,450) as $chunk)$this->client->request($this->base.':commit','POST',['writes'=>$chunk]);
    }
    public function create(string $collection,array $data,?string $id=null):array { $id??=bin2hex(random_bytes(10));$this->commit([$this->write($collection.'/'.$id,$data,false,true)]);return ['id'=>$id]+$data; }
    public function set(string $path,array $data,bool $merge=true):array { $this->commit([$this->write($path,$data,$merge)]);return ['id'=>basename($path)]+$data; }
    public function delete(string $path):void { $this->commit([['delete'=>$this->name($path)]]); }
    public function batch(array $operations):void { $writes=[];foreach($operations as $op)$writes[]=$op['type']==='delete'?['delete'=>$this->name($op['path'])]:$this->write($op['path'],$op['data'],$op['merge']??true,$op['type']==='create');$this->commit($writes); }
    public function increment(string $path,array $deltas,array $baseFields=[]):array {
        $write=$this->write($path,$baseFields,true);$write['updateTransforms']=[];
        foreach($deltas as $field=>$amount)$write['updateTransforms'][]=['fieldPath'=>implode('.',array_map([self::class,'fieldName'],explode('.',$field))),'increment'=>self::value($amount)];
        $this->commit([$write]);return ['id'=>basename($path)]+$baseFields;
    }
    public function transaction(callable $callback):mixed {
        if($this->transactionId) return $callback($this);
        for($attempt=0;$attempt<3;$attempt++) {
            $transaction=$this->client->request($this->base.':beginTransaction','POST',['options'=>['readWrite'=>(object)[]]]);
            $this->transactionId=$transaction['transaction'];$this->pending=[];
            try{$result=$callback($this);$this->client->request($this->base.':commit','POST',['transaction'=>$this->transactionId,'writes'=>$this->pending]);return $result;}
            catch(Throwable $error){
                try{$this->client->request($this->base.':rollback','POST',['transaction'=>$this->transactionId]);}catch(Throwable){}
                if(!($error instanceof ApiError)||($error->details['google_status']??'')!=='ABORTED'||$attempt===2)throw $error;
            } finally{$this->transactionId=null;$this->pending=[];}
            usleep(50000*($attempt+1));
        }
        throw new ApiError('A operação concorrente não pôde ser concluída.',409);
    }
}

class FirebaseAuthRest {
    private string $base;
    public function __construct(private GoogleServiceClient $client) { $this->base='https://identitytoolkit.googleapis.com/v1/projects/'.rawurlencode($client->config['firebase_project_id']).'/accounts'; }
    private function normalize(array $user):array { $user['uid']=$user['localId']??$user['uid']??'';$user['disabled']=(bool)($user['disabled']??false);$user['customClaims']=json_decode($user['customAttributes']??'{}',true)?:[];$user['metadata']=['creationTime'=>isset($user['createdAt'])?gmdate('D, d M Y H:i:s \\G\\M\\T',(int)($user['createdAt']/1000)):'','lastSignInTime'=>isset($user['lastLoginAt'])?gmdate('D, d M Y H:i:s \\G\\M\\T',(int)($user['lastLoginAt']/1000)):''];return $user; }
    public function getUser(string $uid):array { $data=$this->client->request($this->base.':lookup','POST',['localId'=>[$uid]]);if(empty($data['users']))throw new ApiError('auth/user-not-found',404);return $this->normalize($data['users'][0]); }
    public function getUserByEmail(string $email):array { $data=$this->client->request($this->base.':lookup','POST',['email'=>[$email]]);if(empty($data['users']))throw new ApiError('auth/user-not-found',404);return $this->normalize($data['users'][0]); }
    public function listUsers(int $limit=500,?string $pageToken=null):array { $query=['maxResults'=>min(1000,max(1,$limit))];if($pageToken)$query['nextPageToken']=$pageToken;$data=$this->client->request($this->base.':batchGet?'.http_build_query($query));return ['users'=>array_map([$this,'normalize'],$data['users']??[]),'pageToken'=>$data['nextPageToken']??null]; }
    public function createUser(array $data):array {
        $payload=array_intersect_key($data,array_flip(['email','password','displayName','emailVerified','phoneNumber','photoUrl']));
        if(isset($data['uid']))$payload['localId']=$data['uid'];if(isset($data['disabled']))$payload['disabled']=$data['disabled'];
        $created=$this->client->request($this->base,'POST',$payload);return $this->getUser($created['localId']);
    }
    public function updateUser(string $uid,array $data):array { $payload=array_intersect_key($data,array_flip(['email','password','displayName','emailVerified','phoneNumber','photoUrl']));$payload['localId']=$uid;if(array_key_exists('disabled',$data))$payload['disableUser']=(bool)$data['disabled'];$this->client->request($this->base.':update','POST',$payload);return $this->getUser($uid); }
    public function deleteUser(string $uid):void { $this->client->request($this->base.':delete','POST',['localId'=>$uid]); }
    public function setClaims(string $uid,array $claims):void { $this->client->request($this->base.':update','POST',['localId'=>$uid,'customAttributes'=>json_encode((object)$claims)]); }
    public function generatePasswordResetLink(string $email,?string $continueUrl=null):string { $data=['requestType'=>'PASSWORD_RESET','email'=>$email,'returnOobLink'=>true];if($continueUrl)$data['continueUrl']=$continueUrl;$result=$this->client->request($this->base.':sendOobCode','POST',$data);if(empty($result['oobLink']))throw new ApiError('Não foi possível gerar o link de recuperação.',502);return $result['oobLink']; }
}

class FirebaseStorageRest {
    public function __construct(private GoogleServiceClient $client){}
    public function signedUrl(string $path,string $action='read',string $contentType='',int $expiresSeconds=3600):string {
        $email=$this->client->config['firebase_client_email'];$date=gmdate('Ymd');$stamp=gmdate('Ymd\THis\Z');$scope=$date.'/auto/storage/goog4_request';
        $uri='/'.rawurlencode($this->client->config['firebase_storage_bucket']).'/'.implode('/',array_map('rawurlencode',explode('/',$path)));
        $headers=($action==='write' && $contentType!=='')?'content-type:'.trim($contentType)."\n".'host:storage.googleapis.com'."\n":'host:storage.googleapis.com'."\n";
        $signedHeaders=($action==='write' && $contentType!=='')?'content-type;host':'host';
        $query=['X-Goog-Algorithm'=>'GOOG4-RSA-SHA256','X-Goog-Credential'=>$email.'/'.$scope,'X-Goog-Date'=>$stamp,'X-Goog-Expires'=>min(604800,max(1,$expiresSeconds)),'X-Goog-SignedHeaders'=>$signedHeaders];
        ksort($query);$queryString=http_build_query($query,'','&',PHP_QUERY_RFC3986);
        $canonical=($action==='read'?'GET':'PUT')."\n".$uri."\n".$queryString."\n".$headers."\n".$signedHeaders."\nUNSIGNED-PAYLOAD";
        $input="GOOG4-RSA-SHA256\n".$stamp."\n".$scope."\n".hash('sha256',$canonical);
        if(!openssl_sign($input,$signature,$this->client->config['firebase_private_key'],OPENSSL_ALGO_SHA256))throw new ApiError('Não foi possível assinar o arquivo.',503);
        return 'https://storage.googleapis.com'.$uri.'?'.$queryString.'&X-Goog-Signature='.bin2hex($signature);
    }
    public function upload(string $path,string $raw,string $contentType='application/octet-stream'):array {
        $url='https://storage.googleapis.com/upload/storage/v1/b/'.rawurlencode($this->client->config['firebase_storage_bucket']).'/o?uploadType=media&name='.rawurlencode($path);
        $response=$this->client->http($url,'POST',$raw,['Authorization: Bearer '.$this->client->accessToken(),'Content-Type: '.$contentType]);
        if($response['status']<200||$response['status']>=300)throw new ApiError('Não foi possível enviar o arquivo.',502);return ['path'=>$path,'size'=>strlen($raw)];
    }
    public function delete(string $path):void { try{$this->client->request('https://storage.googleapis.com/storage/v1/b/'.rawurlencode($this->client->config['firebase_storage_bucket']).'/o/'.rawurlencode($path),'DELETE');}catch(ApiError $error){if($error->status!==404)throw $error;} }
}

class ApiContext {
    public ?array $user=null;
    public mixed $db;
    public mixed $auth;
    public mixed $storage;
    private bool $verified=false;
    public function __construct(public string $path,public string $method,public array $query,public array $body,private string $bearer,public array $config,private ?GoogleServiceClient $client=null) {
        $this->client??=new GoogleServiceClient($config);$this->db=new FirestoreRest($this->client);$this->auth=new FirebaseAuthRest($this->client);$this->storage=new FirebaseStorageRest($this->client);
    }
    public function requireAuth():void { if($this->verified)return;if(!str_starts_with($this->bearer,'Bearer '))throw new ApiError('Missing auth token',401);$this->user=$this->client->verifyIdToken(substr($this->bearer,7));$this->verified=true; }
    public function requireRole(array $roles):void { $this->requireAuth();if(!in_array($this->user['role'],$roles,true))throw new ApiError('Forbidden',403); }
    public function json(array $data,int $status=200):never { throw new ApiResponse(api_normalize($data),$status); }
    public function now():string { return gmdate('Y-m-d\TH:i:s').'.'.str_pad((string)((int)(microtime(true)*1000)%1000),3,'0',STR_PAD_LEFT).'Z'; }
    public function id():string { return bin2hex(random_bytes(10)); }
}
