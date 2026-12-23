@echo off
setlocal
if not exist "%~dp0backend\.venv\Scripts\python.exe" (
  echo Backend environment missing. Follow README.md setup first.
  pause
  exit /b 1
)
if not exist "%~dp0frontend\node_modules\next" (
  echo Frontend dependencies missing. Follow README.md setup first.
  pause
  exit /b 1
)
powershell.exe -NoProfile -Command "try { $h=Invoke-RestMethod 'http://127.0.0.1:8000/api/health' -TimeoutSec 2; if ($h.status -eq 'ok') { exit 0 } } catch {}; exit 1"
if errorlevel 1 start "LexIndia API" /D "%~dp0backend" "%~dp0backend\.venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
powershell.exe -NoProfile -Command "try { $h=Invoke-RestMethod 'http://127.0.0.1:3000/backend-api/health' -TimeoutSec 2; if ($h.status -eq 'ok') { exit 0 } } catch {}; exit 1"
if errorlevel 1 start "LexIndia Web" /D "%~dp0frontend" node.exe node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3000
echo Waiting for the portal...
powershell.exe -NoProfile -Command "for ($i=0; $i -lt 45; $i++) { try { $h=Invoke-RestMethod 'http://127.0.0.1:8000/api/health' -TimeoutSec 2; $w=Invoke-WebRequest 'http://127.0.0.1:3000/backend-api/health' -TimeoutSec 3 -UseBasicParsing; if ($h.status -eq 'ok' -and $w.StatusCode -eq 200) { exit 0 } } catch {}; Start-Sleep -Seconds 1 }; exit 1"
if errorlevel 1 (
  echo Startup failed. Check the LexIndia API and Web windows for details.
  pause
  exit /b 1
)
start "" "http://127.0.0.1:3000"
echo Portal ready at http://127.0.0.1:3000
