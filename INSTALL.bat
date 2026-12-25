@echo off
chcp 65001 >nul
echo === CAI DAT DRAGONVERSE LIVE v2.0 ===
cd /d "%~dp0"
node -e "if (!require('node:sqlite').backup) process.exit(1)"
if errorlevel 1 (
  echo [LOI] Hay cai Node.js 24 LTS de su dung SQLite.
  pause
  exit /b 1
)
call npm.cmd ci
if errorlevel 1 (
  echo [LOI] Khong the cai dat thu vien npm.
  pause
  exit /b 1
)
call npm.cmd run build
if errorlevel 1 (
  echo [LOI] Khong the build du an.
  pause
  exit /b 1
)
echo [HOAN TAT] San sang khoi chay bang START.bat
pause
