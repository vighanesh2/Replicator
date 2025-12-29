#!/bin/bash
# Script to copy built applications to website/downloads directory

set -e

DIST_DIR="dist"
WEBSITE_DOWNLOADS="website/downloads"

# Create downloads directory if it doesn't exist
mkdir -p "$WEBSITE_DOWNLOADS"

echo "Copying built applications to website/downloads..."

# Copy macOS build - find any .dmg file
MAC_FILE=$(find "$DIST_DIR" -maxdepth 1 -name "Replicator-*.dmg" -type f | head -1)
if [ -n "$MAC_FILE" ]; then
    echo "Found macOS build: $MAC_FILE"
    cp "$MAC_FILE" "$WEBSITE_DOWNLOADS/"
    echo "✓ Copied macOS build: $(basename "$MAC_FILE")"
else
    echo "⚠ No macOS build found in $DIST_DIR"
fi

# Copy Windows build - find any .exe file
WIN_FILE=$(find "$DIST_DIR" -maxdepth 1 -name "Replicator Setup*.exe" -type f | head -1)
if [ -n "$WIN_FILE" ]; then
    echo "Found Windows build: $WIN_FILE"
    cp "$WIN_FILE" "$WEBSITE_DOWNLOADS/"
    echo "✓ Copied Windows build: $(basename "$WIN_FILE")"
else
    echo "⚠ No Windows build found in $DIST_DIR"
fi

echo ""
echo "Done! Built applications are now in $WEBSITE_DOWNLOADS"
echo "You can now deploy the website/ directory to your web server."
