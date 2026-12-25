@echo off
setlocal
cd /d "%~dp0"
set "DRAGONVERSE_LIVE=1"
echo Open TikFinity Desktop and connect to your TikTok LIVE.
echo LIVE Studio Link 1080x1920: http://127.0.0.1:5173/?obs=1
echo Dashboard: http://127.0.0.1:5174
call npm.cmd run dev
endlocal
