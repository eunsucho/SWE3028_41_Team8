@echo off
chcp 65001 >nul
rem 두피로그 개발 서버 (같은 와이파이의 폰에서 Expo Go로 보기)
rem 코드를 고치고 저장하면 폰 화면이 바로 바뀐다. 클라우드 빌드 시간을 쓰지 않는다.
set "PATH=C:\nvm4w\nodejs;%ProgramFiles%\Git\cmd;%ProgramFiles%\Git\mingw64\bin;%LOCALAPPDATA%\nvm\v25.8.1;%PATH%"
cd /d %~dp0

if not exist node_modules (
  echo [1/2] 처음이라 패키지를 설치해요. 몇 분 걸려요...
  call npm install || goto :fail
)

echo.
echo  폰과 이 PC가 같은 와이파이인지 확인하세요.
echo  QR이 안 찍히면 Expo Go에서 "Enter URL manually"를 누르고 아래 주소 중 192.168로 시작하는 것을 입력:
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do for /f "tokens=*" %%b in ("%%a") do echo    exp://%%b:8081
echo  그래도 안 열리면 start-dev-tunnel.cmd 로 다시 켜 보세요.
echo.
call npx expo start --lan
goto :eof

:fail
echo 설치에 실패했어요. 인터넷 연결을 확인해 주세요.
pause
