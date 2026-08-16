@echo off
chcp 65001 > nul
echo ==========================================
echo  落雪音乐车机版 - 一键构建(2 步)
echo ==========================================
cd /d "%~dp0"

REM 第 1 步:装 node_modules
if not exist "node_modules" (
    echo [1/3] 装依赖(5-10 分钟)...
    call npm install --legacy-peer-deps --no-audit --no-fund
    if errorlevel 1 (
        echo npm install 失败!
        pause
        exit /b 1
    )
) else (
    echo [1/3] 已有依赖,跳过
)

REM 第 2 步:打 JS bundle
echo [2/3] 打 JS bundle(1-2 分钟)...
if not exist "android\app\src\main\assets" mkdir "android\app\src\main\assets"
call node node_modules\react-native\cli.js bundle --platform android --dev false --entry-file index.js --bundle-output android\app\src\main\assets\index.android.bundle --assets-dest android\app\src\main\res
if errorlevel 1 (
    echo bundle 失败!
    pause
    exit /b 1
)

REM 第 3 步:编译 APK
echo [3/3] 编译 APK(5-15 分钟)...
cd android
call gradlew.bat assembleRelease -PreactNativeArchitectures=armeabi-v7a,x86 --no-daemon

if errorlevel 1 (
    echo 编译失败,看上面的红字
    pause
    exit /b 1
)

echo.
echo ==========================================
echo  编译成功!
echo  APK 位置: android\app\build\outputs\apk\release\
echo ==========================================
dir /b "app\build\outputs\apk\release\*.apk" 2>nul
pause
