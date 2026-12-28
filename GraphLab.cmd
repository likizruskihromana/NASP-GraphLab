@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" goto missing
if not exist "frontend\dist\index.html" goto missing
".venv\Scripts\python.exe" launch.py
if errorlevel 1 pause
exit /b
:missing
echo Pokreni setup.ps1 prije prvog pokretanja.
pause
