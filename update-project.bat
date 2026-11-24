@echo off
REM Run after the project files were updated: installs new packages and adds new database columns.
REM Stop the website first (close its window or press Ctrl+C in it). Keep XAMPP MySQL running.
cd /d "%~dp0"
call :main > update-log.txt 2>&1
type update-log.txt
echo.
echo (This log is also saved in update-log.txt)
pause
exit /b

:main
echo === Updating BEPRC e-Newsletter  %date% %time%
set "XM=C:\xampp\mysql\bin"
if exist "%XM%\mysqladmin.exe" (
  "%XM%\mysqladmin.exe" -u root -P 3307 --protocol=TCP ping >nul 2>&1
  if errorlevel 1 (
    echo Starting MySQL...
    start "XAMPP MySQL - keep open" /min "%XM%\mysqld.exe" --defaults-file="%XM%\my.ini" --port=3307 --standalone
    ping -n 8 127.0.0.1 >nul
  )
)
echo --- Installing packages...
call npm install
if errorlevel 1 exit /b 1
echo --- Updating database tables...
call npx prisma db push
if errorlevel 1 exit /b 1
echo.
echo === UPDATE COMPLETE. Start the website again (start-website.bat or: npm run dev)
exit /b 0
