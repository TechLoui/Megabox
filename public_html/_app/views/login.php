<?php
$returnRole = $recovery ? (is_string($_GET['perfil'] ?? null) ? $_GET['perfil'] : 'cliente') : ($role === 'admin' ? 'administrador' : 'vendedor');
if (!in_array($returnRole, ['cliente', 'administrador', 'vendedor'], true)) $returnRole = 'cliente';
$endpoint = $recovery ? '/_system/recover' : '/_system/login';
$previewRecovery = $recovery && !empty($config['read_only']);
$assetVersion = static fn(string $name): string => substr((string) hash_file('sha256', dirname(__DIR__, 2) . '/assets/' . $name), 0, 16);
?>
<!doctype html>
<html lang="pt-BR">
<head>
 <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta name="robots" content="noindex,nofollow">
 <title><?= $recovery ? 'Recuperar acesso' : 'Acesso ' . ($role === 'admin' ? 'administrativo' : 'do vendedor') ?> | Megabox</title>
 <link rel="icon" href="/favicon.ico">
 <link rel="stylesheet" href="/assets/access.css?v=<?= h($assetVersion('access.css')) ?>">
 <link rel="stylesheet" href="/assets/intro.css?v=1"><script src="/assets/intro.js?v=1" defer></script>
</head>
<body>
 <main class="access-shell">
  <a class="back-site" href="/">← Voltar ao site</a>
  <section class="access-brand" aria-label="Grupo Megabox">
   <img src="/imagens_megabox/logo%20minimalista.png" alt="Grupo Megabox">
   <span>Conectando negócios. Movimentando resultados.</span>
   <p class="brand-title"><?= $recovery ? 'Seu acesso,<br>de volta.' : 'Tudo que move<br>o seu negócio.' ?></p>
   <p>Gestão integrada, do primeiro contato à entrega.</p>
  </section>
  <section class="access-card" aria-labelledby="access-title">
   <span class="eyebrow">GRUPO MEGABOX</span>
   <h1 id="access-title"><?= $recovery ? 'Recuperar senha' : ($role === 'admin' ? 'Painel administrativo' : 'Área do vendedor') ?></h1>
   <p id="access-description"><?= $recovery ? 'Informe o e-mail da sua conta para receber as instruções.' : 'Entre com sua conta para continuar.' ?></p>
   <?php if ($previewRecovery): ?><p class="preview-notice" role="status">A recuperação de senha está desativada nesta prévia. Nenhum e-mail será enviado.</p><?php endif; ?>
   <form id="access-form" method="post" action="<?= h($endpoint) ?>" data-endpoint="<?= h($endpoint) ?>" aria-describedby="access-description">
    <input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="role" value="<?= h($role) ?>">
    <label for="email">E-mail</label>
    <input id="email" name="email" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" required placeholder="seu@email.com">
    <?php if (!$recovery): ?>
     <label for="password">Senha</label>
     <div class="password-field"><input id="password" name="password" type="password" autocomplete="current-password" required placeholder="Sua senha"><button type="button" id="show-password" aria-label="Mostrar senha" aria-controls="password" aria-pressed="false">Mostrar</button></div>
     <a class="forgot" href="/login/recuperar/?perfil=<?= h($returnRole) ?>">Esqueci minha senha</a>
    <?php endif; ?>
    <div id="access-message" role="status" aria-live="polite" aria-atomic="true" tabindex="-1"></div>
    <button class="submit-button" type="submit"<?= $previewRecovery ? ' disabled data-preview-disabled="true"' : '' ?>><?= $recovery ? 'Enviar instruções' : 'Entrar no painel' ?></button>
    <noscript><p class="preview-notice">Ative o JavaScript do navegador para entrar com segurança e receber as mensagens do portal.</p></noscript>
   </form>
   <nav class="access-links" aria-label="Outras áreas de acesso">
    <?php if ($recovery): ?><a class="return-access" href="/login/<?= h($returnRole) ?>/">← Voltar para entrar</a><?php endif; ?>
    <a href="/login/cliente/">Área do cliente</a>
    <?php if ($recovery || $role !== 'seller'): ?><a href="/login/vendedor/">Área do vendedor</a><?php endif; ?>
    <?php if ($recovery || $role !== 'admin'): ?><a href="/login/administrador/">Área administrativa</a><?php endif; ?>
   </nav>
   <small>© <?= date('Y') ?> Grupo Megabox</small>
  </section>
 </main>
 <script src="/assets/access.js?v=<?= h($assetVersion('access.js')) ?>" defer></script>
</body>
</html>
