@echo off
REM Starts the site for testing on this computer. Keep this window open.
REM Everything shown in this window is also saved to dev-log.txt
cd /d "%~dp0"
set "XM=C:\xampp\mysql\bin"
if exist "%XM%\mysqladmin.exe" (
  "%XM%\mysqladmin.exe" -u root -P 3307 --protocol=TCP ping >nul 2>&1
  if errorlevel 1 (
    echo Starting MySQL...
    start "XAMPP MySQL - keep open" /min "%XM%\mysqld.exe" --defaults-file="%XM%\my.ini" --port=3307 --standalone
    ping -n 8 127.0.0.1 >nul
  )
)
if not exist ".env" copy /Y "local-settings.env.txt" ".env" >nul
echo.
echo Public site:  http://localhost:3000/bn
echo Admin panel:  http://localhost:3000/admin
echo (The first page takes 20-40 seconds to load. Keep this window open.)
echo.
start "" cmd /c "ping -n 25 127.0.0.1 >nul & start http://localhost:3000/bn"
powershell -NoProfile -ExecutionPolicy Bypass -Command "cmd /c 'npm run dev 2>&1' | Tee-Object -FilePath dev-log.txt"
echo.
echo The website stopped. If there is an error above, send it for help.
pause
