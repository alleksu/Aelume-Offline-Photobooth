# Aelume Photo Booth (Offline / Personal)

A simple offline photo booth (Korean 4-cut style). No server, no Vite, no build step.

## Run (recommended, for camera)
1. Double-click `run.cmd`
2. It opens http://localhost:5173
3. Keep the black window open while using it (Ctrl+C to stop)

> Camera needs `localhost` or HTTPS. Opening the file directly may block camera in some browsers; upload still works.

## Run without Node (no camera in some browsers)
- Double-click `index.html`
- If camera is blocked, use **Upload photos** (works offline).

## Features
- Layouts: Classic 4-cut, 2x2 grid, 3-shot strip, Polaroid
- 3/5/10s countdown, optional shutter sound
- Camera capture + upload fallback, retake individual shots
- Filters, frame color/pattern/border, caption/date, draggable stickers
- Export PNG/JPG (matches preview)
- Local gallery saved in your browser (localStorage)
- All photos stay on your device

## Tech Stack
- HTML5
- CSS3
- Vanilla JavaScript
- Canvas API (photo rendering/export)
- Web MediaDevices API (`getUserMedia` camera capture)
- Browser `localStorage` (local gallery)
- Node.js built-in `http` server (`serve.js`, optional for localhost camera support)

## Notes
- Gallery is stored in this browser on this device only.
- If browser storage is full, delete old gallery items.

&copy; Alex Belongilot. All rights reserved.
