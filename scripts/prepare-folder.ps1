param([switch]$CleanPrevious)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$projectRoot = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$projectPrefix = $projectRoot.TrimEnd([IO.Path]::DirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
$publicRoot = [IO.Path]::GetFullPath((Join-Path $projectRoot 'public_html'))
$publicPrefix = $publicRoot + [IO.Path]::DirectorySeparatorChar
$distRoot = [IO.Path]::GetFullPath((Join-Path $projectRoot 'dist'))
$distPrefix = $distRoot + [IO.Path]::DirectorySeparatorChar
$folderPath = [IO.Path]::GetFullPath((Join-Path $distRoot 'megabox-public_html-atualizada'))
$folderPrefix = $folderPath + [IO.Path]::DirectorySeparatorChar
foreach ($checkedPath in @($publicRoot, $distRoot, $folderPath)) {
    if (-not $checkedPath.StartsWith($projectPrefix, [StringComparison]::OrdinalIgnoreCase)) { throw 'Destino fora do projeto.' }
    if ((Test-Path -LiteralPath $checkedPath) -and ((Get-Item -LiteralPath $checkedPath -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Links nao sao permitidos na entrega.' }
}
if (Test-Path -LiteralPath $folderPath) { throw 'A pasta atualizada ja existe. Preserve ou remova explicitamente a entrega antes de gerar outra.' }

$sourceFiles = [Collections.Generic.List[object]]::new()
$excluded = 0
function Read-PublicFiles([string]$Directory) {
    foreach ($entry in [IO.Directory]::EnumerateFileSystemEntries($Directory)) {
        $absolute = [IO.Path]::GetFullPath($entry)
        if (-not $absolute.StartsWith($publicPrefix, [StringComparison]::OrdinalIgnoreCase)) { throw 'Origem fora da raiz publica.' }
        $relative = $absolute.Substring($publicPrefix.Length).Replace('\', '/')
        if (($relative -like '_app/storage/*' -and $relative -ne '_app/storage/.gitkeep') -or [IO.Path]::GetFileName($absolute) -ieq 'config.local.php') { $script:excluded++; continue }
        if ($relative -match '(?i)(^|/)(tests?|mocks?|fixtures?|__tests__|__mocks?__?|__fixtures__)([./_-]|$)' -or $relative -match '(?i)(^|/)(original|node_modules|dist|\.git|\.runtime)(/|$)' -or $relative -match '(?i)(^|/)\.env($|\.)' -or $relative -match '(?i)\.(log|sqlite3?|db|sql|bak)$') { throw ('Arquivo privado ou de desenvolvimento: ' + $relative) }
        $attributes = [IO.File]::GetAttributes($absolute)
        if ($attributes -band [IO.FileAttributes]::ReparsePoint) { throw ('Link em public_html: ' + $relative) }
        if ($attributes -band [IO.FileAttributes]::Directory) { Read-PublicFiles $absolute }
        else { $sourceFiles.Add([pscustomobject]@{Absolute=$absolute;Relative=$relative;Length=([IO.FileInfo]::new($absolute)).Length}) }
    }
}
Read-PublicFiles $publicRoot
$ordered = @($sourceFiles | Sort-Object Relative)
$required = @('.htaccess','index.php','sitemap.xml','robots.txt','_app/config.php','_app/routes.json','_app/.htaccess','_app/storage/.gitkeep','_app/api/analytics.php','_app/api/analytics-v2.php','_app/api/analytics-insights.php','assets/admin.js','assets/admin-analytics.js','assets/admin-analytics.css','assets/site-analytics.js','assets/php-compat.js')
foreach ($relative in $required) { if ($relative -notin $ordered.Relative) { throw ('Arquivo necessario ausente: ' + $relative) } }

# Only these previous release artifacts are eligible for cleanup.
$previousNames = @('megabox-php-public_html-paineis','megabox-php-public_html-leads-20261130','megabox-php-public_html-paineis.zip','megabox-php-public_html-leads-20261130.zip')
$previousPaths = @()
if ($CleanPrevious) {
    foreach ($name in $previousNames) {
        $candidate = [IO.Path]::GetFullPath((Join-Path $distRoot $name))
        if (-not $candidate.StartsWith($distPrefix, [StringComparison]::OrdinalIgnoreCase) -or [IO.Path]::GetDirectoryName($candidate) -ne $distRoot -or $candidate -eq $folderPath) { throw 'Destino de limpeza fora da pasta de entregas.' }
        if (Test-Path -LiteralPath $candidate) {
            $item = Get-Item -LiteralPath $candidate -Force
            if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Link encontrado entre as entregas anteriores.' }
            if ($item.PSIsContainer) {
                foreach ($child in Get-ChildItem -LiteralPath $candidate -Force -Recurse) {
                    if ($child.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'A entrega anterior contem link; limpeza interrompida.' }
                }
            }
            $previousPaths += $candidate
        }
    }
}

[IO.Directory]::CreateDirectory($folderPath) | Out-Null
$hashLines = [Collections.Generic.List[string]]::new()
$bytes = [long]0
foreach ($source in $ordered) {
    $target = [IO.Path]::GetFullPath((Join-Path $folderPath $source.Relative))
    if (-not $target.StartsWith($folderPrefix, [StringComparison]::OrdinalIgnoreCase)) { throw 'Arquivo de destino fora da entrega.' }
    [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($target)) | Out-Null
    [IO.File]::Copy($source.Absolute, $target, $false)
    $sourceHash = (Get-FileHash -LiteralPath $source.Absolute -Algorithm SHA256).Hash.ToLowerInvariant()
    if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant() -ne $sourceHash) { throw ('Copia divergente: ' + $source.Relative) }
    $hashLines.Add($source.Relative + "`t" + $sourceHash)
    $bytes += $source.Length
}
if (@(Get-ChildItem -LiteralPath $folderPath -Force -File -Recurse).Count -ne $ordered.Count) { throw 'Contagem de arquivos divergente.' }

# Delete old deliveries only after the new folder is fully copied and verified.
$removed = @()
foreach ($previous in $previousPaths) {
    if (-not $previous.StartsWith($distPrefix, [StringComparison]::OrdinalIgnoreCase) -or [IO.Path]::GetDirectoryName($previous) -ne $distRoot) { throw 'Caminho final de limpeza invalido.' }
    Remove-Item -LiteralPath $previous -Recurse -Force
    $removed += [IO.Path]::GetFileName($previous)
}
$algorithm = [Security.Cryptography.SHA256]::Create()
try { $treeHash = [Convert]::ToHexString($algorithm.ComputeHash([Text.Encoding]::UTF8.GetBytes(($hashLines -join "`n") + "`n"))).ToLowerInvariant() }
finally { $algorithm.Dispose() }
$report = [ordered]@{
    Pasta=$folderPath;Formato='Pasta sem compactacao';ArquivosIncluidos=$ordered.Count;ArquivosRuntimeExcluidos=$excluded;
    Bytes=$bytes;ArquivosConferidosPorHash=$ordered.Count;Sha256Arvore=$treeHash;
    DefinicaoHash='SHA256 de linhas relativas ordenadas: caminho + TAB + SHA256 do arquivo + LF (UTF-8).';
    Estrutura='Conteudo de public_html diretamente na pasta, incluindo .htaccess.';
    EntregasAntigasRemovidas=$removed;BackupsOriginaisPreservados=$true;VerificadoEm=[DateTime]::UtcNow.ToString('o')
}
$report | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $projectRoot 'docs/PACOTE.json') -Encoding utf8
$report | ConvertTo-Json -Depth 4
