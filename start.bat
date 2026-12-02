@echo off
rem SeedPage on this computer, in the browser (as AEM's quickstart): double-click it.
rem Settings of this computer, if any, in seedpage.env beside it. Closing this window or Ctrl+C stops SeedPage.
cd /d "%~dp0"
where node >nul 2>nul || (echo SeedPage needs Node.js 20 or later, with npm: https://nodejs.org & pause & exit /b 1)
where npm >nul 2>nul || (echo SeedPage needs Node.js 20 or later, with npm: https://nodejs.org & pause & exit /b 1)
rem cms.env: the file's name before SeedPage
for %%f in (cms.env seedpage.env) do if exist %%f for /f "usebackq eol=# tokens=1,* delims==" %%a in ("%%f") do set "%%a=%%b"
rem a recent enough Node, and its packages installed as package-lock.json has them (npm install when due)
node scripts\check-setup.js
if errorlevel 4 (pause & exit /b 1)
if errorlevel 3 (call npm install || (pause & exit /b 1)) else if errorlevel 1 (pause & exit /b 1)
node src\start.js %*
if errorlevel 1 pause
