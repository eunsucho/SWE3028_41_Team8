@echo off
rem Dev server. Scan the QR with Expo Go, or press w to open in a browser.
rem If node is not on PATH, add the nvm install folder.
where node >nul 2>nul || set "PATH=%LOCALAPPDATA%\nvm\v25.8.1;%PATH%"
cd /d %~dp0
npx expo start
