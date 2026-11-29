@echo off
title Veloce Motors 3D - Servidor Local
echo Iniciando Veloce Motors 3D em http://localhost:8080 ...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 8080 -OpenBrowser
