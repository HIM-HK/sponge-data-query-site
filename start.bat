@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js LTS and try again.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo npm was not found. Reinstall Node.js with npm included and try again.
  pause
  exit /b 1
)

if not exist "node_modules\vite\bin\vite.js" (
  echo Installing project dependencies...
  call npm install
  if errorlevel 1 goto failed
)

echo Starting Sponge Data Desk. Close this window to stop the server.
call npm run dev -- --host 127.0.0.1 --open
if errorlevel 1 goto failed
exit /b 0

:failed
echo.
echo Startup failed. Check the message above and try again.
pause
exit /b 1