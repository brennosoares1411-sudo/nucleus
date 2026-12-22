@echo off
rem Roda escondido (quem chama e o automatico.ps1). Se a ponte cair, liga de novo em 15 segundos.
cd /d "%~dp0"
:laco
start "" /b cmd /c "tailscale serve --bg 8787 >nul 2>nul <nul"
node ponte.mjs > dados\ponte.log 2>&1
ping -n 16 127.0.0.1 >nul
goto laco
