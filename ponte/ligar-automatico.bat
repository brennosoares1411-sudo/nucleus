@echo off
cd /d "%~dp0"
title Ligar a ponte com o Windows
where node >nul 2>nul || (echo Instale o Node.js em https://nodejs.org e rode de novo. & pause & exit /b 1)
if not exist dados\config.json (
  echo Falta configurar a ponte. Rode o configurar.bat primeiro.
  pause
  exit /b 1
)
if not exist node_modules\telegram\package.json (
  echo Instalando as pecas da ponte, so na primeira vez...
  call npm install --no-fund --no-audit
)
if not exist node_modules\telegram\package.json (
  echo Nao consegui instalar as pecas da ponte. Confira a internet e rode de novo.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File automatico.ps1 ligar
pause
