@echo off
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 preview_server.py
) else (
  where python >nul 2>nul
  if not errorlevel 1 (
    python preview_server.py
  ) else (
    echo Python 3 is needed for this local preview.
    echo You can also serve the site folder with your usual static web server.
    pause
  )
)
