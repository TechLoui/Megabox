<?php
$requestedReturnRole = is_string($_GET['perfil'] ?? null) ? $_GET['perfil'] : 'auto';
$returnRole = ['admin' => 'administrador', 'seller' => 'vendedor', 'client' => 'cliente'][$requestedReturnRole] ?? $requestedReturnRole;
if (!in_array($returnRole, ['auto', 'cliente', 'administrador', 'vendedor'], true)) $returnRole = 'auto';
$returnUrl = $returnRole === 'auto' ? '/login/' : '/login/' . $returnRole . '/';
$endpoint = $recovery ? '/_system/recover' : '/_system/login';
$previewRecovery = $recovery && !empty($config['read_only']);
$assetVersion = static function (string $name): string {
    $assetPath = dirname(__DIR__, 2) . '/assets/' . $name;
    return is_file($assetPath) ? substr((string) hash_file('sha256', $assetPath), 0, 16) : 'pending';
};
?>
<!doctype html>
<html lang="pt-BR">
<head>
 <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta name="robots" content="noindex,nofollow">
 <meta name="theme-color" content="#730790">
 <title><?= $recovery ? 'Recuperar acesso' : 'Acesse sua conta' ?> | Megabox</title>
 <link rel="icon" href="/favicon.ico">
 <link rel="stylesheet" href="/assets/access.css?v=<?= h($assetVersion('access.css')) ?>">
 <link rel="stylesheet" href="/assets/intro.css?v=1"><script src="/assets/intro.js?v=1" defer></script>
</head>
<body data-profile="neutral">
 <main class="access-shell">
  <div class="access-background" data-glass-fold="desktop" aria-hidden="true">
   <div class="access-photo access-photo-neutral"></div>
   <div class="access-photo access-photo-admin"></div>
   <div class="access-photo access-photo-seller"></div>
   <div class="access-photo access-photo-client"></div>
  </div>
  <a class="back-site" href="/"><span aria-hidden="true">←</span> Voltar ao site</a>
  <section class="access-brand" aria-label="Grupo Megabox">
   <img src="/imagens_megabox/logo_megabox.png" alt="Grupo Megabox" width="437" height="180">
   <span class="brand-kicker">Conectando negócios. Movimentando resultados.</span>
   <p class="brand-title"><?= $recovery ? 'Seu acesso,<br>de volta.' : 'Tudo que move<br>o seu negócio.' ?></p>
   <p class="brand-description">Seu trabalho conectado, do primeiro contato à entrega.</p>
   <div class="brand-signature" aria-hidden="true"><span></span> Soluções que seguem com você.</div>
  </section>
  <section class="access-card<?= $recovery ? ' access-card-recovery' : '' ?>" aria-labelledby="access-title">
   <div class="access-card-accent" data-glass-fold="mobile" aria-hidden="true"></div>
   <?php if (!$recovery): ?><div class="access-card-heading">
    <span class="eyebrow">PORTAL MEGABOX</span>
   </div><?php endif; ?>
   <h1 id="access-title"><?= $recovery ? 'Recuperar senha' : 'Acesse sua conta' ?></h1>
   <?php if ($recovery): ?><p id="access-description">Informe o e-mail da sua conta para receber as instruções.</p><?php endif; ?>
   <?php if ($previewRecovery): ?><p class="preview-notice" role="status">A recuperação de senha está desativada nesta prévia. Nenhum e-mail será enviado.</p><?php endif; ?>
   <form id="access-form" method="post" action="<?= h($endpoint) ?>" data-endpoint="<?= h($endpoint) ?>" data-client-auth-src="/assets/client-auth.js?v=<?= h($assetVersion('client-auth.js')) ?>"<?= $recovery ? ' aria-describedby="access-description"' : '' ?>>
    <input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="role" value="auto">
    <label for="email">E-mail</label>
    <input id="email" name="email" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" required placeholder="seu@email.com">
    <?php if (!$recovery): ?>
     <label for="password">Senha</label>
     <div class="password-field"><input id="password" name="password" type="password" autocomplete="current-password" required placeholder="Sua senha"><button type="button" id="show-password" aria-label="Mostrar senha" aria-controls="password" aria-pressed="false">Mostrar</button></div>
     <a class="forgot" href="/login/recuperar/">Esqueci minha senha <span aria-hidden="true">↗</span></a>
    <?php endif; ?>
    <div id="access-message" role="status" aria-live="polite" aria-atomic="true" tabindex="-1"></div>
    <button class="submit-button" type="submit"<?= $previewRecovery ? ' disabled data-preview-disabled="true"' : '' ?>><span><?= $recovery ? 'Enviar instruções' : 'Entrar no painel' ?></span><span class="submit-arrow" aria-hidden="true">→</span></button>
    <noscript><p class="preview-notice">Ative o JavaScript do navegador para entrar com segurança e receber as mensagens do portal.</p></noscript>
   </form>
   <?php if ($recovery): ?>
    <nav class="access-links" aria-label="Voltar ao acesso"><a class="return-access" href="<?= h($returnUrl) ?>"><span aria-hidden="true">←</span> Voltar para entrar</a></nav>
   <?php else: ?>
    <p class="access-guidance">Um só acesso para o seu espaço na Megabox.</p>
   <?php endif; ?>
   <small>© <?= date('Y') ?> Grupo Megabox</small>
  </section>
 </main>
 <?php if (!$recovery): ?>
 <script id="client-auth-config" type="application/json"><?= json_encode(['apiKey'=>$config['firebase_api_key'] ?? '', 'authDomain'=>($config['firebase_project_id'] ?? 'megabox-2f011').'.firebaseapp.com', 'projectId'=>$config['firebase_project_id'] ?? 'megabox-2f011'], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES) ?></script>
 <?php endif; ?>
 <script src="/assets/access.js?v=<?= h($assetVersion('access.js')) ?>" defer></script>
 <script src="/assets/access-background.js?v=<?= h($assetVersion('access-background.js')) ?>" defer></script>
</body>
</html>
