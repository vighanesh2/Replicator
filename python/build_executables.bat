@echo off
REM Build standalone Python executables using PyInstaller (Windows)

echo Building Python executables with PyInstaller...

REM Install PyInstaller if not already installed
python -c "import PyInstaller" 2>nul
if errorlevel 1 (
    echo Installing PyInstaller...
    pip install pyinstaller
)

REM Clean previous builds
if exist build rmdir /s /q build
if exist dist rmdir /s /q dist
if exist __pycache__ rmdir /s /q __pycache__
del /q *.spec 2>nul

REM Build recorder executable
echo Building recorder executable...
pyinstaller --onefile ^
    --name recorder ^
    --hidden-import pynput ^
    --hidden-import pynput.mouse ^
    --hidden-import pynput.keyboard ^
    --hidden-import pynput._util ^
    --hidden-import pynput._util.darwin ^
    --hidden-import pynput._util.xorg ^
    --hidden-import pynput._util.win32 ^
    --hidden-import pyautogui ^
    --collect-submodules pynput ^
    --collect-all pynput ^
    recorder.py

REM Build player executable
echo Building player executable...
pyinstaller --onefile ^
    --name player ^
    --hidden-import pynput ^
    --hidden-import pynput.keyboard ^
    --hidden-import pynput._util ^
    --hidden-import pynput._util.darwin ^
    --hidden-import pynput._util.xorg ^
    --hidden-import pynput._util.win32 ^
    --hidden-import pyautogui ^
    --collect-submodules pynput ^
    --collect-all pynput ^
    player.py

echo.
echo Executables built successfully!
echo   - dist\recorder.exe
echo   - dist\player.exe
pause

