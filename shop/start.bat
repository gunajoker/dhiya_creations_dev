@echo off
setlocal EnableExtensions
rem ======================================================================
rem  Shop launcher: stops any running copy, then starts the API and website.
rem
rem    start.bat          your real MongoDB from server\.env (MONGO_URI, e.g. Atlas)  [default]
rem    start.bat local    local dev database with demo data (kept in server\.devdata)
rem    start.bat real     same as the default (kept so older habits still work)
rem    start.bat dry      only show what would be stopped/started
rem
rem  It stops only: windows it opened earlier, and whatever is listening on
rem  the two ports below. Other programs are left alone.
rem ======================================================================

set "ROOT=%~dp0"
set "API_PORT=5000"
set "WEB_PORT=5173"
set "MODE=real"
set "DRY="
for %%A in (%*) do (
  if /i "%%A"=="real" set "MODE=real"
  if /i "%%A"=="memory" set "MODE=memory"
  if /i "%%A"=="local" set "MODE=memory"
  if /i "%%A"=="dry" set "DRY=1"
)

if "%MODE%"=="real" (set "API_CMD=npm run dev") else (set "API_CMD=npm run dev:memory")

echo.
echo  Shop launcher  [database: %MODE%]
if defined DRY echo  *** DRY RUN: nothing will be stopped or started ***
echo.

rem ---------- 1. stop old copies ----------
echo [1/4] Stopping old servers...

rem a) windows this script opened on an earlier run (they carry a SHOP_DEV marker)
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'cmd.exe' -and $_.CommandLine -like '*SHOP_DEV=*' } | ForEach-Object { if ('%DRY%' -eq '1') { Write-Host ('  [dry] would close window PID ' + $_.ProcessId) } else { taskkill /PID $_.ProcessId /T /F | Out-Null; Write-Host ('  closed window PID ' + $_.ProcessId) } }"

rem b) anything still listening on the API / website ports (e.g. started by hand)
for %%P in (%API_PORT% %WEB_PORT%) do (
  for /f "tokens=5" %%A in ('netstat -ano ^| findstr /R /C:":%%P .*LISTENING"') do call :stop_pid %%A %%P
)

rem give Windows a moment to release the ports
if not defined DRY ping -n 3 127.0.0.1 >nul

rem ---------- 2. first-time setup ----------
echo [2/4] Checking packages...
if not exist "%ROOT%server\node_modules" (
  if defined DRY (echo   [dry] would run npm install in server) else (echo   installing server packages... & pushd "%ROOT%server" & call npm install & popd)
)
if not exist "%ROOT%client\node_modules" (
  if defined DRY (echo   [dry] would run npm install in client) else (echo   installing client packages... & pushd "%ROOT%client" & call npm install & popd)
)
if "%MODE%"=="real" if not exist "%ROOT%server\.env" echo   WARNING: server\.env not found - copy server\.env.example to server\.env and set MONGO_URI

rem ---------- 3. start both ----------
echo [3/4] Starting API server (%API_CMD%) and website (npm run dev)...
if defined DRY (
  echo   [dry] would open a window in server\ running: %API_CMD%
  echo   [dry] would open a window in client\ running: npm run dev
  goto :done
)
powershell -NoProfile -Command "Start-Process -WorkingDirectory '%ROOT%server' -FilePath cmd.exe -ArgumentList '/k','set SHOP_DEV=api& title Shop API& %API_CMD%'"
powershell -NoProfile -Command "Start-Process -WorkingDirectory '%ROOT%client' -FilePath cmd.exe -ArgumentList '/k','set SHOP_DEV=web& title Shop Website& npm run dev'"

rem ---------- 4. wait for the API, then open the browser ----------
echo [4/4] Waiting for the API (the local dev database can take ~20 seconds the first time)...
set /a TRIES=0
:wait
curl -s -f -o nul http://localhost:%API_PORT%/api/health && goto :ready
set /a TRIES+=1
if %TRIES% geq 90 goto :slow
ping -n 2 127.0.0.1 >nul
goto :wait

:slow
echo.
echo  The API did not answer within 90 seconds. Look at the "Shop API" window for the error
echo  (for example: cannot reach MongoDB, or the port is still in use).
goto :done

:ready
echo.
echo  API:      http://localhost:%API_PORT%
echo  Website:  http://localhost:%WEB_PORT%
if "%MODE%"=="memory" echo  Admin:    admin@shop.local / Admin@12345   ^(dev database - data is kept between restarts^)
start "" http://localhost:%WEB_PORT%

:done
echo.
echo  To restart everything, run start.bat again. To stop, close the two "Shop" windows.
endlocal
exit /b 0

rem ---------- helper: stop one process tree ----------
:stop_pid
rem %1 = PID, %2 = port it was listening on
if defined DRY (
  echo   [dry] would stop PID %1 ^(listening on port %2^)
  goto :eof
)
taskkill /PID %1 /T /F >nul 2>&1 && echo   stopped PID %1 ^(port %2^)
goto :eof
