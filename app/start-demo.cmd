@echo off
rem Demo mode (fake results, nothing saved). Uses port 8082 so it can run next to the real dev server.
where node >nul 2>nul || set "PATH=%LOCALAPPDATA%\nvm\v25.8.1;%PATH%"
cd /d %~dp0
set "EXPO_PUBLIC_DEMO=1"
rem --clear: real-mode cache would otherwise keep the Supabase backend baked in
npx expo start --port 8082 --clear
