@echo off
rem Local preview server for the Masab app (demo mode). Close this window to stop.
cd /d "%~dp0"
start "" http://localhost:8080
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
pause
