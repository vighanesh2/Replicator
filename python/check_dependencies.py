#!/usr/bin/env python3
"""
Check if required Python dependencies are installed.
"""

import sys

def check_dependencies():
    """Check if all required dependencies are installed."""
    missing = []
    
    try:
        import pynput
    except ImportError:
        missing.append("pynput")
    
    try:
        import pyautogui
    except ImportError:
        missing.append("pyautogui")
    
    if missing:
        print(f"Missing dependencies: {', '.join(missing)}", file=sys.stderr)
        print("\nTo install missing dependencies, run:", file=sys.stderr)
        print(f"  pip3 install {' '.join(missing)}", file=sys.stderr)
        return False
    
    print("All dependencies are installed.")
    return True

if __name__ == "__main__":
    success = check_dependencies()
    sys.exit(0 if success else 1)

