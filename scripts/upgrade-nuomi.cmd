@echo off
chcp 65001 >nul
setlocal
set "PS1=%~dp0upgrade-nuomi.ps1"
if not exist "%PS1%" (
  echo upgrade-nuomi.ps1 not found next to this .cmd file.
  pause
  exit /b 2
)
where pwsh >nul 2>nul
if %errorlevel%==0 (
  pwsh -NoProfile -ExecutionPolicy Bypass -File "%PS1%" %*
) else (
  "%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "%PS1%" %*
)
set "CODE=%ERRORLEVEL%"
echo.
if not "%CODE%"=="0" echo Upgrade script exited with code %CODE%.
pause
exit /b %CODE%
