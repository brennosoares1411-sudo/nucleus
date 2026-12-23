@echo off
rem Roda escondido (quem chama e o automatico.ps1). Se a ponte cair, liga de novo em 15 segundos.
cd /d "%~dp0"
echo %date% %time% > dados\inicio.log
start "" /b cmd /c "node tailscale.mjs > dados\tailscale.log 2>&1 <nul"
:laco
node ponte.mjs > dados\ponte.log 2>&1
ping -n 16 127.0.0.1 >nul
goto laco
