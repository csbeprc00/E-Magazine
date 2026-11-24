@echo off
REM One-click database setup for XAMPP: creates .env, starts MySQL if needed,
REM creates the database, the tables and the starting data. Safe to run again.
cd /d "%~dp0"
call :main > setup-log.txt 2>&1
type setup-log.txt
echo.
echo (This log is also saved in setup-log.txt)
pause
exit /b

:main
echo === BEPRC e-Newsletter database setup  %date% %time%
echo Node version:
node -v
set "XM=C:\xampp\mysql\bin"
if not exist "%XM%\mysql.exe" (
  echo ERROR: XAMPP MySQL not found in %XM%
  exit /b 1
)
if not exist ".env" (
  copy /Y "local-settings.env.txt" ".env" >nul
  echo Created .env from local-settings.env.txt
) else (
  echo .env already exists - kept as it is
)
"%XM%\mysqladmin.exe" -u root -P 3307 --protocol=TCP ping >nul 2>&1
if errorlevel 1 (
  echo MySQL is not running - starting it...
  start "XAMPP MySQL - keep open" /min "%XM%\mysqld.exe" --defaults-file="%XM%\my.ini" --port=3307 --standalone
  ping -n 10 127.0.0.1 >nul
)
"%XM%\mysqladmin.exe" -u root -P 3307 --protocol=TCP ping
if errorlevel 1 (
  echo ERROR: MySQL is not running. Open the XAMPP Control Panel and click Start next to MySQL, then run this again.
  exit /b 1
)
"%XM%\mysql.exe" -u root -P 3307 --protocol=TCP -e "CREATE DATABASE IF NOT EXISTS beprc_newsletter CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
if errorlevel 1 (
  echo ERROR: could not create the database. If your MySQL root user has a password, put it in the DATABASE_URL line of .env
  exit /b 1
)
echo Database beprc_newsletter is ready.
echo --- Creating tables...
call npx prisma db push
if errorlevel 1 exit /b 1
echo --- Adding admin account, settings and the 3 issues...
call node prisma/seed.mjs
if errorlevel 1 exit /b 1
echo.
echo === SETUP COMPLETE. Now double-click start-dev.bat
exit /b 0
