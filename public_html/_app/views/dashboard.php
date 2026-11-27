<?php
declare(strict_types=1);
$admin = $role === 'admin';
$scriptVersion = substr(hash_file('sha256', dirname(__DIR__, 2) . '/assets/admin.js'), 0, 12);
$styleVersion = substr(hash_file('sha256', dirname(__DIR__, 2) . '/assets/admin.css'), 0, 12);
$panelRole = $admin ? 'administrador' : 'vendedor';
$displayName = trim((string)($user['displayName'] ?? '')) ?: (string)($user['email'] ?? 'Megabox');
$avatarInitial = preg_match('/^./us', $displayName, $initialMatch) ? $initialMatch[0] : 'M';
$navigation = [
    'shipments' => ['Envios', 'M3 7h11v10H3z M14 10h4l3 4v3h-7 M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4 M17 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4'],
    'clients' => ['Clientes', 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75'],
];
if ($admin) {
    $navigation += [
        'users' => ['Usuários', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-2a8 8 0 0 1 16 0v2'],
        'catalog' => ['Produtos e serviços', 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'],
        'reports' => ['Relatórios', 'M3 3v18h18 M7 16v-5 M12 16V7 M17 16v-8'],
        'heatmap' => ['Mapa de calor', 'M12 3c2 5 7 6 7 12a7 7 0 0 1-14 0c0-3 2-6 4-8v5c2-2 3-5 3-9z'],
    ];
}
?>
<!doctype html>
<html lang="pt-BR" data-theme="light">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex,nofollow">
    <title>Painel <?= $admin ? 'administrativo' : 'do vendedor' ?> | Grupo Megabox</title>
    <link rel="icon" href="/favicon.ico">
    <link rel="stylesheet" href="/assets/admin.css?v=<?= h($styleVersion) ?>">
</head>
<body>
<a class="skip-link" href="#workspace">Ir para o conteúdo</a>
<div class="app-shell">
    <aside class="sidebar" id="sidebar" aria-label="Navegação principal">
        <a class="brand" href="/" aria-label="Grupo Megabox, voltar ao site">
            <img src="/imagens_megabox/logo%20minimalista.png" alt="" width="46" height="46">
            <span><strong>megabox<span class="brand-dot">.</span></strong><small>Painel <?= $admin ? 'administrativo' : 'do vendedor' ?></small></span>
        </a>
        <div class="sidebar-label">GERENCIAMENTO</div>
        <button class="icon-button sidebar-close" id="mobile-menu-close" type="button" aria-label="Fechar menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12 M6 18 18 6"/></svg></button>
        <nav class="navigation" aria-label="Áreas do painel">
        <?php foreach ($navigation as $id => [$label, $path]): ?>
            <button class="nav-item<?= $id === 'shipments' ? ' is-active' : '' ?>" data-tab="<?= h($id) ?>" type="button" title="<?= h($label) ?>">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="<?= h($path) ?>"/></svg><span><?= h($label) ?></span>
                <?php if ($id === 'shipments'): ?><span class="nav-count" id="nav-shipment-count">—</span><?php endif; ?>
            </button>
        <?php endforeach; ?>
        </nav>
        <div class="sidebar-bottom">
            <a class="site-link" href="/" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h7v7 M21 3 10 14 M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/></svg><span>Visualizar site</span></a>
            <button class="sidebar-collapse" id="collapse-nav" type="button" aria-label="Recolher menu" aria-expanded="true" aria-controls="sidebar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 7-5 5 5 5"/></svg><span>Recolher menu</span></button>
            <div class="user-profile"><div class="avatar" aria-hidden="true"><?= h($avatarInitial) ?></div><div class="user-copy"><strong><?= h($displayName) ?></strong><small><?= $admin ? 'Administrador' : 'Vendedor' ?></small></div><button id="logout" class="icon-button" title="Sair" aria-label="Sair" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9"/></svg></button></div>
        </div>
    </aside>
    <div class="sidebar-scrim" id="sidebar-scrim"></div>
    <div class="main-shell">
        <header class="topbar">
            <div class="breadcrumb"><button class="icon-button mobile-menu" id="mobile-menu" type="button" aria-label="Abrir menu" aria-expanded="false" aria-controls="sidebar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18 M3 12h18 M3 18h18"/></svg></button><span>Painel Megabox</span><span class="breadcrumb-divider">/</span><strong id="breadcrumb-current">Envios</strong></div>
            <div class="topbar-actions"><span class="today" id="today"></span><button class="icon-button" id="theme-toggle" type="button" aria-label="Alternar tema" title="Alternar tema"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13z"/></svg></button><button class="icon-button" id="refresh" type="button" aria-label="Atualizar dados" title="Atualizar dados"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5 M4 17v-5h5 M6.1 7a7 7 0 0 1 11.6-2L20 8 M4 16l2.3 3A7 7 0 0 0 18 17"/></svg></button></div>
        </header>
        <main id="workspace" class="workspace" tabindex="-1">
            <?php if ($config['read_only'] ?? false): ?><div class="notice notice-info" role="status">Consulta dos dados atuais. Cadastros, alterações, exclusões e envio de e-mails estão desativados nesta prévia.</div><?php endif; ?>
            <div class="page-heading"><div><p class="eyebrow">OPERAÇÃO MEGABOX</p><h1 id="page-title" tabindex="-1">Envios</h1><p id="page-description">Acompanhe cada entrega, do registro à confirmação.</p></div><div class="heading-actions" id="heading-actions"></div></div>
            <div id="notifications" aria-live="polite" aria-atomic="false"></div>
            <div id="content" aria-busy="true"><div class="loading-state"><span class="spinner"></span><p>Carregando seus dados...</p></div></div>
        </main>
        <footer class="app-footer"><span>Grupo Megabox</span><span>Gestão que conecta sua operação.</span></footer>
    </div>
</div>
<dialog id="app-dialog" class="app-dialog" aria-modal="true" aria-labelledby="dialog-title"><div id="dialog-content"></div></dialog>
<div class="toast-region" id="toasts" role="status" aria-live="polite"></div>
<script>window.MEGABOX_ADMIN = <?= json_encode(['role' => $role, 'user' => $user, 'csrf' => $csrf, 'initialTab' => $initialTab ?? null, 'readOnly' => (bool)($config['read_only'] ?? false)], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?>;</script>
<script src="/assets/admin.js?v=<?= h($scriptVersion) ?>" defer></script>
</body>
</html>
