# Replicator

A desktop application for recording and replaying OS-level input events using Electron for the UI and Python for input capture/playback.

## Project Structure

```
replicator/
├── app/                    # Electron application
│   ├── package.json        # Node.js dependencies and scripts
│   ├── main.js            # Electron main process
│   ├── preload.js         # Preload script (context bridge)
│   └── renderer/          # UI files
│       ├── index.html     # Main HTML
│       ├── renderer.js    # Renderer process script
│       └── styles.css     # Styles
├── python/                 # Python scripts
│   ├── requirements.txt   # Python dependencies
│   ├── recorder.py        # Input recording module
│   └── player.py          # Input playback module
└── recordings/            # Storage for recorded input sequences
```

## Prerequisites

- **Node.js** (v16 or higher)
- **npm** (comes with Node.js)
- **Python** (3.7 or higher)
- **pip** (Python package manager)

## Setup

### 1. Install Electron Dependencies

Navigate to the `app` directory and install Node.js dependencies:

```bash
cd app
npm install
```

### 2. Install Python Dependencies

Install Python dependencies using one of these methods:

**Option 1: Use the install script (recommended)**
```bash
./install-dependencies.sh  # macOS/Linux
# or
install-dependencies.bat    # Windows
```

**Option 2: Manual installation**
```bash
pip3 install -r python/requirements.txt
# or
pip install -r python/requirements.txt  # Windows
```

**Note:** The app requires `pynput` and `pyautogui` to be installed in your system Python environment.

## Running the Application

### Development Mode

From the `app` directory, run:

```bash
npm run dev
```

This will start the Electron application in development mode.

### Building

To build the application for distribution:

```bash
npm run build
```

For platform-specific builds:
- `npm run build:mac` - Build for macOS
- `npm run build:win` - Build for Windows
- `npm run build:all` - Build for both platforms

See `BUILD.md` for detailed build instructions and distribution setup.

## Features

- **Electron UI**: Modern desktop interface built with Electron
- **Context Isolation**: Secure communication between main and renderer processes
- **Python Backend**: OS-level input recording and playback capabilities
- **Modular Design**: Separated concerns between UI (Electron) and input handling (Python)

## Development

### Electron App

The Electron app uses:
- **Context Isolation**: Enabled for security (`contextIsolation: true`)
- **Preload Bridge**: `preload.js` exposes safe APIs to the renderer process
- **No Node Integration**: Renderer runs in a sandboxed environment

### Python Scripts

The Python modules (`recorder.py` and `player.py`) are placeholders for implementing:
- Input event capture (keyboard, mouse)
- Event serialization and storage
- Event playback functionality

## Distribution Website

A download website is included in the `website/` directory. After building the applications:

1. Copy built files to `website/downloads/`:
   ```bash
   ./copy-builds.sh
   ```
2. Deploy the `website/` directory to your web server

See `website/README.md` for deployment options.

## License

MIT

