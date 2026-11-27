param([string]$ArchiveName = 'megabox-php-public_html-paineis.zip')
$ErrorActionPreference = 'Stop'
if ($ArchiveName -notmatch '^[a-zA-Z0-9][a-zA-Z0-9._-]*\.zip$') { throw 'Nome de arquivo ZIP inválido.' }
Set-StrictMode -Version Latest

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$workspaceRoot = [System.IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$workspacePrefix = $workspaceRoot.TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
$publicRoot = [System.IO.Path]::GetFullPath((Join-Path $workspaceRoot 'public_html'))
$publicPrefix = $publicRoot.TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
$distRoot = [System.IO.Path]::GetFullPath((Join-Path $workspaceRoot 'dist'))
$zipPath = [System.IO.Path]::GetFullPath((Join-Path $distRoot $ArchiveName))

foreach ($checkedPath in @($publicRoot, $distRoot, $zipPath)) {
    if (-not $checkedPath.StartsWith($workspacePrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "Caminho fora do projeto: $checkedPath"
    }
}
if (-not [System.IO.Directory]::Exists($publicRoot)) {
    throw 'A pasta public_html precisa existir antes do empacotamento.'
}
if (([System.IO.File]::GetAttributes($publicRoot) -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
    throw 'A raiz public_html nao pode ser um link ou ponto de juncao.'
}

$packageFiles = [System.Collections.Generic.List[object]]::new()
$excludedCount = 0

# A changed original must never be shipped with a stale optimized representation.
$imageManifestPath = Join-Path $publicRoot '_app\image-variants.json'
if (Test-Path -LiteralPath $imageManifestPath) {
    $imageManifest = Get-Content -LiteralPath $imageManifestPath -Raw | ConvertFrom-Json
    $checkedVariants = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
    foreach ($imageProperty in $imageManifest.images.PSObject.Properties) {
        $imageEntry = $imageProperty.Value
        if ($imageEntry.variant -notmatch '^assets/optimized-images/[a-f0-9]{64}\.webp$') { throw 'Destino de imagem otimizada invalido.' }
        $sourceImage = [System.IO.Path]::GetFullPath((Join-Path $publicRoot $imageProperty.Name.TrimStart('/')))
        $variantImage = [System.IO.Path]::GetFullPath((Join-Path $publicRoot $imageEntry.variant))
        if (-not $sourceImage.StartsWith($publicPrefix, [System.StringComparison]::OrdinalIgnoreCase) -or
            -not $variantImage.StartsWith($publicPrefix, [System.StringComparison]::OrdinalIgnoreCase)) { throw 'Imagem fora da raiz publica.' }
        if ((Get-FileHash -LiteralPath $sourceImage -Algorithm SHA256).Hash.ToLowerInvariant() -ne $imageEntry.sourceSha256) { throw ('Imagem original mudou; execute novamente optimize-images.py: ' + $imageProperty.Name) }
        if ($checkedVariants.Add($imageEntry.variant) -and (Get-FileHash -LiteralPath $variantImage -Algorithm SHA256).Hash.ToLowerInvariant() -ne $imageEntry.variantSha256) { throw ('Variante divergente: ' + $imageEntry.variant) }
    }
    $imageRules = Get-Content -LiteralPath (Join-Path $publicRoot '_app\image-rewrite-rules.conf')
    $hostingRules = Get-Content -LiteralPath (Join-Path $publicRoot '.htaccess') -Raw
    foreach ($imageRule in $imageRules) {
        if ($imageRule.Trim() -and -not $hostingRules.Contains($imageRule.Trim())) { throw 'Execute scripts/apply-image-rules.mjs antes de empacotar.' }
    }
}

function Collect-PackageFiles {
    param([Parameter(Mandatory = $true)][string]$Directory)

    foreach ($itemPath in [System.IO.Directory]::EnumerateFileSystemEntries($Directory)) {
        $absolutePath = [System.IO.Path]::GetFullPath($itemPath)
        if (-not $absolutePath.StartsWith($publicPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
            throw "Arquivo fora de public_html: $absolutePath"
        }
        $relativePath = $absolutePath.Substring($publicPrefix.Length).Replace('\', '/')

        # Storage contains live sessions and throttle records, never release data.
        # Its single empty placeholder is sufficient to recreate the directory.
        if (($relativePath -like '_app/storage/*' -and $relativePath -ne '_app/storage/.gitkeep') -or
            [System.IO.Path]::GetFileName($absolutePath) -ieq 'config.local.php') {
            $script:excludedCount += 1
            continue
        }

        # Fail before touching an earlier ZIP if development fixtures or secrets
        # were accidentally placed in the hosting root.
        if ($relativePath -match '(?i)(^|/)(tests?|mocks?|fixtures?|__tests__|__mocks?__?|__fixtures__)([./_-]|$)' -or
            $relativePath -match '(?i)(^|/)(original|node_modules|dist|\.git|\.runtime)(/|$)' -or
            $relativePath -match '(?i)(^|/)\.env($|\.)' -or
            $relativePath -match '(?i)\.(log|sqlite3?|db|sql|bak)$') {
            throw "Arquivo de desenvolvimento, dados ou segredo proibido no pacote: $relativePath"
        }

        $attributes = [System.IO.File]::GetAttributes($absolutePath)
        if (($attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
            throw "Link ou ponto de juncao nao permitido: $relativePath"
        }
        if (($attributes -band [System.IO.FileAttributes]::Directory) -ne 0) {
            Collect-PackageFiles -Directory $absolutePath
        }
        else {
            $fileInfo = [System.IO.FileInfo]::new($absolutePath)
            $packageFiles.Add([pscustomobject]@{
                Absolute = $absolutePath
                Relative = $relativePath
                Length = $fileInfo.Length
                Modified = $fileInfo.LastWriteTimeUtc
            })
        }
    }
}

Collect-PackageFiles -Directory $publicRoot
$orderedFiles = @($packageFiles | Sort-Object Relative)
$includedPaths = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
foreach ($packageFile in $orderedFiles) {
    if (-not $includedPaths.Add($packageFile.Relative)) {
        throw "Entrada duplicada: $($packageFile.Relative)"
    }
}
$requiredFiles = @(
    '.htaccess', 'index.php', '_app/.htaccess', '_app/bootstrap.php',
    '_app/auth.php', '_app/proxy.php', '_app/config.php', '_app/routes.json',
    '_app/firebase.php', '_app/native.php', '_app/cron/cleanup-invites.php',
    '_app/http-cache.php', '_app/image-variants.php', '_app/image-variants.json', '_app/image-rewrite-rules.conf',
    '_app/api/admin.php', '_app/api/invites.php', '_app/api/registration.php',
    '_app/api/catalog.php', '_app/api/clients.php', '_app/api/shipments.php',
    '_app/api/statuses.php', '_app/api/documents.php', '_app/api/uploads.php', '_app/api/analytics.php',
    '_app/views/dashboard.php', '_app/views/login.php', '_app/views/tracking.php',
    '_app/views/tracking-body.php', 'assets/php-compat.js', 'assets/client-portal-support.js',
    'assets/intro.js', 'assets/intro.css',
    '_app/storage/.gitkeep', 'assets/admin.js', 'assets/admin.css',
    'assets/admin-dashboard.js', 'assets/admin-polish.css', 'assets/admin/overview-logistics.webp', 'assets/client-polish.css',
    'assets/panel-mobile.css', 'assets/client-mobile.css', 'assets/client-mobile-nav.js',
    '_app/site-analytics.php', '_app/api/analytics-v2.php', '_app/api/analytics-insights.php', '_app/api/analytics-geography.php',
    'assets/site-analytics.js', 'assets/admin-analytics.js', 'assets/admin-analytics.css', 'assets/analytics-pages.json', 'assets/br-cities.json', 'assets/brazil-map-data.js',
    'assets/access.js', 'assets/access.css', 'assets/access-background.js', 'assets/client-auth.js', 'robots.txt', 'sitemap.xml'
)
$panelIconNames = @('overview','shipments','clients','reports','users','catalog','heatmap','branches','profile','more','refresh','theme','logout','search','site','collapse')
$requiredFiles += @($panelIconNames | ForEach-Object { 'assets/panel-icons/' + $_ + '.webp' })
foreach ($requiredPath in $requiredFiles) {
    if (-not $includedPaths.Contains($requiredPath)) {
        throw "Arquivo necessario ausente: $requiredPath"
    }
}

if (-not [System.IO.Directory]::Exists($distRoot)) {
    [System.IO.Directory]::CreateDirectory($distRoot) | Out-Null
}
if (([System.IO.File]::GetAttributes($distRoot) -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
    throw 'A pasta dist nao pode ser um link ou ponto de juncao.'
}

# This is the only removal. The absolute, fixed archive path has been checked
# against the workspace above; no recursive deletion or directory cleanup occurs.
if (Test-Path -LiteralPath $zipPath) {
    if (-not (Test-Path -LiteralPath $zipPath -PathType Leaf)) {
        throw "O destino do ZIP nao e um arquivo: $zipPath"
    }
    if (([System.IO.File]::GetAttributes($zipPath) -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
        throw 'O arquivo ZIP anterior nao pode ser um link.'
    }
    Remove-Item -LiteralPath $zipPath -Force
}

$stream = [System.IO.File]::Open($zipPath, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
$archive = $null
try {
    $archive = [System.IO.Compression.ZipArchive]::new($stream, [System.IO.Compression.ZipArchiveMode]::Create, $false, [System.Text.Encoding]::UTF8)
    foreach ($packageFile in $orderedFiles) {
        $entry = $archive.CreateEntry($packageFile.Relative, [System.IO.Compression.CompressionLevel]::Optimal)
        if ($packageFile.Modified.Year -ge 1980 -and $packageFile.Modified.Year -le 2107) {
            $entry.LastWriteTime = [System.DateTimeOffset]::new($packageFile.Modified)
        }
        $sourceStream = [System.IO.File]::OpenRead($packageFile.Absolute)
        $entryStream = $null
        try {
            $entryStream = $entry.Open()
            $sourceStream.CopyTo($entryStream)
        }
        finally {
            if ($null -ne $entryStream) { $entryStream.Dispose() }
            $sourceStream.Dispose()
        }
    }
}
finally {
    if ($null -ne $archive) { $archive.Dispose() }
    $stream.Dispose()
}

$verification = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
try {
    if ($verification.Entries.Count -ne $orderedFiles.Count) {
        throw 'A quantidade de arquivos no ZIP diverge da lista preparada.'
    }
    foreach ($entry in $verification.Entries) {
        if (-not $includedPaths.Contains($entry.FullName) -or $entry.FullName.StartsWith('public_html/')) {
            throw "Entrada inesperada no ZIP: $($entry.FullName)"
        }
    }
}
finally {
    $verification.Dispose()
}

[pscustomobject]@{
    Arquivo = $zipPath
    ArquivosIncluidos = $orderedFiles.Count
    ArquivosRuntimeExcluidos = $excludedCount
    BytesSemCompressao = ($orderedFiles | Measure-Object -Property Length -Sum).Sum
    BytesZip = ([System.IO.FileInfo]::new($zipPath)).Length
    Sha256 = (Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
    Estrutura = 'Conteudo de public_html na raiz do ZIP, incluindo .htaccess.'
} | ConvertTo-Json -Depth 3
