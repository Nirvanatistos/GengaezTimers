param(
    [Parameter(Mandatory)]
    [string]$InstallDirectory,
    [switch]$Purge
)

$ErrorActionPreference = 'Stop'
try {
    $appExe = [IO.Path]::GetFullPath((Join-Path $InstallDirectory 'GengaezTimers.exe'))
    $data = [IO.Path]::GetFullPath((Join-Path $env:LOCALAPPDATA 'GengaezTimers'))
    $versions = (Join-Path $data 'versions') + [IO.Path]::DirectorySeparatorChar

    # An update can run from a version folder while the Start menu still points at the original installation.
    foreach ($process in Get-Process -Name GengaezTimers -ErrorAction SilentlyContinue) {
        $path = $process.Path
        if (!$path) {
            $title = $process.MainWindowTitle
            if ([string]::Equals($title, $appExe, [StringComparison]::OrdinalIgnoreCase) -or
                ($title -and $title.StartsWith($versions, [StringComparison]::OrdinalIgnoreCase) -and
                 [IO.Path]::GetFileName($title) -ieq 'GengaezTimers.exe')) {
                $path = $title
            }
        }
        if (!$path -and !$process.HasExited) { throw 'No se pudo identificar un proceso de Gengaez Timers.' }
        if (!$path) { continue }
        $belongsToApp = [string]::Equals($path, $appExe, [StringComparison]::OrdinalIgnoreCase) -or
            ($path.StartsWith($versions, [StringComparison]::OrdinalIgnoreCase) -and
             [IO.Path]::GetFileName($path) -ieq 'GengaezTimers.exe')

        if ($belongsToApp -and !$process.HasExited) {
            try { $closing = $process.CloseMainWindow() }
            catch { $closing = $false }
            if ($closing -and $process.WaitForExit(2500)) { continue }
            try { $process.Kill() }
            catch { if (!$process.HasExited) { throw } }
            if (!$process.WaitForExit(10000)) { throw 'Gengaez Timers sigue en ejecución.' }
        }
    }

    # Close the app first so it cannot launch another helper during maintenance.
    $helperRelative = Join-Path 'tools/cloudflared' 'cloudflared.exe'
    $helper = [IO.Path]::GetFullPath((Join-Path $InstallDirectory $helperRelative))
    foreach ($process in Get-Process -Name cloudflared -ErrorAction SilentlyContinue) {
        $path = $process.Path
        if (!$path) {
            $path = (Get-CimInstance Win32_Process -Filter "ProcessId = $($process.Id) AND Name = 'cloudflared.exe'" -ErrorAction SilentlyContinue).ExecutablePath
        }
        if (!$path) { continue }
        $owned = [string]::Equals($path, $helper, [StringComparison]::OrdinalIgnoreCase)
        if (!$owned -and $path.StartsWith($versions, [StringComparison]::OrdinalIgnoreCase)) {
            $relative = $path.Substring($versions.Length)
            $owned = $relative -match '^v\d+\.\d+\.\d+-[0-9a-f]{8}\\tools\\cloudflared\\cloudflared\.exe$'
        }
        if ($owned -and !$process.HasExited) {
            try { $process.Kill() }
            catch { if (!$process.HasExited) { throw } }
            if (!$process.WaitForExit(10000)) { throw 'El componente HTTPS sigue en ejecución.' }
        }
    }

    if ($Purge -and (Test-Path -LiteralPath $data)) {
        $root = Get-Item -LiteralPath $data -Force
        if ($root.FullName -ne $data -or $root.Attributes.HasFlag([IO.FileAttributes]::ReparsePoint) -or
            (Get-ChildItem -LiteralPath $data -Force -Recurse -Attributes ReparsePoint)) {
            throw 'La carpeta de datos contiene un enlace. Se ha conservado.'
        }
        Remove-Item -LiteralPath $data -Recurse -Force
    }
    exit 0
}
catch {
    Write-Error $_ -ErrorAction Continue
    exit 1
}
