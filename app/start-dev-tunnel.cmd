@echo off
chcp 65001 >nul
rem 학교·회사 와이파이처럼 기기끼리 연결이 막힌 곳에서 쓰는 개발 서버 (인터넷을 거쳐 폰과 연결)
set "PATH=C:\nvm4w\nodejs;%ProgramFiles%\Git\cmd;%ProgramFiles%\Git\mingw64\bin;%LOCALAPPDATA%\nvm\v25.8.1;%PATH%"
cd /d %~dp0
if not exist node_modules call npm install
echo 처음 한 번은 터널 도구(@expo/ngrok) 설치를 물어볼 수 있어요. y 를 눌러 주세요.
call npx expo start --tunnel
