@echo off
setlocal
cd /d "%~dp0"
for %%i in (Microsoft.Web.WebView2.Core.dll Microsoft.Web.WebView2.WinForms.dll WebView2Loader.dll) do if not exist "%%i" (
  echo Missing %%i. See README.md for WebView2 SDK setup.
  exit /b 1
)
set "ICON="
set "QA="
set "TARGET=SonicTide.exe"
if /I "%~1"=="--qa" (
  set "QA=/define:QA"
  set "TARGET=SonicTide.Check.exe"
)
if exist src\tide.ico set "ICON=/win32icon:src\tide.ico"
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /unsafe /optimize+ %QA% /target:winexe /platform:x86 /out:%TARGET% %ICON% /r:Microsoft.Web.WebView2.Core.dll /r:Microsoft.Web.WebView2.WinForms.dll /resource:src\index.html,index.html /resource:src\render.js,render.js /resource:src\app.js,app.js /resource:src\garden.js,garden.js /resource:src\effects.js,effects.js /resource:src\pipeline.js,pipeline.js src\App.cs src\Audio.cs
exit /b %errorlevel%




