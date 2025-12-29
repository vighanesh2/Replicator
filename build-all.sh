#!/bin/bash
# Build script that creates Python executables and then builds the Electron app

set -e

echo "=========================================="
echo "Building Replicator for Distribution"
echo "=========================================="
echo ""

# Step 1: Build Python executables
echo "Step 1: Building Python executables..."
cd python
./build_executables.sh
cd ..

# Step 2: Build Electron app
echo ""
echo "Step 2: Building Electron app..."
cd app
npm run build:mac
cd ..

# Step 3: Copy to website
echo ""
echo "Step 3: Copying builds to website..."
./copy-builds.sh

echo ""
echo "=========================================="
echo "Build complete!"
echo "=========================================="
echo "Built applications are in:"
echo "  - dist/Replicator-1.0.0.dmg"
echo "  - website/downloads/Replicator-1.0.0.dmg"
echo ""

