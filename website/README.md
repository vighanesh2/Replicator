# Replicator Website

This directory contains the download website for Replicator.

## Structure

```
website/
├── index.html          # Main download page
└── downloads/          # Place built applications here
    ├── Replicator-1.0.0.dmg
    └── Replicator Setup 1.0.0.exe
```

## Setup

1. Build the applications (see `../BUILD.md`)
2. Copy built files to `downloads/`:
   ```bash
   cp ../dist/Replicator-1.0.0.dmg downloads/
   cp "../dist/Replicator Setup 1.0.0.exe" downloads/
   ```
3. Host this directory on a web server

## Local Testing

You can test the website locally using Python's HTTP server:

```bash
# Python 3
python3 -m http.server 8000

# Then visit http://localhost:8000
```

Or using Node.js:

```bash
npx http-server -p 8000
```

## Deployment

You can deploy this to:
- **GitHub Pages**: Push to a `gh-pages` branch
- **Netlify**: Drag and drop the `website/` folder
- **Vercel**: Deploy the `website/` directory
- **Any static hosting**: Upload the contents of `website/`

## Updating Downloads

When you release a new version:

1. Update version in `../app/package.json`
2. Build new applications
3. Copy new files to `downloads/`
4. Update version numbers in `index.html`
5. Update download links if filenames changed

