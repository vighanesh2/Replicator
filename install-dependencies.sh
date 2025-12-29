#!/bin/bash
# Script to install Python dependencies for Replicator

echo "Installing Python dependencies for Replicator..."
echo ""

# Check if python3 is available
if ! command -v python3 &> /dev/null; then
    echo "Error: python3 is not installed."
    echo "Please install Python 3.7 or higher from https://www.python.org/"
    exit 1
fi

# Check if pip3 is available
if ! command -v pip3 &> /dev/null; then
    echo "Error: pip3 is not installed."
    echo "Please install pip for Python 3."
    exit 1
fi

echo "Python version: $(python3 --version)"
echo ""

# Install dependencies
echo "Installing pynput and pyautogui..."
pip3 install -r python/requirements.txt

if [ $? -eq 0 ]; then
    echo ""
    echo "✓ Dependencies installed successfully!"
    echo ""
    echo "You can now use Replicator."
else
    echo ""
    echo "✗ Failed to install dependencies."
    echo "You may need to run: sudo pip3 install -r python/requirements.txt"
    exit 1
fi

