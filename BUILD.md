# Building Replicator for Distribution

This guide explains how to build Replicator for macOS and Windows distribution.

## Prerequisites

- Node.js (v16 or higher)
- npm
- Python 3.7+ with pip
- For macOS builds: macOS with Xcode Command Line Tools
- For Windows builds: Windows machine or use GitHub Actions/CI

## Quick Build

For a complete build (Python executables + Electron app):

```bash
./build-all.sh
```

This will:
1. Build Python executables using PyInstaller
2. Build the Electron app
3. Copy builds to website/downloads

## Step-by-Step Build

### Step 1: Build Python Executables

First, build standalone Python executables:

**macOS/Linux:**
```bash
cd python
./build_executables.sh
```

**Windows:**
```bash
cd python
build_executables.bat
```

This creates standalone executables in `python/dist/` that don't require Python to be installed.

### Step 2: Build Electron App

```bash
cd app
npm run build:mac   # macOS
npm run build:win   # Windows
npm run build:all   # Both platforms
```

### Step 3: Copy to Website

```bash
./copy-builds.sh
```

## Output

Built applications will be in the `dist/` directory:

- **macOS**: `Replicator-1.0.0.dmg`
- **Windows**: `Replicator Setup 1.0.0.exe`

## Important Notes

- **No Python Required**: The bundled executables include Python and all dependencies, so end users don't need Python installed.
- **Permissions**: On macOS, users may need to allow accessibility permissions in System Preferences.
- **Code Signing**: For distribution outside the Mac App Store, you may want to code sign the macOS app.
- **Windows Installer**: The Windows build creates an NSIS installer that allows custom installation paths.

## Development vs Production

- **Development**: The app will use Python scripts if executables aren't found (requires Python + dependencies)
- **Production**: The app uses bundled executables (no Python required)

## Version Updates

To update the version:

1. Update `version` in `app/package.json`
2. Update version numbers in `website/index.html`
3. Rebuild executables and Electron app
4. Update download links

## CI/CD Builds

For automated builds, consider using:
- **GitHub Actions** for cross-platform builds
- **GitLab CI** or **CircleCI** for automated releases
