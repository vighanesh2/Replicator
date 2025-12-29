#!/usr/bin/env python3
"""
Player module for replaying recorded OS-level input events.
"""

import argparse
import json
import os
import signal
import sys
import time
from pathlib import Path
from pynput import keyboard
from pynput.keyboard import Key
import pyautogui

# Safety setting
pyautogui.FAILSAFE = True
# Remove delays between actions for faster playback
pyautogui.PAUSE = 0

# Global state
playing = True
shutdown_requested = False

def signal_handler(signum, frame):
    """Handle interrupt signals gracefully."""
    global playing, shutdown_requested
    shutdown_requested = True
    playing = False
    print("\nSignal received - stopping playback...")

# Get recordings directory from environment variable or use default
# When bundled with PyInstaller, __file__ points to a temp directory, so we must use env var
def get_recordings_dir():
    """Get recordings directory - prefer env var, fallback for development only."""
    recordings_dir = os.environ.get('REPLICATOR_RECORDINGS_DIR')
    if recordings_dir:
        return Path(recordings_dir)
    
    # Fallback for development mode only (not when bundled)
    # Check if we're running as a PyInstaller bundle
    if getattr(sys, 'frozen', False) or (hasattr(sys, '_MEIPASS')):
        # Running as bundled executable - must have env var set
        print("Error: REPLICATOR_RECORDINGS_DIR environment variable not set", file=sys.stderr)
        sys.exit(1)
    
    # Development mode: use relative path from script location
    return Path(__file__).parent.parent / "recordings"

recordings_dir_path = get_recordings_dir()
stop_flag_file = recordings_dir_path / "stop.flag"


def map_key(key_str):
    """Map normalized key string to pyautogui key name."""
    # Handle special keys
    key_mapping = {
        "Key.enter": "enter",
        "Key.space": "space",
        "Key.tab": "tab",
        "Key.backspace": "backspace",
        "Key.esc": "esc",
        "Key.shift": "shift",
        "Key.ctrl": "ctrl",
        "Key.alt": "alt",
    }
    
    if key_str in key_mapping:
        return key_mapping[key_str]
    
    # For Key.* that aren't mapped, try to extract the name
    if key_str.startswith("Key."):
        # Try to use the key name directly (e.g., Key.f9 -> 'f9')
        key_name = key_str[4:]  # Remove "Key." prefix
        return key_name.lower()
    
    # For regular characters, return as-is
    return key_str


def check_stop_flag():
    """Check if stop flag file exists."""
    return stop_flag_file.exists()


def on_esc_press(key):
    """Handle ESC key press to stop playback."""
    global playing
    if key == Key.esc:
        print("\nESC pressed - stopping playback...")
        playing = False
        return False  # Stop listener


def load_recording(filepath):
    """Load a recording from file."""
    try:
        with open(filepath, 'r') as f:
            events = json.load(f)
        print(f"Loaded {len(events)} events from {filepath}")
        return events
    except FileNotFoundError:
        print(f"Error: Recording file not found: {filepath}", file=sys.stderr)
        sys.exit(1)
    except json.JSONDecodeError as e:
        print(f"Error: Invalid JSON in recording file: {e}", file=sys.stderr)
        sys.exit(1)
    except Exception as e:
        print(f"Error loading recording: {e}", file=sys.stderr)
        sys.exit(1)


def play_recording(events, speed=1.0):
    """Play back a recorded sequence of input events."""
    global playing
    
    for i, event in enumerate(events):
        if not playing:
            break
        
        # Check stop flag between events
        if check_stop_flag():
            print("\nStop flag detected - stopping playback...")
            playing = False
            break
        
        event_type = event.get("type")
        dt = event.get("dt", 0.0) / speed  # Adjust delay by speed
        
        # Wait before this event (except the first one)
        # Skip very small delays (< 0.001s) to improve performance at high speeds
        if i > 0 and dt > 0.001:
            time.sleep(dt)
        
        try:
            if event_type == "mouse_move":
                x = event.get("x", 0)
                y = event.get("y", 0)
                pyautogui.moveTo(x, y, duration=0)  # Instant movement
                
            elif event_type == "mouse_click":
                x = event.get("x", 0)
                y = event.get("y", 0)
                button = event.get("button", "left")
                pressed = event.get("pressed", False)
                
                # Move to position first (instant)
                pyautogui.moveTo(x, y, duration=0)
                
                # Convert button name to pyautogui format
                button_map = {
                    "left": "left",
                    "right": "right",
                    "middle": "middle"
                }
                pyautogui_button = button_map.get(button.lower(), "left")
                
                if pressed:
                    pyautogui.mouseDown(button=pyautogui_button)
                else:
                    pyautogui.mouseUp(button=pyautogui_button)
                    
            elif event_type == "key_press":
                key = event.get("key", "")
                pyautogui_key = map_key(key)
                pyautogui.keyDown(pyautogui_key)
                
            elif event_type == "key_release":
                key = event.get("key", "")
                pyautogui_key = map_key(key)
                pyautogui.keyUp(pyautogui_key)
                
        except Exception as e:
            print(f"Warning: Error executing event {i}: {e}", file=sys.stderr)
            continue


def countdown(seconds=2):
    """Display countdown before starting."""
    print(f"\nStarting playback in {seconds} seconds...")
    print("Move mouse to corner to trigger FAILSAFE and stop playback")
    for i in range(seconds, 0, -1):
        print(f"{i}...", end=" ", flush=True)
        time.sleep(1)
    print("\nPlaying...\n")


def main():
    """Main entry point."""
    global playing
    
    parser = argparse.ArgumentParser(
        description="Replay recorded input events"
    )
    parser.add_argument(
        "--speed",
        type=float,
        default=1.0,
        help="Replay speed multiplier (default: 1.0)"
    )
    parser.add_argument(
        "--loops",
        type=int,
        default=0,
        help="Number of loops (0 = infinite, default: 0)"
    )
    parser.add_argument(
        "--file",
        type=str,
        default=None,
        help="Recording file path (default: recordings/latest.json)"
    )
    
    args = parser.parse_args()
    
    # Determine recording file
    if args.file:
        recording_file = Path(args.file)
    else:
        # Use the recordings directory (already determined above)
        recording_file = recordings_dir_path / "latest.json"
    
    # Load recording
    events = load_recording(recording_file)
    
    if len(events) == 0:
        print("Warning: Recording is empty")
        return
    
    # Remove stop flag if it exists
    if stop_flag_file.exists():
        stop_flag_file.unlink()
        print("Removed existing stop flag")
    
    # Set up signal handlers for graceful shutdown
    signal.signal(signal.SIGINT, signal_handler)
    signal.signal(signal.SIGTERM, signal_handler)
    
    # Set up ESC key listener
    print("Press ESC at any time to stop playback")
    keyboard_listener = keyboard.Listener(on_press=on_esc_press)
    keyboard_listener.start()
    
    # Countdown
    countdown(2)
    
    # Play in loop
    loop_count = 0
    try:
        while playing and not shutdown_requested:
            loop_count += 1
            print(f"Loop {loop_count}...")
            
            playing = True  # Reset for new loop
            play_recording(events, speed=args.speed)
            
            # Check if we should continue looping
            if args.loops > 0 and loop_count >= args.loops:
                print(f"\nCompleted {args.loops} loop(s)")
                playing = False
                break
            
            if not playing:
                break
            
            # Small pause between loops
            if args.loops == 0 or loop_count < args.loops:
                time.sleep(0.5)
                
    except KeyboardInterrupt:
        print("\n\nInterrupted - stopping playback...")
        playing = False
    except pyautogui.FailSafeException:
        print("\n\nFAILSAFE triggered - stopping playback...")
        playing = False
    finally:
        try:
            keyboard_listener.stop()
            keyboard_listener.join(timeout=1.0)
        except Exception:
            pass  # Ignore errors during shutdown
        print("Playback stopped.")


if __name__ == "__main__":
    main()
