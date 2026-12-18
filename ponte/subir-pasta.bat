@echo off
cd /d "%~dp0"
title Subir pasta para o Telegram
if not exist node_modules call npm install --no-fund --no-audit
node subir.mjs
pause
