@echo off
cd /d "%~dp0"
title Subir pasta para o Telegram
if not exist node_modules\telegram\package.json (
  echo Instalando as pecas da ponte, so na primeira vez...
  call npm install --no-fund --no-audit
)
if not exist node_modules\telegram\package.json (
  echo Nao consegui instalar as pecas da ponte. Confira a internet e rode de novo.
  pause
  exit /b 1
)
node subir.mjs
pause
