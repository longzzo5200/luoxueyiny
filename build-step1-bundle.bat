@echo off
chcp 65001 > nul
echo === 第 1 步:打 JS bundle ===
cd /d "%~dp0"
if not exist "node_modules" (
    echo 请先跑 npm install
    pause
    exit /b 1
)
if not exist "android\app\src\main\assets" mkdir "android\app\src\main\assets"
node node_modules\react-native\cli.js bundle --platform android --dev false --entry-file index.js --bundle-output android\app\src\main\assets\index.android.bundle --assets-dest android\app\src\main\res
if errorlevel 1 (
    echo bundle 失败!
    pause
    exit /b 1
)
echo === 第 1 步成功,bundle 打好 ===
dir "android\app\src\main\assets\index.android.bundle"
pause
