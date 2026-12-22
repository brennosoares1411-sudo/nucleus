@echo off
cd /d "%~dp0"
title Desligar a ponte automatica
powershell -NoProfile -ExecutionPolicy Bypass -File automatico.ps1 desligar
pause
