@echo off
rem Run EAS CLI with node on PATH. Example: eas.cmd login / eas.cmd whoami
where node >nul 2>nul || set "PATH=%LOCALAPPDATA%\nvm\v25.8.1;%PATH%"
cd /d %~dp0
npx eas-cli@latest %*
