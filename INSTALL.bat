@echo off
chcp 65001 >nul
echo === CAI DAT DRAGONVERSE LIVE v2.0 ===
call npm.cmd install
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
