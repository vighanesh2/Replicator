#!/usr/bin/env python3
"""
Recorder module for capturing OS-level input events.
"""

import json
import os
import signal
import sys
import threading
import time
from pathlib import Path
from pynput import mouse, keyboard
from pynput.mouse import Button
from pynput.keyboard import Key

# Global state
recording = True
events = []
last_time = None
shutdown_requested = False
save_lock = threading.Lock()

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
output_file = recordings_dir_path / "latest.json"
stop_flag_file = recordings_dir_path / "stop.flag"


def normalize_key(key):
    """Normalize key to string format."""
    if isinstance(key, Key):
        return f"Key.{key.name}"
    elif hasattr(key, 'char') and key.char:
        return key.char
    else:
        return str(key)


def add_event(event_type, **kwargs):
    """Add an event to the list with timestamp."""
    global last_time
    
    if not recording:
        return
    
    current_time = time.perf_counter()
    dt = 0.0 if last_time is None else current_time - last_time
    last_time = current_time
    
    event = {
        "type": event_type,
        "dt": dt
    }
    event.update(kwargs)
    events.append(event)


def on_mouse_move(x, y):
    """Handle mouse move events."""
    add_event("mouse_move", x=int(x), y=int(y))


def on_mouse_click(x, y, button, pressed):
    """Handle mouse click events."""
    button_name = button.name if isinstance(button, Button) else str(button)
    add_event(
        "mouse_click",
        x=int(x),
        y=int(y),
        button=button_name,
        pressed=pressed
    )


def on_key_press(key):
    """Handle key press events."""
    if key == Key.f9:
        print("F9 pressed - stopping recording...")
        stop_recording()
        return False  # Stop listener
    
    normalized_key = normalize_key(key)
    add_event("key_press", key=normalized_key)


def on_key_release(key):
    """Handle key release events."""
    if not recording:
        return False  # Stop listener
    
    normalized_key = normalize_key(key)
    add_event("key_release", key=normalized_key)


def stdin_reader():
    """Read stdin in a separate thread for 'stop' command."""
    global shutdown_requested, recording
    try:
        while recording:
            line = sys.stdin.readline()
            if line:
                line = line.strip().lower()
                if line == "stop":
                    print("Stop command received via stdin - stopping recording...")
                    shutdown_requested = True
                    recording = False
                    # Save immediately when stop is received via stdin
                    if len(events) > 0:
                        print("Saving recording before stopping...")
                        save_recording()
                    break
    except Exception:
        # If stdin reading fails, just exit the thread
        pass

def periodic_saver():
    """Background thread that saves the recording periodically."""
    global recording, shutdown_requested
    while recording and not shutdown_requested:
        time.sleep(1.0)  # Save every second
        if recording and not shutdown_requested and len(events) > 0:
            save_recording()
    
    # Final save when stopping
    if len(events) > 0:
        save_recording()


def save_recording():
    """Save the current events to file (thread-safe)."""
    global events
    if len(events) == 0:
        return
    
    try:
        with save_lock:
            # Create a copy to avoid issues if events list is modified during save
            events_copy = list(events)
        
        output_file.parent.mkdir(parents=True, exist_ok=True)
        # Use atomic write: write to temp file then rename
        temp_file = output_file.with_suffix('.json.tmp')
        with open(temp_file, 'w') as f:
            json.dump(events_copy, f, indent=2)
            # Force flush to ensure data is written to disk
            f.flush()
            os.fsync(f.fileno())
        # Atomic rename - this is atomic on most filesystems
        temp_file.replace(output_file)
        # Sync the final file to ensure it's visible
        try:
            with open(output_file, 'r+b') as f:
                os.fsync(f.fileno())
        except Exception:
            pass  # Ignore if fsync fails
    except Exception as e:
        print(f"Error saving recording: {e}", file=sys.stderr)

def signal_handler(signum, frame):
    """Handle interrupt signals gracefully."""
    global shutdown_requested, recording
    shutdown_requested = True
    recording = False
    # Force save immediately on signal (synchronously)
    print(f"Signal {signum} received - saving recording...")
    save_recording()
    if output_file.exists():
        print(f"Recording saved to {output_file} (forced by signal)")
    else:
        print(f"Warning: Recording file not found after save attempt", file=sys.stderr)

def stop_recording():
    """Stop recording and save to file."""
    global recording
    
    if not recording:
        return
    
    recording = False
    print(f"Recording stopped. Captured {len(events)} events.")
    
    # Ensure recordings directory exists
    output_file.parent.mkdir(parents=True, exist_ok=True)
    
    # Save to file
    try:
        with open(output_file, 'w') as f:
            json.dump(events, f, indent=2)
        print(f"Events saved to {output_file}")
    except Exception as e:
        print(f"Error saving events: {e}", file=sys.stderr)
        sys.exit(1)


def start_recording():
    """Start recording input events."""
    global recording, events, last_time, shutdown_requested
    
    recording = True
    events = []
    last_time = None
    shutdown_requested = False
    
    # Ensure recordings directory exists
    output_file.parent.mkdir(parents=True, exist_ok=True)
    
    # Remove stop flag if it exists
    if stop_flag_file.exists():
        stop_flag_file.unlink()
    
    # Set up signal handlers for graceful shutdown
    signal.signal(signal.SIGINT, signal_handler)
    signal.signal(signal.SIGTERM, signal_handler)
    
    print("Starting recording...")
    print("Press F9 to stop recording")
    print("Or type 'stop' and press Enter to stop (if stdin is available)")
    
    # Set up mouse listener
    mouse_listener = mouse.Listener(
        on_move=on_mouse_move,
        on_click=on_mouse_click
    )
    
    # Set up keyboard listener
    keyboard_listener = keyboard.Listener(
        on_press=on_key_press,
        on_release=on_key_release
    )
    
    # Start listeners
    mouse_listener.start()
    keyboard_listener.start()
    
    # Start stdin reader thread (non-blocking)
    stdin_thread = threading.Thread(target=stdin_reader, daemon=True)
    try:
        stdin_thread.start()
    except Exception:
        print("Note: stdin input not available, use F9 to stop")
    
    # Start periodic saver thread (saves every second to ensure we don't lose data)
    saver_thread = threading.Thread(target=periodic_saver, daemon=False)
    saver_thread.start()
    
    # Wait while recording - check for stop flag file periodically
    try:
        while recording and not shutdown_requested:
            # Check for stop flag file
            if stop_flag_file.exists():
                print("Stop flag detected - stopping recording...")
                shutdown_requested = True
                recording = False
                # Save immediately and synchronously before breaking
                if len(events) > 0:
                    print("Saving recording before stopping...")
                    save_recording()
                break
            time.sleep(0.1)
    except KeyboardInterrupt:
        print("\nInterrupted - stopping recording...")
        shutdown_requested = True
    
    # Stop recording if shutdown was requested (e.g., from signal, not stop flag)
    if shutdown_requested:
        recording = False
    
    # Wait for periodic saver thread to finish (with longer timeout)
    try:
        saver_thread.join(timeout=5.0)
    except Exception:
        pass
    
    # Stop listeners
    try:
        mouse_listener.stop()
        keyboard_listener.stop()
        
        # Wait for listeners to finish (with timeout)
        mouse_listener.join(timeout=1.0)
        keyboard_listener.join(timeout=1.0)
    except Exception:
        pass  # Ignore errors during shutdown
    
    # Final save attempt if file doesn't exist yet
    if len(events) > 0:
        if not output_file.exists():
            print("Final save attempt...")
            save_recording()
        print(f"Recording stopped. Captured {len(events)} events.")
        if output_file.exists():
            print(f"Events saved to {output_file}")
        else:
            print(f"Error: Recording file was not saved to {output_file}", file=sys.stderr)
            sys.exit(1)
    else:
        print("No events recorded.")
        sys.exit(0)


if __name__ == "__main__":
    start_recording()
