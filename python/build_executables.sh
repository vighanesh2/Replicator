#!/bin/bash
# Build standalone Python executables using PyInstaller

set -e

echo "Building Python executables with PyInstaller..."

# Install PyInstaller if not already installed
if ! python3 -c "import PyInstaller" 2>/dev/null; then
    echo "Installing PyInstaller..."
    pip3 install pyinstaller
fi

# Clean previous builds
rm -rf build dist __pycache__ *.spec

# Build recorder executable
echo "Building recorder executable..."
pyinstaller --onefile \
    --name recorder \
    --hidden-import pynput \
    --hidden-import pynput.mouse \
    --hidden-import pynput.keyboard \
    --hidden-import pynput._util \
    --hidden-import pynput._util.darwin \
    --hidden-import pynput._util.xorg \
    --hidden-import pynput._util.win32 \
    --hidden-import pyautogui \
    --collect-submodules pynput \
    --collect-all pynput \
    recorder.py

# Build player executable
echo "Building player executable..."
pyinstaller --onefile \
    --name player \
    --hidden-import pynput \
    --hidden-import pynput.keyboard \
    --hidden-import pynput._util \
    --hidden-import pynput._util.darwin \
    --hidden-import pynput._util.xorg \
    --hidden-import pynput._util.win32 \
    --hidden-import pyautogui \
    --collect-submodules pynput \
    --collect-all pynput \
    player.py

echo ""
echo "✓ Executables built successfully!"
echo "  - dist/recorder (or dist/recorder.exe on Windows)"
echo "  - dist/player (or dist/player.exe on Windows)"

