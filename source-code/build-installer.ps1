param(
    [ValidatePattern('^\d+\.\d+\.\d+$')]
    [string]$Version = '0.3.3',
    [string]$Repository
)

$ErrorActionPreference = 'Stop'
$source = $PSScriptRoot
$root = Split-Path -Parent $source
$package = Join-Path $source 'bin/installer-package'
$compiler = Get-Command ISCC.exe -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -First 1
if (!$compiler) {
    $compiler = Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6/ISCC.exe'
}
if (!(Test-Path -LiteralPath $compiler)) { throw 'Instala Inno Setup 6 para compilar el instalador.' }

dotnet publish (Join-Path $source 'GengaezTimers.csproj') -c Release -r win-x64 --self-contained true "-p:Version=$Version" -o $package
if ($LASTEXITCODE) { throw 'No se pudo compilar Gengaez Timers.' }

if ($Repository) {
    if ($Repository -notmatch '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$') { throw 'Usa el formato propietario/repositorio.' }
    Set-Content -LiteralPath (Join-Path $package 'github-repo.txt') -Value $Repository -Encoding ASCII
} else {
    Copy-Item -LiteralPath (Join-Path $source 'github-repo.txt') -Destination $package -Force
}
Copy-Item -LiteralPath (Join-Path $root 'README.md'),(Join-Path $root 'CHANGELOG.md') -Destination $package -Force
$guide = Join-Path $package 'source-code'
New-Item -ItemType Directory -Path $guide -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $source 'docs') -Destination $guide -Recurse -Force

# Ship the same verified helper in both Setup and the update ZIP.
$cloudflaredVersion = '2026.12.2'
$cloudflaredHash = '6957105ACAF646BD45A85F651057BDE93738A7124DC41D6324F8ABFE530A7264'
$vendor = Join-Path $source "bin/vendor/cloudflared-$cloudflaredVersion"
New-Item -ItemType Directory -Path $vendor -Force | Out-Null
$helper = Join-Path $vendor 'cloudflared.exe'
if (!(Test-Path -LiteralPath $helper) -or (Get-FileHash -LiteralPath $helper).Hash -ne $cloudflaredHash) {
    Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/cloudflare/cloudflared/releases/download/$cloudflaredVersion/cloudflared-windows-amd64.exe" -OutFile $helper
}
if ((Get-FileHash -LiteralPath $helper).Hash -ne $cloudflaredHash) {
    throw 'El componente HTTPS no coincide con su SHA-256 publicado.'
}
$toolsPath = Join-Path $package 'tools/cloudflared'
New-Item -ItemType Directory -Path $toolsPath -Force | Out-Null
Copy-Item -LiteralPath $helper -Destination $toolsPath -Force
Copy-Item -LiteralPath (Join-Path $source 'licenses/cloudflared-LICENSE.txt') -Destination (Join-Path $toolsPath 'LICENSE.txt') -Force
Copy-Item -LiteralPath (Join-Path $source 'licenses/cloudflared-NOTICE.txt') -Destination (Join-Path $toolsPath 'NOTICE.txt') -Force

& $compiler /Q "/DAppVersion=$Version" (Join-Path $source 'GengaezTimers.iss')
if ($LASTEXITCODE) { throw 'Inno Setup no pudo generar el instalador.' }
