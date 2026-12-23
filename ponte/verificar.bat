@echo off
cd /d "%~dp0"
title Verificar a ponte
powershell -NoProfile -ExecutionPolicy Bypass -File verificar.ps1
pause
