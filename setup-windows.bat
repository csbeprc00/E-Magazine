@echo off
REM One-time setup: installs packages, creates the database tables and the first admin.
REM Start XAMPP (MySQL) first.
cd /d "%~dp0"
if not exist ".env" (
  echo Creating .env from local-settings.env.txt ...
  copy /Y "local-settings.env.txt" ".env" >nul
)
echo Installing packages (needs internet, takes a few minutes)...
call npm install || goto :error
echo Creating database tables and starting data...
call npm run setup || goto :error
echo.
echo Setup finished. Now double-click start-dev.bat
pause
exit /b 0
:error
echo.
echo Something went wrong. Copy the red error text above and send it for help.
pause
exit /b 1
