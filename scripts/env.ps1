# Dot-source from the repository root: . .\scripts\env.ps1
# Configures this machine's Rust GNU toolchain without changing persistent PATH.
$cargoBin = Join-Path $env:USERPROFILE '.cargo\bin'
if (Test-Path (Join-Path $cargoBin 'cargo.exe')) {
  $env:PATH = "$cargoBin;$env:PATH"
  $hostLine = (& (Join-Path $cargoBin 'rustc.exe') -vV | Select-String '^host:')
  if ($hostLine -match 'windows-gnu') {
    $winlibsBin = Join-Path $env:USERPROFILE 'tools\winlibs\mingw64\bin'
    if (Test-Path (Join-Path $winlibsBin 'gcc.exe')) {
      $env:PATH = "$winlibsBin;$env:PATH"
    }
    if (-not $env:CARGO_TARGET_DIR) {
      $env:CARGO_TARGET_DIR = Join-Path $env:LOCALAPPDATA 'nuomi-pet\cargo-target'
      New-Item -ItemType Directory -Force -Path $env:CARGO_TARGET_DIR | Out-Null
    }
  }
}

if (-not (Get-Command cargo -ErrorAction SilentlyContinue)) {
  throw 'cargo was not found. Install Rust stable and a C toolchain first; see README.'
}
if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
  throw 'pnpm was not found. Install pnpm (Node.js 22+ is recommended); see README.'
}
Write-Host "Rust: $(& cargo --version)"
Write-Host "Target dir: $env:CARGO_TARGET_DIR"
