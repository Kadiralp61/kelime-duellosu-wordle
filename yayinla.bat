@echo off
chcp 65001 >nul
cd /d "%~dp0"

rem Kelimeris yayin betigi: GitHub'a gonderir, derler ve canliya alir.
rem Bir adim basarisiz olursa durur; sonraki adimlar calismaz.

set "DAL="
for /f "delims=" %%b in ('git branch --show-current') do set "DAL=%%b"
if not "%DAL%"=="main" (
  set "HATA=main dalinda degilsiniz. Once 'git switch main' calistirin."
  goto :hata
)

echo [1/4] GitHub'a kaydediliyor ve gonderiliyor...
set "HATA=Dosyalar git'e eklenemedi."
git add .
if errorlevel 1 goto :hata

git diff --cached --quiet
if not errorlevel 1 (
  echo Kaydedilecek yeni degisiklik yok, devam ediliyor.
  goto :gonder
)
set "HATA=Degisiklikler kaydedilemedi (git commit)."
git commit -m "Guncelleme %date% %time%"
if errorlevel 1 goto :hata

:gonder
set "HATA=GitHub'a gonderilemedi (git push). GitHub'da yeni degisiklik varsa once 'git pull' calistirin."
git push origin main
if errorlevel 1 goto :hata

echo.
echo [2/4] Paketler kontrol ediliyor...
set "HATA=Paketler yuklenemedi (npm install)."
call npm install
if errorlevel 1 goto :hata

echo.
echo [3/4] Proje derleniyor (build)...
set "HATA=Proje derlenemedi (npm run build)."
call npm run build
if errorlevel 1 goto :hata

echo.
echo [4/4] Cloudflare uzerinden canliya aliniyor...
set "HATA=Canliya alma basarisiz oldu (wrangler deploy)."
call npx --yes wrangler deploy --config .output/server/wrangler.json
if errorlevel 1 goto :hata

echo.
echo ISLEM TAMAM! Kelimeris canliya alindi.
pause
exit /b 0

:hata
echo.
echo ISLEM DURDU: %HATA%
echo Yayin tamamlanmadi. Ayrintilar yukaridaki satirlarda.
pause
exit /b 1
