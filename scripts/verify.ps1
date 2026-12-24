$ErrorActionPreference = 'Continue'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
  . .\scripts\env.ps1
  pnpm test 2>&1 | ForEach-Object { "$_" }
  if ($LASTEXITCODE -ne 0) { throw 'pnpm test failed' }
  pnpm typecheck
  if ($LASTEXITCODE -ne 0) { throw 'pnpm typecheck failed' }
  cargo test --manifest-path .\src-tauri\Cargo.toml
  if ($LASTEXITCODE -ne 0) { throw 'cargo test failed' }
  pnpm build
  if ($LASTEXITCODE -ne 0) { throw 'pnpm build failed' }
} finally {
  Pop-Location
}
