@echo off
REM Script to install Python dependencies for Replicator (Windows)

echo Installing Python dependencies for Replicator...
echo.

REM Check if python is available
python --version >nul 2>&1
if errorlevel 1 (
    echo Error: Python is not installed or not in PATH.
    echo Please install Python 3.7 or higher from https://www.python.org/
    pause
    exit /b 1
)

REM Check if pip is available
pip --version >nul 2>&1
if errorlevel 1 (
    echo Error: pip is not installed.
    echo Please install pip for Python.
    pause
    exit /b 1
)

echo Python version:
python --version
echo.

REM Install dependencies
echo Installing pynput and pyautogui...
pip install -r python\requirements.txt

if errorlevel 1 (
    echo.
    echo Failed to install dependencies.
    echo You may need to run as administrator.
    pause
    exit /b 1
) else (
    echo.
    echo Dependencies installed successfully!
    echo.
    echo You can now use Replicator.
    pause
)

