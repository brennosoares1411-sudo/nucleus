@echo off
cd /d "%~dp0"
title Ponte do Nucleus
if not exist node_modules\telegram\package.json (
  echo Instalando as pecas da ponte, so na primeira vez...
  call npm install --no-fund --no-audit
)
if not exist node_modules\telegram\package.json (
  echo Nao consegui instalar as pecas da ponte. Confira a internet e rode de novo.
  pause
  exit /b 1
)
rem O Tailscale leva o https ate a ponte, so para os seus aparelhos.
tailscale serve --bg 8787 >nul 2>nul || echo Aviso: nao consegui ligar o "tailscale serve". Veja "Como funciona" no Nucleus.
node ponte.mjs
pause
