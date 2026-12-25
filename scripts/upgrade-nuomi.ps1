[CmdletBinding()]
param(
    [string]$InstallerPath = '',
    [switch]$NoLaunch,
    [switch]$Force
)

# Nuomi Pet in-place upgrader.
# Tauri's NSIS installer supports installing over an older per-user version.
# We deliberately do NOT run the old uninstaller first: the new setup replaces
# the old files and keeps %APPDATA%\com.nuomipet.desktop (settings, imported pets).

$ErrorActionPreference = 'Stop'

function Write-Step([string]$Text) {
    Write-Host ('==> ' + $Text) -ForegroundColor Cyan
}

function Get-SetupVersion([string]$Path) {
    $match = [regex]::Match(
        [IO.Path]::GetFileName($Path),
        'Nuomi-Pet-([0-9]+\.[0-9]+\.[0-9]+)-prototype-x64-setup\.exe$'
    )
    if ($match.Success) { return $match.Groups[1].Value }
    return $null
}

function Find-NuomiInstalled {
    $base = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall'
    $keys = @()
    $named = Join-Path $base '糯米桌宠'
    if (Test-Path -LiteralPath $named) { $keys += $named }
    if (Test-Path -LiteralPath $base) {
        foreach ($child in @(Get-ChildItem -LiteralPath $base -ErrorAction SilentlyContinue)) {
            $props = Get-ItemProperty -LiteralPath $child.PSPath -ErrorAction SilentlyContinue
            if ($props -and (
                ($props.DisplayName -like '*糯米桌宠*') -or
                ($props.MainBinaryName -eq 'nuomi-pet.exe')
            )) {
                $keys += $child.PSPath
            }
        }
    }
    foreach ($key in @($keys | Select-Object -Unique)) {
        $props = Get-ItemProperty -LiteralPath $key -ErrorAction SilentlyContinue
        if (-not $props -or -not $props.DisplayVersion) { continue }
        $installDir = $null
        if ($props.InstallLocation) { $installDir = ([string]$props.InstallLocation).Trim('"') }
        if (-not $installDir -and $props.UninstallString) {
            $uninstaller = ([string]$props.UninstallString).Trim('"')
            $installDir = Split-Path -Parent $uninstaller
        }
        return [pscustomobject]@{
            Version         = [string]$props.DisplayVersion
            InstallDir      = $installDir
            UninstallString = if ($props.UninstallString) { ([string]$props.UninstallString).Trim('"') } else { $null }
            Key             = $key
        }
    }
    return $null
}

function Resolve-SetupPath {
    if ($InstallerPath) {
        if (-not (Test-Path -LiteralPath $InstallerPath -PathType Leaf)) {
            throw "Installer not found: $InstallerPath"
        }
        return (Resolve-Path -LiteralPath $InstallerPath).Path
    }

    $candidates = @()
    $patterns = @(
        (Join-Path $PSScriptRoot 'Nuomi-Pet-*-prototype-x64-setup.exe'),
        (Join-Path $PSScriptRoot '..\artifacts\v*-prototype\Nuomi-Pet-*-prototype-x64-setup.exe'),
        (Join-Path (Get-Location) 'Nuomi-Pet-*-prototype-x64-setup.exe')
    )
    foreach ($pattern in $patterns) {
        $candidates += @(Get-ChildItem -Path $pattern -File -ErrorAction SilentlyContinue)
    }
    $candidates = @($candidates | Sort-Object FullName -Unique)
    if ($candidates.Count -eq 0) {
        throw 'No Nuomi Pet setup found. Put this script in the same folder as Nuomi-Pet-*-x64-setup.exe, or pass -InstallerPath.'
    }
    $best = $null
    $bestVersion = [version]'0.0.0'
    foreach ($candidate in $candidates) {
        $versionText = Get-SetupVersion $candidate.FullName
        $version = if ($versionText) { [version]$versionText } else { [version]'0.0.0' }
        if (-not $best -or $version -gt $bestVersion -or (
            $version -eq $bestVersion -and $candidate.LastWriteTime -gt $best.LastWriteTime
        )) {
            $best = $candidate
            $bestVersion = $version
        }
    }
    return $best.FullName
}

# 1. Locate setup and currently installed version.
$installer = Resolve-SetupPath
$newVersionText = Get-SetupVersion $installer
$installed = Find-NuomiInstalled
$oldVersionText = if ($installed) { $installed.Version } else { 'not installed' }

if ($installed -and $newVersionText -and -not $Force) {
    try {
        $oldVersion = [version]$installed.Version
        $newVersion = [version]$newVersionText
        if ($oldVersion -ge $newVersion) {
            Write-Host "Nuomi Pet $($installed.Version) is already installed (setup: $newVersionText). Nothing to upgrade."
            exit 0
        }
    } catch {
        # If the old version string is not a plain semver, continue and let the installer decide.
    }
}

Write-Host "Installer: $installer"
if ($installed) {
    Write-Host "Currently installed: $($installed.Version) at $($installed.InstallDir)"
} else {
    Write-Host 'No previous Nuomi Pet installation was found; installing fresh.'
}

# 2. Close a running pet (portable or installed) so files can be replaced.
$running = @(Get-Process -Name 'nuomi-pet' -ErrorAction SilentlyContinue)
if ($running.Count -gt 0) {
    Write-Step 'Closing running Nuomi Pet...'
    $running | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 900
}

# 3. Run the NEW setup directly. NSIS upgrades over the old version in place;
#    we do not call the old uninstaller and do not delete user settings.
Write-Step "Installing / upgrading to $newVersionText (silent, current user)..."
$process = Start-Process -FilePath $installer -ArgumentList '/S' -PassThru -Wait
if ($process.ExitCode -ne 0) {
    throw "Nuomi Pet installer failed with exit code $($process.ExitCode)."
}
Start-Sleep -Milliseconds 900

# 4. Verify registry version and report.
$after = Find-NuomiInstalled
if (-not $after) {
    throw 'The installer finished but no Nuomi Pet uninstall entry was found. Please check the installer manually.'
}
if ($newVersionText -and $after.Version -ne $newVersionText) {
    throw "Version check failed: expected $newVersionText, but the installed version is $($after.Version)."
}

Write-Host ''
Write-Host "Nuomi Pet upgrade complete: $oldVersionText -> $($after.Version)" -ForegroundColor Green
Write-Host 'Settings, imported pets and the uninstaller were preserved (user data is under %APPDATA%\com.nuomipet.desktop).'
Write-Host "Installed at: $($after.InstallDir)"

# 5. Start the newly installed app.
if (-not $NoLaunch -and $after.InstallDir) {
    $exe = Join-Path $after.InstallDir 'nuomi-pet.exe'
    if (Test-Path -LiteralPath $exe) {
        Write-Step 'Starting Nuomi Pet...'
        Start-Process -FilePath $exe -WorkingDirectory $after.InstallDir | Out-Null
    }
}
exit 0
