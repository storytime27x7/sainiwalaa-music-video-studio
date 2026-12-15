# SAINIWALAA Music Video Studio

A browser-first music video production studio built with React, TypeScript, Vite, Web Audio API, HTML5 Canvas, FFmpeg.wasm, and optional Google Identity Services + YouTube Data API v3 upload.

## Features

- **Audio Editor & Trimmer**: Load local MP3 or WAV files in browser memory, inspect peaks on an interactive waveform, scrub playback, adjust volume, and set trim start/end points.
- **Logo & Background Designer**: Upload PNG/JPG/WebP logos with 5 placement presets, size, and opacity; configure photo, video, gradient, or solid backgrounds with fit/crop and dim scrim controls.
- **6 Audio-Reactive Visualizers & 8 Effects**: Equalizer Bars, Audio Waveform, Circular Spectrum, Frequency Spectrum, Audio Pulse, and Animated Rings driven by real FFT/time-domain analysis, paired with Glow, Particles, Light Rays, Perimeter Music Bars, Moving Background, Smooth Zoom, Gradient Animation, and Sound-Reactive intensity.
- **Templates**: Static Video and Animated Video template presets with live animated Canvas previews.
- **Title, Typography & Synchronized Lyrics**: Customize Song Title, Singer, Album, Subtitle, Custom Text, fonts, animations, and import/edit/export `.srt` and `.lrc` timestamped lyrics.
- **Multi-Track Video Timeline**: Manage timing and visibility across 7 tracks (Audio, Background, Visualizer, FX & Lighting, Studio Logo, Title & Credits, Lyrics / Captions).
- **Browser-Based MP4 Export**: Lazy-loaded single-thread `FFmpeg.wasm` rendering H.264 + AAC `.mp4` files in `1920x1080` (YouTube Landscape), `1080x1920` (YouTube Shorts), or `1080x1080` (Square), with a 720p/24fps Low-Memory Fallback, cancellation, and container validation.
- **Optional YouTube Direct Upload**: Client-side Google OAuth 2.0 (Google Identity Services) and YouTube Data API v3 `videos.insert` resumable upload with Private visibility by default and in-memory-only access tokens.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Build & Verification

```bash
npm run lint
npm test
npm run build
```

## Optional YouTube OAuth Setup

1. Open [Google Cloud Console](https://console.cloud.google.com/) for project `sainiwalaa-music-video-studio` (`624065254021`).
2. Enable **YouTube Data API v3**.
3. Configure the OAuth consent screen with the minimum required scope `https://www.googleapis.com/auth/youtube.upload` and add your uploader Google accounts under **Test users** while in Testing mode.
4. In OAuth 2.0 Client **SAINIWALAA Music Video Studio Web Client** (**Web application**), verify **Authorized JavaScript origins** includes `https://sainiwalaa-music-video-studio.web.app` (and `http://localhost:3000` for local testing).
5. Copy only the public Web Client ID into `.env` (or configure `VITE_GOOGLE_CLIENT_ID` at build time, or paste it into the **Settings** page inside the app):
   ```env
   VITE_GOOGLE_CLIENT_ID="624065254021-YOUR_PUBLIC_CLIENT_ID.apps.googleusercontent.com"
   ```
   **Never place `GOOGLE_CLIENT_SECRET` in frontend code, Vite env vars, client bundles, or GitHub.**

## Privacy & Security

- Uploaded MP3, WAV, image, and video files stay strictly inside browser memory and are never uploaded automatically to any server.
- Project settings are saved locally in `localStorage` without media binaries or credentials.
- OAuth access tokens are stored in memory only and cleared on disconnect or tab close.
