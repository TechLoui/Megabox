<?php
declare(strict_types=1);
$admin = $role === 'admin';
$scriptVersion = substr(hash_file('sha256', dirname(__DIR__, 2) . '/assets/admin.js'), 0, 12);
$styleVersion = substr(hash_file('sha256', dirname(__DIR__, 2) . '/assets/admin.css'), 0, 12);
$panelAssetVersion = static function (string $name): string {
    $file = dirname(__DIR__, 2) . '/assets/' . $name;
    return is_file($file) ? substr(hash_file('sha256', $file), 0, 12) : 'pending';
};
$panelIconNames = ['overview','shipments','clients','reports','users','catalog','heatmap','branches','profile','more','refresh','theme','logout','search','site','collapse'];
$panelIconVersion = substr(hash('sha256', implode('|', array_map(static fn(string $name): string => $panelAssetVersion('panel-icons/' . $name . '.webp'), $panelIconNames))), 0, 12);
$panelIcon = static function (string $name, string $class = 'panel-custom-icon') use ($panelIconVersion): string {
    return '<img class="' . h($class) . '" src="/assets/panel-icons/' . h($name) . '.webp?v=' . h($panelIconVersion) . '" alt="" aria-hidden="true" width="24" height="24" decoding="async">';
};
$panelRole = $admin ? 'administrador' : 'vendedor';
$displayName = trim((string)($user['displayName'] ?? '')) ?: (string)($user['email'] ?? 'Megabox');
$avatarInitial = preg_match('/^./us', $displayName, $initialMatch) ? $initialMatch[0] : 'M';
$navigation = [
    'overview' => ['Visão geral', 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'],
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
$dockTabs = $admin ? ['overview','shipments','clients','reports'] : ['overview','shipments','clients'];
$dockLabels = ['overview'=>'Início','shipments'=>'Envios','clients'=>'Clientes','reports'=>'Relatórios'];
$analyticsCatalogueFile = dirname(__DIR__,2).'/assets/analytics-pages.json';
$analyticsCatalogue = is_file($analyticsCatalogueFile) ? json_decode((string)file_get_contents($analyticsCatalogueFile),true) : [];
$analyticsPageOptions = array_map(static fn(array $page): array => ['value'=>$page['path'],'label'=>$page['title'],'city'=>$page['city']??null,'state'=>$page['state']??null],$analyticsCatalogue['pages']??[]);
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
    <link rel="stylesheet" href="/assets/admin-polish.css?v=<?= h($panelAssetVersion('admin-polish.css')) ?>">
    <link rel="stylesheet" href="/assets/panel-mobile.css?v=<?= h($panelAssetVersion('panel-mobile.css')) ?>">
    <link rel="stylesheet" href="/assets/admin-analytics.css?v=<?= h($panelAssetVersion('admin-analytics.css')) ?>">
</head>
<body data-panel="<?= $admin ? 'admin' : 'seller' ?>">
<a class="skip-link" href="#workspace">Ir para o conteúdo</a>
<div class="app-shell">
    <aside class="sidebar" id="sidebar" aria-label="Navegação principal">
        <a class="brand" href="/" aria-label="Grupo Megabox, voltar ao site">
            <img class="brand-full" src="/imagens_megabox/logo_megabox.png" alt="Grupo Megabox" width="155" height="64">
            <img class="brand-mark" src="/imagens_megabox/logo%20minimalista.png" alt="" width="38" height="38">
            <span><small>Painel <?= $admin ? 'administrativo' : 'do vendedor' ?></small></span>
        </a>
        <button class="icon-button sidebar-close" id="mobile-menu-close" type="button" aria-label="Fechar menu" hidden disabled aria-hidden="true" tabindex="-1"><?= $panelIcon('more') ?></button>
        <nav class="navigation" aria-label="Áreas do painel">
        <?php foreach ($navigation as $id => [$label, $path]): ?>
            <?php $groupLabel = ['overview'=>'INÍCIO', 'shipments'=>'OPERAÇÃO', 'users'=>'GESTÃO', 'reports'=>'INTELIGÊNCIA'][$id] ?? ''; ?>
            <?php if ($groupLabel): ?><div class="nav-group-label"><?= h($groupLabel) ?></div><?php endif; ?>
            <button class="nav-item<?= $id === 'overview' ? ' is-active' : '' ?>" data-tab="<?= h($id) ?>" type="button" title="<?= h($label) ?>">
                <?= $panelIcon($id) ?><span><?= h($label) ?></span>
                <?php if ($id === 'shipments'): ?><span class="nav-count" id="nav-shipment-count">—</span><?php endif; ?>
            </button>
        <?php endforeach; ?>
        </nav>
        <div class="sidebar-bottom">
            <a class="site-link" href="/" target="_blank" rel="noopener"><?= $panelIcon('site') ?><span>Visualizar site</span></a>
            <button class="sidebar-collapse" id="collapse-nav" type="button" aria-label="Recolher menu" aria-expanded="true" aria-controls="sidebar"><?= $panelIcon('collapse') ?><span>Recolher menu</span></button>
            <div class="user-profile"><div class="avatar" aria-hidden="true"><?= h($avatarInitial) ?></div><div class="user-copy"><strong><?= h($displayName) ?></strong><small><?= $admin ? 'Administrador' : 'Vendedor' ?></small></div><button id="logout" class="icon-button" title="Sair" aria-label="Sair" type="button"><?= $panelIcon('logout') ?></button></div>
        </div>
    </aside>
    <div class="sidebar-scrim" id="sidebar-scrim"></div>
    <div class="main-shell">
        <header class="topbar">
            <div class="breadcrumb"><button class="icon-button mobile-menu" id="mobile-menu" type="button" aria-label="Abrir menu" aria-expanded="false" aria-controls="sidebar" hidden disabled aria-hidden="true" tabindex="-1"><?= $panelIcon('more') ?></button><span>Painel Megabox</span><span class="breadcrumb-divider">/</span><strong id="breadcrumb-current">Visão geral</strong></div>
            <form class="panel-search" id="panel-search" role="search" autocomplete="off">
                <?= $panelIcon('search') ?>
                <label class="sr-only" for="panel-search-input">Buscar envios e clientes no painel</label>
                <input id="panel-search-input" type="search" placeholder="Buscar no painel..." aria-controls="panel-search-results" aria-expanded="false">
                <kbd aria-hidden="true">/</kbd>
                <div id="panel-search-results" class="panel-search-results" hidden></div>
            </form>
            <div class="topbar-actions"><span class="today" id="today"></span><button class="icon-button" id="theme-toggle" type="button" aria-label="Alternar tema" title="Alternar tema"><?= $panelIcon('theme') ?></button><button class="icon-button" id="refresh" type="button" aria-label="Atualizar dados" title="Atualizar dados"><?= $panelIcon('refresh') ?></button><div class="topbar-profile"><span class="topbar-avatar" aria-hidden="true"><?= h($avatarInitial) ?></span><div><strong><?= h($displayName) ?></strong><small><?= $admin ? 'Administrador' : 'Vendedor' ?></small></div></div></div>
        </header>
        <main id="workspace" class="workspace" tabindex="-1">
            <?php if ($config['read_only'] ?? false): ?><div class="notice notice-info" role="status">Consulta dos dados atuais. Cadastros, alterações, exclusões e envio de e-mails estão desativados nesta prévia.</div><?php endif; ?>
            <div class="page-heading"><div><p class="eyebrow">OPERAÇÃO MEGABOX</p><h1 id="page-title" tabindex="-1">Visão geral</h1><p id="page-description">Os principais movimentos da sua operação, em um só lugar.</p></div><div class="heading-actions" id="heading-actions"></div></div>
            <div id="page-banner" hidden></div>
            <div id="notifications" aria-live="polite" aria-atomic="false"></div>
            <div id="content" aria-busy="true"><div class="loading-state"><span class="spinner"></span><p>Carregando seus dados...</p></div></div>
        </main>
        <footer class="app-footer"><span>Grupo Megabox</span><span>Gestão que conecta sua operação.</span></footer>
        <nav class="mobile-dock" aria-label="Áreas do painel no celular">
            <?php foreach ($dockTabs as $dockTab): ?>
            <button type="button" class="dock-item<?= $dockTab === 'overview' ? ' is-active' : '' ?>" data-dock-tab="<?= h($dockTab) ?>" aria-label="<?= h($navigation[$dockTab][0]) ?>"<?= $dockTab === 'overview' ? ' aria-current="page"' : '' ?>><?= $panelIcon($dockTab, 'dock-icon') ?><span><?= h($dockLabels[$dockTab]) ?></span></button>
            <?php endforeach; ?>
            <button type="button" class="dock-item" id="dock-more" aria-label="Mais opções" aria-haspopup="dialog" aria-controls="mobile-more" aria-expanded="false"><?= $panelIcon('more', 'dock-icon') ?><span class="dock-more-caption"><span>Mais</span><small class="dock-more-current" hidden></small></span></button>
        </nav>
    </div>
</div>
<button type="button" class="mobile-more-backdrop" id="mobile-more-backdrop" aria-label="Fechar mais opções" tabindex="-1" aria-hidden="true" hidden></button>
<section class="mobile-more" id="mobile-more" role="dialog" aria-modal="true" aria-labelledby="mobile-more-title" tabindex="-1" hidden inert>
    <header class="mobile-more-head"><div><h2 id="mobile-more-title">Mais opções</h2><p>Seu painel, sempre à mão.</p></div><button type="button" class="icon-button" id="mobile-more-close" aria-label="Fechar mais opções"><span aria-hidden="true">×</span></button></header>
    <nav class="mobile-more-grid" aria-label="Todas as áreas e preferências">
        <?php foreach ($navigation as $mobileTab => [$mobileLabel]): ?>
        <button type="button" class="mobile-more-item" data-mobile-tab="<?= h($mobileTab) ?>"><?= $panelIcon($mobileTab) ?><span><?= h($mobileLabel) ?></span></button>
        <?php endforeach; ?>
        <button type="button" class="mobile-more-item" data-dock-utility="site"><?= $panelIcon('site') ?><span>Visualizar site</span></button>
        <button type="button" class="mobile-more-item" data-dock-utility="theme" aria-pressed="false"><?= $panelIcon('theme') ?><span data-utility-label>Ativar tema escuro</span></button>
        <button type="button" class="mobile-more-item" data-dock-utility="refresh"><?= $panelIcon('refresh') ?><span data-utility-label>Atualizar dados</span></button>
    </nav>
    <footer class="mobile-more-footer"><div><strong><?= h($displayName) ?></strong><small><?= $admin ? 'Administrador' : 'Vendedor' ?></small></div><button type="button" data-dock-utility="logout"><?= $panelIcon('logout') ?><span data-utility-label>Sair</span></button></footer>
</section>
<dialog id="app-dialog" class="app-dialog" aria-modal="true" aria-labelledby="dialog-title"><div id="dialog-content"></div></dialog>
<div class="toast-region" id="toasts" role="status" aria-live="polite"></div>
<script>window.MEGABOX_ADMIN = <?= json_encode(['role' => $role, 'user' => $user, 'csrf' => $csrf, 'initialTab' => $initialTab ?? null, 'readOnly' => (bool)($config['read_only'] ?? false), 'iconVersion' => $panelIconVersion,'analyticsPages'=>$analyticsPageOptions,'analyticsStates'=>$analyticsCatalogue['states']??[]], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?>;</script>
<script src="/assets/admin-dashboard.js?v=<?= h($panelAssetVersion('admin-dashboard.js')) ?>" defer></script>
<script src="/assets/brazil-map-data.js?v=<?= h($panelAssetVersion('brazil-map-data.js')) ?>" defer></script>
<script src="/assets/admin-analytics.js?v=<?= h($panelAssetVersion('admin-analytics.js')) ?>" defer></script>
<script src="/assets/admin.js?v=<?= h($scriptVersion) ?>" defer></script>
</body>
</html>
