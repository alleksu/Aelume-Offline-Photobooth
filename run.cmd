@echo off
cd /d "%~dp0"
echo Starting Aelume Photo Booth...
echo.
echo Open this in your browser: http://localhost:5173
echo (Keep this window open. Press Ctrl+C to stop.)
echo.
where node >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:5173
  node serve.js
) else (
  echo Node.js not found. Opening index.html directly...
  start "" "%~dp0index.html"
  echo If camera does not work from file://, install Node.js and run this again.
  pause
)
