<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/bootstrap.php';
require dirname(__DIR__) . '/firebase.php';
require dirname(__DIR__) . '/api/invites.php';
if ($config['api_mode'] !== 'native' || !$config['firebase_client_email'] || !$config['firebase_private_key']) { fwrite(STDERR,"A limpeza exige a API nativa e a conta de serviço configuradas.\n");exit(1); }
try {
    $context=new ApiContext('/cron/cleanup','CLI',[],[],'',$config);
    echo json_encode(['removed'=>api_cleanup_invites($context),'completedAt'=>gmdate('c')],JSON_UNESCAPED_SLASHES).PHP_EOL;
} catch(Throwable $error) { fwrite(STDERR,"A limpeza não foi concluída. Consulte a configuração Firebase e o acesso à rede.\n");exit(1); }
