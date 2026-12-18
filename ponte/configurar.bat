@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale o Node.js em https://nodejs.org e rode de novo. & pause & exit /b 1)
if not exist node_modules call npm install --no-fund --no-audit
node configurar.mjs
pause
