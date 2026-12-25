@echo off
chcp 65001 >nul
echo === KHOI CHAY DRAGONVERSE LIVE v2.0 ===
echo Server: http://127.0.0.1:3000
echo Game (OBS): http://127.0.0.1:5173/?obs=1
echo Dashboard: http://127.0.0.1:5174
start "" http://127.0.0.1:5174
call npm.cmd run dev
