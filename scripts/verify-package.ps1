param([string]$ArchiveName = 'megabox-php-public_html-login-unificado.zip')
$ErrorActionPreference='Stop'
if ($ArchiveName -notmatch '^[a-zA-Z0-9][a-zA-Z0-9._-]*\.zip$') { throw 'Nome de arquivo ZIP inválido.' }
Set-StrictMode -Version Latest
Add-Type -AssemblyName System.IO.Compression.FileSystem
$projectRoot=[System.IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$publicRoot=[System.IO.Path]::GetFullPath((Join-Path $projectRoot 'public_html'))
$publicPrefix=$publicRoot.TrimEnd([System.IO.Path]::DirectorySeparatorChar)+[System.IO.Path]::DirectorySeparatorChar
$zipPath=Join-Path $projectRoot ('dist/' + $ArchiveName)
$archive=[System.IO.Compression.ZipFile]::OpenRead($zipPath)
$verified=0
$uncompressed=[long]0
try {
 foreach($entry in $archive.Entries) {
  if($entry.FullName.EndsWith('/')){throw 'O pacote deve conter somente entradas de arquivo.'}
  $source=[System.IO.Path]::GetFullPath((Join-Path $publicRoot $entry.FullName))
  if(-not $source.StartsWith($publicPrefix,[System.StringComparison]::OrdinalIgnoreCase)-or-not(Test-Path -LiteralPath $source -PathType Leaf)){throw ('Entrada sem origem válida: '+$entry.FullName)}
  if($entry.FullName -match '(?i)(^|/)(config\.local\.php|\.runtime|\.env|sessions)(/|$)' -or ($entry.FullName-like'_app/storage/*'-and$entry.FullName-ne'_app/storage/.gitkeep')){throw 'O pacote contém configuração ou runtime privado.'}
  $algorithm=[System.Security.Cryptography.SHA256]::Create()
  $stream=$entry.Open()
  try{$entryHash=[System.Convert]::ToHexString($algorithm.ComputeHash($stream)).ToLowerInvariant()}finally{$stream.Dispose();$algorithm.Dispose()}
  $sourceHash=(Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash.ToLowerInvariant()
  if($entryHash-ne$sourceHash){throw ('Conteúdo divergente: '+$entry.FullName)}
  $verified++;$uncompressed+=$entry.Length
 }
}finally{$archive.Dispose()}
$report=[ordered]@{Arquivo=$zipPath;ArquivosIncluidos=$verified;ArquivosRuntimeExcluidos=0;BytesSemCompressao=$uncompressed;BytesZip=(Get-Item -LiteralPath $zipPath).Length;Sha256=(Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash.ToLowerInvariant();Estrutura='Conteudo de public_html na raiz do ZIP, incluindo .htaccess.';ArquivosConferidosPorHash=$verified;Integridade='Todos os arquivos conferidos contra public_html final.';VerificadoEm=[DateTime]::UtcNow.ToString('o')}
$report|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $projectRoot 'docs/PACOTE.json') -Encoding utf8
$report|ConvertTo-Json
