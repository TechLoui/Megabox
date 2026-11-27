<?php
declare(strict_types=1);
require_once __DIR__ . '/firebase.php';

function native_dispatch(string $path,string $method,array $query,array $body,string $authorization):array {
    global $config;
    try {
        if (!$config['firebase_client_email'] || !$config['firebase_private_key']) throw new ApiError('Configure a conta de serviço Firebase para ativar a API PHP nativa.',503);
        if (!extension_loaded('openssl')) throw new ApiError('Ative a extensão OpenSSL do PHP para a API nativa.',503);
        $context = new ApiContext($path,$method,$query,$body,$authorization,$config);
        if($path==='/api/health')return ['status'=>200,'data'=>['ok'=>true,'runtime'=>'php','mode'=>'native']];
        $modules=['admin','invites','registration','catalog','documents','uploads','analytics','clients','shipments','statuses'];
        foreach($modules as $module) {
            $file=__DIR__.'/api/'.$module.'.php';if(!is_file($file))continue;
            require_once $file;
        }
        foreach($modules as $module) {
            $handler='api_'.$module;
            if(!function_exists($handler))continue;
            if($handler($context))break;
        }
        return ['status'=>404,'data'=>['message'=>'Recurso não encontrado.']];
    } catch(ApiResponse $response) { return ['status'=>$response->status,'data'=>$response->data]; }
    catch(ApiError $error) { return ['status'=>$error->status,'data'=>['message'=>$error->getMessage(),'error'=>$error->getMessage()]]; }
    catch(Throwable $error) { error_log('[megabox-api] '.get_class($error).': '.$error->getMessage());return ['status'=>500,'data'=>['message'=>'Não foi possível concluir a operação. Tente novamente em instantes.']]; }
}
function staff_backend_request(string $path,string $method,array $body,string $token):array {
    global $config;
    if($config['api_mode']==='native') {
        $result=native_dispatch($path,$method,[],$body,'Bearer '.$token);
        return ['status'=>$result['status'],'body'=>json_encode($result['data']),'content_type'=>'application/json'];
    }
    return remote_request(rtrim($config['api_base_url'],'/').$path,$method,$method==='GET'?null:json_encode($body),['Authorization: Bearer '.$token,'Content-Type: application/json']);
}
