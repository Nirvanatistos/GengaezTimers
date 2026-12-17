param(
    [ValidatePattern('^\d+\.\d+\.\d+$')]
    [string]$Version = '0.2.5',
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

& $compiler /Q "/DAppVersion=$Version" (Join-Path $source 'GengaezTimers.iss')
if ($LASTEXITCODE) { throw 'Inno Setup no pudo generar el instalador.' }
