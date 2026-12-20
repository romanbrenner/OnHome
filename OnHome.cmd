@echo off
setlocal
cd /d "%~dp0"
set "PYTHON=python"
if exist "%LOCALAPPDATA%\Python\pythoncore-3.14-64\python.exe" set "PYTHON=%LOCALAPPDATA%\Python\pythoncore-3.14-64\python.exe"
"%PYTHON%" server.py
if errorlevel 1 pause
