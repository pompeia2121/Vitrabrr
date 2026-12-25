@echo off
cd /d "%~dp0\.."
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js 24 LTS antes de continuar: https://nodejs.org/
  pause
  exit /b 1
)
node --no-warnings server\local.mjs
pause
