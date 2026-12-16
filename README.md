# Aelume Offline Photobooth

Aelume is a warm, private, browser-based photo booth inspired by Korean four-cut studios. Guests can capture or upload photos, customize a strip, watch a virtual printer animation, export PNG/JPG, and save locally to IndexedDB. Optional account backup/share runs on a local Node/Express + SQLite server.

## Project Structure

- `client/` - React + Vite frontend (works as guest mode without backend)
- `server/` - Express + SQLite API for optional accounts, backups, and share links
- `Aelume_Photobooth_Prompt.docx` - original project brief

## Prerequisites

- Node.js 18+ (tested with Node 24)
- npm
- A webcam for camera capture (image upload fallback is available)

## Windows Setup

Open PowerShell in the project root:

```powershell
cd C:\Users\Admin\Downloads\Aelume-Offline-Photobooth

# 1) Install client deps
cd client
npm install

# 2) Install server deps
cd ..\server
npm install

# 3) Create server env file
Copy-Item .env.example .env
```

## Run Locally (Windows)

Start the backend (Terminal 1):

```powershell
cd C:\Users\Admin\Downloads\Aelume-Offline-Photobooth\server
npm run dev
```

Start the frontend (Terminal 2):

```powershell
cd C:\Users\Admin\Downloads\Aelume-Offline-Photobooth\client
npm run dev
```

Then open:

- Frontend: http://localhost:5173
- Backend health check: http://localhost:4000/api/health

The guest booth works even if the backend is not running. Account/gallery backup features require the backend.

## Core Guest Flow

1. Landing page -> Enter Booth
2. Choose layout + countdown + sound
3. Capture with camera or upload images
4. Review and retake individual shots
5. Customize (filter, frame color, caption/date, stickers)
6. Print animation
7. Download PNG/JPG or save to local gallery (IndexedDB)

## Optional Account Features

- Register/login (local SQLite)
- Upload/save finished strips to private account storage
- Create expiring share links (7 days, revocable)
- Delete account-saved photos

Notes:
- Photos are never uploaded automatically.
- Share links on localhost are only accessible on the same machine.
- For cross-device sharing, deploy over HTTPS and set `CLIENT_ORIGIN`/hosting appropriately.

## Manual Test Checklist

- [ ] Landing page loads and Enter Booth navigates to `/booth`
- [ ] Layout selection changes shot count (4/4/3/1)
- [ ] Camera permission prompt appears only after entering capture/start
- [ ] Denied camera permission shows friendly error and upload fallback works
- [ ] Countdown + multi-shot capture works and can be cancelled
- [ ] Individual retake replaces only selected shot
- [ ] Filters update preview and final export
- [ ] Frame color, caption, date toggle, stickers appear in preview and export
- [ ] PNG and JPG downloads work
- [ ] Virtual printer animation plays (and skip/reduced-motion behaves)
- [ ] Local gallery save/list/download/delete works (IndexedDB)
- [ ] Mobile layout has no horizontal overflow and controls are reachable
- [ ] Server starts, register/login/logout works
- [ ] Account photo upload/list/delete works
- [ ] Share link opens and expires/revokes correctly
- [ ] Private account photos are not accessible without auth

## Browser / Platform Limitations

- Camera access requires a secure context: `localhost` is OK for dev; production should use HTTPS.
- Camera device switching depends on browser/device support.
- iOS/Safari may require user gesture before audio playback (shutter sound).
- IndexedDB storage is browser/device-specific and can be cleared by browser storage policies.
- Large image uploads are limited to 10MB by the server.
- Localhost share links are not public.

## Security/Privacy Notes

- Camera tracks are stopped when leaving/switching capture.
- Uploaded account photos are stored outside `server/public` (private `server/uploads/`) and served only via authorized routes.
- Passwords are hashed with bcrypt.
- Session cookie is httpOnly (secure in production).
- Basic rate limiting is applied to auth endpoints.
