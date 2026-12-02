@echo off
chcp 65001 >nul
setlocal
rem 두피로그 최신 ui 받아서 개발 서버 켜기 (더블클릭 한 번)
rem 코드는 항상 %USERPROFILE%\dupilog 에 둔다. 없으면 새로 받고, 있으면 최신으로 맞춘다.
rem PC에서 고친 내용은 지우지 않고 "git stash"로 따로 챙겨 둔다 (꺼내기: git stash pop)

set "REPO=https://github.com/eunsucho/SWE3028_41_Team8.git"
set "DIR=%USERPROFILE%\dupilog"
rem PATH가 망가져 있어도 되게, 흔히 깔리는 자리에서 git과 node를 직접 찾는다
for %%d in ("%ProgramFiles%\Git\mingw64\bin" "%ProgramFiles%\Git\cmd" "%ProgramFiles(x86)%\Git\cmd" "%LOCALAPPDATA%\Programs\Git\cmd" "%USERPROFILE%\scoop\shims") do if exist "%%~d\git.exe" set "PATH=%%~d;%PATH%"
for /d %%d in ("%LOCALAPPDATA%\GitHubDesktop\app-*") do if exist "%%~d\resources\app\git\cmd\git.exe" set "PATH=%%~d\resources\app\git\cmd;%PATH%"
for %%d in ("C:\nvm4w\nodejs" "%ProgramFiles%\nodejs" "%APPDATA%\nvm\v25.8.1" "%LOCALAPPDATA%\nvm\v25.8.1" "%NVM_SYMLINK%") do if exist "%%~d\node.exe" set "PATH=%%~d;%PATH%"
for /d %%d in ("%APPDATA%\nvm\v*" "%LOCALAPPDATA%\nvm\v*") do if exist "%%~d\node.exe" where node >nul 2>nul || set "PATH=%%~d;%PATH%"
rem 윈도우 기본 명령(ipconfig, findstr)도 PATH에 확실히
set "PATH=%PATH%;%SystemRoot%\System32;%SystemRoot%"

where git >nul 2>nul || (
  echo git을 못 찾았어요. 시작 메뉴에서 "Git Bash"를 찾아 열고 where git 을 입력했을 때 나오는 경로를 알려 주세요.
  pause & exit /b 1
)
where node >nul 2>nul || (
  echo node를 못 찾았어요. 명령 프롬프트에서 nvm list 를 입력한 결과를 알려 주세요.
  pause & exit /b 1
)
echo  git: & where git | findstr /n . | findstr "^1:"
echo  node: & where node | findstr /n . | findstr "^1:"

if not exist "%DIR%\.git" (
  echo [1/3] 처음이라 코드를 받아요: %DIR%
  echo       GitHub 로그인 창이 뜨면 로그인해 주세요.
  git clone -b ui "%REPO%" "%DIR%" || goto :fail
  cd /d "%DIR%"
) else (
  cd /d "%DIR%"
  git remote set-url origin "%REPO%"
  git status --porcelain | findstr . >nul && (
    echo [1/3] PC에서 고친 내용이 있어서 따로 챙겨 둬요 ^(git stash^)
    git stash push -u -m "update-ui 전 자동 보관" || goto :fail
  )
  echo [2/3] 최신 ui를 받아요
  git fetch origin ui || goto :fail
  git checkout -B ui origin/ui || goto :fail
)

cd /d "%DIR%\app"
rem 패키지 목록이 바뀌었으면 다시 설치
set "LOCKHASH="
for /f %%h in ('git hash-object package-lock.json') do set "LOCKHASH=%%h"
set "OLDHASH="
if exist node_modules\.lockhash set /p OLDHASH=<node_modules\.lockhash
if not "%LOCKHASH%"=="%OLDHASH%" (
  echo [3/3] 패키지를 설치해요. 몇 분 걸려요...
  call npm install || goto :fail
  >node_modules\.lockhash echo %LOCKHASH%
)

echo.
echo  QR이 안 찍히면 Expo Go에서 "Enter URL manually"를 누르고 아래 주소 중 192.168로 시작하는 것을 입력:
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do for /f "tokens=*" %%b in ("%%a") do echo    exp://%%b:8081
echo.
call npx expo start --lan --clear
goto :eof

:fail
echo.
echo 중간에 실패했어요. 위에 나온 메시지를 캡처해서 보내 주세요.
pause
