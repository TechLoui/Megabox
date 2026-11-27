<?php
declare(strict_types=1);
// Existing records only: no bootstrap, user creation, mail or business writes.
require __DIR__.'/../public_html/_app/bootstrap.php';
require __DIR__.'/live-parity-support.php';
function parity_stop(string $message): never { fwrite(STDERR,$message.PHP_EOL);exit(2); }
$origin='http://127.0.0.1:8090';$requestedRole=getenv('MEGABOX_VALIDATION_ROLE')?:null;$tokenInput=false;
foreach(array_slice($argv,1) as $argument){
    if($argument==='--token-stdin')$tokenInput=true;
    elseif(str_starts_with($argument,'--role='))$requestedRole=substr($argument,7);
    elseif(!str_starts_with($argument,'--'))$origin=rtrim($argument,'/');
    else parity_stop('Opção de validação não reconhecida.');
}
if($requestedRole!==null&&!in_array($requestedRole,['admin','seller','client'],true))parity_stop('Informe um perfil válido: admin, seller ou client.');
$parts=parse_url($origin);
if(!in_array($parts['scheme']??'',['http','https'],true)||!in_array($parts['host']??'',['127.0.0.1','localhost'],true)||isset($parts['user'])||isset($parts['pass'])||isset($parts['query'])||isset($parts['fragment'])||!in_array($parts['path']??'',['','/'],true))parity_stop('A prévia deve ser uma origem HTTP(S) local, sem credenciais ou caminho.');
$apiParts=parse_url($config['api_base_url']);
if(isset($apiParts['user'])||isset($apiParts['pass']))parity_stop('A origem da API não deve conter credenciais.');
$apiOrigin=rtrim($config['api_base_url'],'/');$sessionId=null;$csrf='';$auth=null;
function parity_read_session(string $candidate): ?array {
    global $config;
    if(!preg_match('/^[a-zA-Z0-9,-]{16,128}$/',$candidate))return null;
    if(session_status()===PHP_SESSION_ACTIVE)session_abort();
    session_save_path($config['storage_path'].'/sessions');session_name('megabox_admin');session_id($candidate);
    if(!session_start(['read_and_close'=>true,'use_cookies'=>0,'cache_limiter'=>'']))return null;
    return is_array($_SESSION['auth']??null)?['auth'=>$_SESSION['auth'],'csrf'=>$_SESSION['csrf']??'']:null;
}
if($tokenInput){
    $input=json_decode(stream_get_contents(STDIN,65536),true);$token=$input['idToken']??null;unset($input);
    if(!is_string($token)||$token==='')parity_stop('Envie JSON com idToken pelo stdin; não coloque o token em argumentos ou relatórios.');
    $segments=explode('.',$token);$claims=count($segments)===3?json_decode(base64_decode(strtr($segments[1],'-_','+/')),true):null;
    $claimRole=($claims['role']??'')==='partner'?'client':($claims['role']??null);$role=$requestedRole??$claimRole;
    if(!in_array($role,['admin','seller','client'],true)||$claimRole!==$role||!is_string($claims['sub']??null)||($claims['exp']??0)<=time()+60)parity_stop('O token deve ser recente e pertencer ao perfil solicitado. A API verificará assinatura e autorização.');
    $auth=['role'=>$role,'id_token'=>$token,'expires_at'=>$claims['exp'],'user'=>['uid'=>$claims['sub']]];
    unset($token,$segments,$claims);
}else{
    if($requestedRole==='client')parity_stop('Cliente usa Bearer no navegador; valide com --token-stdin --role=client.');
    $sessionFiles=glob($config['storage_path'].'/sessions/sess_*')?:[];
    usort($sessionFiles,static fn($a,$b)=>filemtime($b)<=>filemtime($a));
    foreach($sessionFiles as $sessionFile){
        $candidate=substr(basename($sessionFile),5);$saved=parity_read_session($candidate);if(!$saved)continue;$candidateAuth=$saved['auth'];
        if(in_array($candidateAuth['role']??'',['admin','seller'],true)&&($requestedRole===null||$candidateAuth['role']===$requestedRole)&&($candidateAuth['expires_at']??0)>time()+60){$auth=$candidateAuth;$sessionId=$candidate;$csrf=$saved['csrf'];break;}
    }
    if(!$auth)parity_stop('Entre com uma conta existente do perfil solicitado na prévia local, ou forneça seu Bearer existente por stdin.');
}
$role=$auth['role'];$sessionHeaders=$sessionId?['Cookie: megabox_admin='.$sessionId]:[];
$previewSession=remote_request($origin.'/_system/session','GET',null,$sessionHeaders);$previewInfo=json_decode($previewSession['body'],true);
if($previewSession['status']!==200||!($previewInfo['readOnly']??false))parity_stop('A prévia precisa estar no modo somente consulta.');
if($sessionId){
    if(!($previewInfo['authenticated']??false)||($previewInfo['user']['uid']??'')!==($auth['user']['uid']??'')||($previewInfo['role']??'')!==$role)parity_stop('A sessão da prévia não corresponde ao perfil selecionado.');
    $saved=parity_read_session($sessionId);if(!$saved)parity_stop('A sessão local expirou.');$auth=$saved['auth'];$csrf=$saved['csrf'];
}
$ensureAuth=static function()use(&$auth,&$csrf,$sessionId,$origin,$role):void{
    if(($auth['expires_at']??0)>time()+120)return;
    if(!$sessionId)parity_stop('O token está perto de expirar; renove-o antes de repetir a comparação.');
    $response=remote_request($origin.'/_system/session','GET',null,['Cookie: megabox_admin='.$sessionId]);$data=json_decode($response['body'],true);$saved=parity_read_session($sessionId);
    if($response['status']!==200||!($data['authenticated']??false)||!$saved||($saved['auth']['role']??'')!==$role||($saved['auth']['user']['uid']??'')!==($auth['user']['uid']??''))parity_stop('A sessão expirou durante a comparação.');
    $auth=$saved['auth'];$csrf=$saved['csrf'];
};
$directGet=static function(string $path)use($apiOrigin,&$auth,$ensureAuth):array{$ensureAuth();return remote_request($apiOrigin.$path,'GET',null,['Authorization: Bearer '.$auth['id_token'],'Accept: application/json']);};
$localGet=static function(string $path)use($origin,&$auth,$sessionId,$ensureAuth):array{$ensureAuth();return remote_request($origin.$path,'GET',null,array_merge($sessionId?['Cookie: megabox_admin='.$sessionId]:['Authorization: Bearer '.$auth['id_token']],['Accept: application/json']));};
$localPath=static fn(string $path):string=>$sessionId?preg_replace('~^/api/(catalog|clients|shipments|documents|shipment-statuses|invites)(?=[/?]|$)~','/api/'.$role.'/$1',$path):$path;
$resources=[];$branchCount=null;
if($role==='client'){
    $branches=parity_fetch_resource($directGet,'/api/clients/me/branches');
    if($branches['status']!==200)parity_stop('A API atual não autorizou a consulta das filiais para esse token de cliente.');
    $resources[]=['filiais','/api/clients/me/branches','/api/clients/me/branches',false,$branches];
    $resources[]=['catalogo','/api/catalog?limit=200','/api/catalog?limit=200'];$resources[]=['status','/api/shipment-statuses','/api/shipment-statuses'];$resources[]=['documentos','/api/documents','/api/documents'];
    $ids=[];foreach(parity_items($branches['data']) as $branch)if(is_string($branch['id']??null)&&$branch['id']!=='')$ids[]=$branch['id'];$ids=array_values(array_unique($ids));$branchCount=count($ids);
    if(!$ids)$ids=[$auth['user']['uid']];
    foreach($ids as $index=>$id){$query='?branchId='.rawurlencode($id);$resources[]=['perfil_filial_'.($index+1),'/api/clients/me'.$query,'/api/clients/me'.$query];$resources[]=['envios_filial_'.($index+1),'/api/shipments'.$query,'/api/shipments'.$query];}
}else{
    $resources[]=['perfil','/api/'.$role.'/me','/api/'.$role.'/me'];$limit=$role==='admin'?500:200;
    foreach([['catalogo','/api/catalog?limit=200'],['clientes','/api/clients?limit='.$limit],['envios','/api/shipments?limit='.$limit],['documentos','/api/documents'],['status','/api/shipment-statuses'],['convites','/api/invites']] as [$name,$path])$resources[]=[$name,$path,$localPath($path)];
    if($role==='admin')array_push($resources,['usuarios','/api/admin/users?limit=500','/api/admin/users?limit=500',true],['vendedores','/api/seller/users?limit=500','/api/seller/users?limit=500'],['relatorios','/api/analytics/report?days=7&leadLimit=400','/api/analytics/report?days=7&leadLimit=400'],['heatmap','/api/analytics/heatmap?page=%2F&device=desktop&days=7','/api/analytics/heatmap?page=%2F&device=desktop&days=7']);
}
$results=[];$allMatch=true;$attachmentCandidates=[];
foreach($resources as $resource){
    [$name,$directPath,$phpPath]=$resource;$paginate=$resource[3]??false;
    $direct=$resource[4]??parity_fetch_resource($directGet,$directPath,$paginate);$local=parity_fetch_resource($localGet,$phpPath,$paginate);
    $one=parity_normalize($direct['data']);$two=parity_normalize($local['data']);
    // JSON numbers 1 and 1.0 have the same value; strings/bools remain distinct.
    $match=$direct['status']===200&&$local['status']===200&&$direct['complete']&&$local['complete']&&is_array($one)&&json_encode($one)===json_encode($two);
    if($name==='perfil')$match=$match&&(($direct['data']['role']??$direct['data']['user']['role']??null)===$role);
    $allMatch=$allMatch&&$match;$items=parity_items($direct['data']);
    $keys=[];foreach($items as $item)if(is_array($item))$keys=array_merge($keys,array_keys($item));$keys=array_values(array_unique($keys));sort($keys);
    $row=['recurso'=>$name,'statusAtual'=>$direct['status'],'statusPHP'=>$local['status'],'registrosAtuais'=>count($items),'registrosPHP'=>count(parity_items($local['data'])),'iguais'=>$match,'campos'=>$keys,'shaAtual'=>hash('sha256',json_encode($one)),'shaPHP'=>hash('sha256',json_encode($two))];
    if($paginate)$row+=['paginasAtual'=>$direct['pages'],'paginasPHP'=>$local['pages'],'paginacaoCompleta'=>$direct['complete']&&$local['complete']];
    $results[]=$row;$attachmentCandidates=array_merge($attachmentCandidates,parity_attachment_candidates($items,$name));
}
$denials=[];$denialPaths=$role==='admin'?['/api/clients/me/branches']:($role==='seller'?['/api/admin/users?limit=1']:['/api/admin/users?limit=1','/api/clients?limit=1']);
foreach($denialPaths as $index=>$path){
    $direct=$directGet($path);$local=remote_request($origin.$path,'GET',null,['Authorization: Bearer '.$auth['id_token'],'Accept: application/json']);
    $ok=$direct['status']===403&&$local['status']===403;$allMatch=$allMatch&&$ok;
    $denials[]=['verificacao'=>$index+1,'statusAtual'=>$direct['status'],'statusPHP'=>$local['status'],'acessoIndevidoRecusado'=>$ok];
}
$attachments=[];
foreach(parity_pick_attachments($attachmentCandidates,3) as $candidate){
    $path=$candidate['path'];$url='';$signedStatus=null;
    if(preg_match('~^https?://~i',$path))$url=$path;
    else{
        $ensureAuth();$headers=$sessionId?['Cookie: megabox_admin='.$sessionId,'X-CSRF-Token: '.$csrf]:['Authorization: Bearer '.$auth['id_token']];
        $signed=remote_request($origin.'/api/uploads/signed-url','POST',json_encode(['path'=>$path,'action'=>'read']),array_merge($headers,['Content-Type: application/json']));
        $signedData=json_decode($signed['body'],true);$url=is_string($signedData['url']??null)?$signedData['url']:'';$signedStatus=$signed['status'];
    }
    $urlParts=parse_url($url);$safe=($urlParts['scheme']??'')==='https'&&in_array($urlParts['host']??'',['storage.googleapis.com','firebasestorage.googleapis.com'],true)&&!isset($urlParts['user'])&&!isset($urlParts['pass']);
    // The isolated fixture server can serve its own test file. Production URLs
    // never gain permission to point at arbitrary hosts or local services.
    if(in_array($apiParts['host']??'',['127.0.0.1','localhost'],true)&&($urlParts['scheme']??'')===($apiParts['scheme']??'')&&($urlParts['host']??'')===$apiParts['host']&&($urlParts['port']??null)===($apiParts['port']??null)&&!isset($urlParts['user'])&&!isset($urlParts['pass']))$safe=true;
    $file=$safe?parity_probe_file($url):['status'=>0,'bytesObserved'=>0];
    $ok=($signedStatus===null||$signedStatus===200)&&in_array($file['status'],[200,206],true);$allMatch=$allMatch&&$ok;
    $attachments[]=['tipo'=>$candidate['kind'],'assinatura'=>$signedStatus,'leitura'=>$file['status'],'ok'=>$ok];
}
$report=['ok'=>$allMatch,'somenteLeitura'=>true,'perfil'=>$role,'transporteLocal'=>$sessionId?'sessao_php':'bearer_stdin','destinoLocal'=>$origin,'modoDeclarado'=>getenv('MEGABOX_VALIDATION_MODE')?:$config['api_mode'],'apiOrigem'=>$apiOrigin,'verificadoEm'=>gmdate('c'),'filiaisRetornadas'=>$branchCount,'comparacoes'=>$results,'permissoesNegadas'=>$denials,'anexos'=>$attachments,'amostrasAnexos'=>count($attachments),'limiteAmostrasAnexos'=>3,'operacoesNegocioGravadas'=>0,'observacao'=>'GET compara dados autorizados; POST de assinatura usa apenas action=read. Usuários percorrem todas as páginas; demais listas respeitam os limites do contrato atual. Não valida mutações, e-mails, pixels nem todos os anexos. Login/renovação podem atualizar metadados normais do Firebase Auth e sessão local.'];
$reportPath=getenv('MEGABOX_VALIDATION_REPORT')?:__DIR__.'/../docs/VALIDACAO_DADOS_REAIS_'.strtoupper($role).'.json';
file_put_contents($reportPath,json_encode($report,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES).PHP_EOL);
echo json_encode($report,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES).PHP_EOL;
exit($allMatch?0:1);
