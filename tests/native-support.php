<?php
declare(strict_types=1);
require_once __DIR__.'/../public_html/_app/bootstrap.php';
require_once __DIR__.'/../public_html/_app/firebase.php';
foreach(glob(__DIR__.'/../public_html/_app/api/*.php') as $module)require_once $module;

class MemoryDb {
    public array $records=[];
    private static function merge(array $before,array $data):array {foreach($data as $key=>$value){$before[$key]=is_array($value)&&$value&&!array_is_list($value)&&is_array($before[$key]??null)&&!array_is_list($before[$key])?self::merge($before[$key],$value):$value;}return $before;}
    private static function field(array $data,string $path):mixed {foreach(explode('.',$path) as $key){if(!is_array($data)||!array_key_exists($key,$data))return null;$data=$data[$key];}return $data;}
    public function get(string $path):?array{return isset($this->records[$path])?['id'=>basename($path)]+$this->records[$path]:null;}
    public function getAll(array $paths):array{return array_map([$this,'get'],$paths);}
    public function list(string $collection,array $filters=[],?string $orderBy=null,string $direction='ASCENDING',int $limit=500):array {
        $items=[];$prefix=$collection.'/';foreach($this->records as $path=>$data){if(!str_starts_with($path,$prefix)||str_contains(substr($path,strlen($prefix)),'/'))continue;
            $ok=true;foreach($filters as [$field,$op,$value]){$actual=self::field($data,$field);$ok=$ok&&($actual!==null||$op==='==')&&match($op){'=='=>$actual==$value,'!='=>$actual!=$value,'>'=>$actual>$value,'>='=>$actual>=$value,'<'=>$actual<$value,'<='=>$actual<=$value,'in'=>in_array($actual,$value,true),'array-contains'=>is_array($actual)&&in_array($value,$actual,true),default=>throw new RuntimeException('unsupported filter '.$op)};}if($ok)$items[]=['id'=>basename($path)]+$data;
        }
        if($orderBy)usort($items,fn($a,$b)=>(self::field($a,$orderBy)<=>self::field($b,$orderBy))*(in_array(strtoupper($direction),['DESC','DESCENDING'],true)?-1:1));
        return $limit>0?array_slice($items,0,$limit):$items;
    }
    public function create(string $collection,array $data,?string $id=null):array{$id??=bin2hex(random_bytes(8));$path=$collection.'/'.$id;if(isset($this->records[$path]))throw new ApiError('ALREADY_EXISTS',409);return $this->set($path,$data,false);}
    public function set(string $path,array $data,bool $merge=true):array{$this->records[$path]=$merge?self::merge($this->records[$path]??[],$data):$data;return ['id'=>basename($path)]+$this->records[$path];}
    public function delete(string $path):void{unset($this->records[$path]);}
    public function batch(array $ops):void{$this->transaction(function()use($ops){foreach($ops as $op){if($op['type']==='delete')$this->delete($op['path']);elseif($op['type']==='create'){if(isset($this->records[$op['path']]))throw new ApiError('ALREADY_EXISTS',409);$this->set($op['path'],$op['data'],false);}else $this->set($op['path'],$op['data'],$op['merge']??true);}});}
    public function transaction(callable $callback):mixed{$before=$this->records;try{return $callback($this);}catch(Throwable $error){$this->records=$before;throw $error;}}
    public function increment(string $path,array $deltas,array $baseFields=[]):array{$this->set($path,$baseFields);foreach($deltas as $field=>$delta){$parts=explode('.',$field);$target=&$this->records[$path];foreach($parts as $index=>$part){if(!array_key_exists($part,$target))$target[$part]=$index===count($parts)-1?0:[];$target=&$target[$part];}$target+=$delta;unset($target);}return $this->get($path);}
}
class MemoryAuth {
    public array $users=[];
    public function __construct(){foreach(['admin','seller','client'] as $role)$this->users['test-'.$role]=['uid'=>'test-'.$role,'email'=>$role.'@example.test','displayName'=>ucfirst($role).' fixture','disabled'=>false,'customClaims'=>['role'=>$role],'metadata'=>['creationTime'=>'2026-01-01T00:00:00Z','lastSignInTime'=>'2026-01-01T00:00:00Z']];}
    public function getUser(string $uid):array{if(!isset($this->users[$uid]))throw new ApiError('auth/user-not-found',404);return $this->users[$uid];}
    public function getUserByEmail(string $email):array{foreach($this->users as $user)if(strtolower($user['email'])===strtolower($email))return $user;throw new ApiError('auth/user-not-found',404);}
    public function listUsers(int $limit=500,?string $pageToken=null):array{$start=(int)($pageToken??0);$users=array_values($this->users);return ['users'=>array_slice($users,$start,$limit),'pageToken'=>count($users)>$start+$limit?(string)($start+$limit):null];}
    public function createUser(array $data):array{foreach($this->users as $user)if(strtolower($user['email'])===strtolower($data['email']??''))throw new ApiError('auth/email-already-exists',409);$uid=$data['uid']??bin2hex(random_bytes(8));return $this->users[$uid]=['uid'=>$uid,'customClaims'=>[],'metadata'=>['creationTime'=>gmdate('c'),'lastSignInTime'=>'']]+$data;}
    public function updateUser(string $uid,array $data):array{return $this->users[$uid]=array_replace($this->getUser($uid),$data);}
    public function deleteUser(string $uid):void{unset($this->users[$uid]);}
    public function setClaims(string $uid,array $claims):void{$this->getUser($uid);$this->users[$uid]['customClaims']=$claims;}
    public function generatePasswordResetLink(string $email,?string $continueUrl=null):string{return 'https://example.test/reset?email='.rawurlencode($email);}
}
class MemoryStorage {
    public array $files=[];
    public array $deleted=[];
    public function signedUrl(string $path,string $action='read',string $contentType='',int $expiresSeconds=3600):string{return 'https://example.test/storage/'.rawurlencode($path).'?action='.$action.'&expires='.$expiresSeconds;}
    public function upload(string $path,string $raw,string $contentType='application/octet-stream'):array{$this->files[$path]=['raw'=>$raw,'contentType'=>$contentType];return ['path'=>$path,'size'=>strlen($raw)];}
    public function delete(string $path):void{$this->deleted[]=$path;unset($this->files[$path]);}
}
class FakeContext extends ApiContext {
    public function requireAuth():void{if(!$this->user)throw new ApiError('Missing auth token',401);}
}
function test_context(string $method,string $path,array $body=[],array $query=[],?string $role='admin'):FakeContext {
    global $config;
    $ctx=new FakeContext($path,$method,$query,$body,'',$config);
    $ctx->db=new MemoryDb();$ctx->auth=new MemoryAuth();$ctx->storage=new MemoryStorage();
    $ctx->user=$role?['uid'=>'test-'.$role,'email'=>$role.'@example.test','role'=>$role]:null;
    return $ctx;
}
function native_test_dispatch(ApiContext $ctx):array {
    try{foreach(['admin','invites','registration','catalog','documents','uploads','analytics','clients','shipments','statuses'] as $module){$handler='api_'.$module;if(function_exists($handler)&&$handler($ctx))break;}return ['status'=>404,'data'=>[]];}
    catch(ApiResponse $response){return ['status'=>$response->status,'data'=>$response->data];}
    catch(ApiError $error){return ['status'=>$error->status,'data'=>['message'=>$error->getMessage()]];}
}
function test_check(bool $condition,string $message):void{if(!$condition)throw new RuntimeException($message);}
