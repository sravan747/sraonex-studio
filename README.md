# Sraonex Studio — 3D Previs & Camera Visualizer

Offline-ready 3D cinema pre-visualization, 2D floor plan blocking, live camera viewfinder with color grading, keyframe animation, storyboard shot lists, and local WebM video export.

## Features

- **2D Floor Plan & Custom Set Builder**: Draw walls (solid, door, window, archway), roads, and measurements; snap to grid; toggle the 180-degree axis line; click any wall or road to edit/delete in the Inspector or double-click to remove.
- **104+ Procedural Assets & Cast**: Searchable library of grip, furniture, kitchen, office, decor, music, architecture, vehicles, and nature props, plus customizable Woman, Man, and Child performers and studio lights (Fresnel, Softbox, HMI, LED Panel).
- **3D Viewfinder & Spring Glide**: Optical camera simulation (sensor formats, focal length, anamorphic squeeze, T-Stop, ISO, shutter, ND, DoF readout), smooth spring-physics transitions between cameras, and real-time Color / B&W looks with grading sliders.
- **Timeline & Auto-Keyframing**: Press `K` to set keyframes, scrub and move objects to auto-update or insert keyframes at the playhead, delete keyframes via double-click, right-click, the `Del` button, or the Inspector keyframe list.
- **Offline Exports**: Generate graded Shot List snapshots and render 720p/1080p WebM videos (with optional multi-cam cuts and slate) completely locally. Save and load `.sraonex.json` project files.
- **Optional Server-Side AI Scene Director**: Generates 3D scenes, cast, props, and lighting only (UI modifications blocked), with 18+ and Terms confirmation plus Human Check.
- **Live Studio Rooms (Online) & Offline Solo**: Create or join free real-time rooms via code or `?room=CODE` link with optional passcode, View-Only default with Request Edit / Approve / Revoke / Lock / Kick, live chat, and encrypted peer-to-peer WebRTC voice & video. Solo studio stays 100% offline.
- **Installable PWA & Privacy Hardening**: Works offline after install, disables production sourcemaps, sanitizes imported files, and includes a Clear Draft on Tab Close mode.

## Local Development

```bash
npm install
cp .env.example .env
# Optional: set GEMINI_API_KEY in .env to enable AI Scene generation
npm run dev
```

The server runs on `http://localhost:3000` (with WebSocket live rooms at `/ws/room`).

## Production Build

```bash
npm run lint
npm run build
npm run start
```

## Deploying to Vercel

This project includes `vercel.json` and serverless API routes under `api/`:

1. Push the project to GitHub or import the extracted archive in Vercel.
2. Build command: `npm run build`, Output directory: `dist`.
3. Optional: add `GEMINI_API_KEY` under **Project Settings → Environment Variables** to enable the AI Scene generator.
4. For **Live Studio Rooms** (WebSockets), Vercel serverless functions do not keep persistent WebSocket servers open — run `npm run start` on a persistent Node host (e.g. Render, Railway, Fly.io) and set `VITE_COLLAB_WS_URL=wss://your-ws-host/ws/room` in Vercel. Solo offline mode works on Vercel with no extra server.
5. Deploy.
