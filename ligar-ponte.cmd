@echo off
chcp 65001 >nul
title Ponte do Ultron
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo O Node.js nao esta instalado. Nada foi instalado agora.
  echo Fale com o Ultron antes de continuar.
  pause
  exit /b 1
)
node server.mjs --ligar
pause
