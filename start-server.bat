@echo off
cd /d "%~dp0"
start "Yasai Card Game" /min powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0run-server.ps1"
