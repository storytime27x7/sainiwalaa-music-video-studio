import { BookOpen, Cpu, Database, Lock, ShieldCheck, Youtube } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export function HelpPage() {
  return (
    <div className="p-4 sm:p-8 max-w-[960px] mx-auto space-y-6">
      <div className="group/brand flex items-start sm:items-center gap-3.5 min-w-0">
        <BrandLogo variant="sidebar" />
        <div className="min-w-0">
          <p className="flex flex-wrap items-baseline gap-x-1.5 text-xs tracking-wider uppercase">
            <span className="sainiwalaa-brand-text font-display font-bold">
              SAINIWALAA
            </span>
            <span className="font-semibold text-amber-400">
              Music Video Studio
            </span>
          </p>
          <h1 className="font-display text-[clamp(1.375rem,3.2vw,1.875rem)] font-bold text-white mt-0.5">
            About &amp; Help Guide
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
            No studio-owned backend servers or databases are used for core media processing. Certain optional third-party services are used as described below.
          </p>
          <p className="text-xs text-slate-400 mt-1 font-mono break-words">
            Updated: December 15, 2026 · App URL: https://sainiwalaa-music-video-studio.web.app
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-2.5">
          <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
            <Cpu className="h-4 w-4 shrink-0" />
            <span>Browser Audio, Canvas &amp; MP4 Rendering</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            MP3 and WAV audio decoding, waveform analysis, Audio Mixer stems, Music Bundle creation, HTML5 Canvas rendering, and MP4 export happen locally inside your browser on your device. Real-time previews use Web Audio API <code className="font-mono text-amber-300">AnalyserNode</code> FFT buffers, while MP4 exports use deterministic Radix-2 FFT analysis over trimmed PCM samples.
          </p>
          <p className="text-xs text-slate-300 leading-relaxed">
            When supported by your browser, MP4 export uses hardware-first <strong className="text-white">WebCodecs</strong> (<code className="font-mono text-amber-300">VideoEncoder</code> H.264 + <code className="font-mono text-amber-300">AudioEncoder</code> AAC) with <code className="font-mono text-amber-300">mp4-muxer</code> locally. If WebCodecs is unavailable or falls back, lazy-loaded single-thread <code className="font-mono text-amber-300">FFmpeg.wasm</code> downloads <code className="font-mono text-amber-300">@ffmpeg/core</code> WebAssembly files from jsDelivr or unpkg CDN when you start MP4 export (working without <code className="font-mono">SharedArrayBuffer</code> headers).
          </p>
          <p className="text-xs text-slate-400 leading-relaxed">
            <strong className="text-slate-200">Low-Memory Fallback:</strong> For audio tracks longer than 3 minutes or devices with 4 GB RAM, turn on <strong className="text-slate-200">Enable Low-Memory Export Mode by Default</strong> in Settings (caps default export to 720p at 24 FPS) or click <strong className="text-slate-200">Apply Compact Preset (480p · Small Size · 24 FPS)</strong> under Export Advanced Settings.
          </p>
        </section>

        <section className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-2.5">
          <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
            <Database className="h-4 w-4 shrink-0" />
            <span>Local Browser Storage (<code className="font-mono text-amber-300">localStorage</code> &amp; <code className="font-mono text-amber-300">IndexedDB</code>)</span>
          </div>
          <ul className="text-xs text-slate-300 space-y-2 leading-relaxed list-disc pl-4">
            <li>
              <strong className="text-white"><code className="font-mono text-amber-300">localStorage</code>:</strong> Stores lightweight studio data in your browser — project configurations (aspect format, FPS, template, visualizer, colors, text overlays, timed lyrics/SRT cues, timeline tracks), Studio Settings (including optional public Google OAuth Web Client ID), Music Library metadata (up to 5 songs), and optional non-sensitive YouTube upload history (up to 30 records).
            </li>
            <li>
              <strong className="text-white"><code className="font-mono text-amber-300">IndexedDB</code> (<code className="font-mono text-slate-400">sainiwalaa_studio_media_v1</code>):</strong> Stores larger binary media blobs locally on your device — active project audio, artwork/logos, background video clips, Music Library audio files, Audio Mixer stems, cached exported MP4 files, and temporary bundle items so work persists across refreshes.
            </li>
            <li>
              <strong className="text-white">No Ad Trackers:</strong> No studio-owned analytics, behavioral tracking, or advertising beacons run inside the studio.
            </li>
          </ul>
        </section>
      </div>

      <section className="p-4 sm:p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-2.5">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Lock className="h-4 w-4 shrink-0" />
          <span>Optional YouTube Upload &amp; OAuth Privacy</span>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          Google Identity Services and YouTube Data API v3 are completely optional and used only when you connect your YouTube/Google account. When you initiate a YouTube upload, your browser transfers only your selected MP4 video, metadata (title, description, tags, hashtags, category, language, visibility, Made for Kids), optional custom thumbnail, and optional <code className="font-mono">.srt</code>/<code className="font-mono">.vtt</code> caption track directly to Google/YouTube.
        </p>
        <p className="text-xs text-slate-300 leading-relaxed">
          OAuth access tokens stay strictly in JavaScript runtime memory for your active session and are cleared when expired or when you click <strong className="text-white">Sign Out &amp; Revoke</strong>. OAuth access tokens, refresh tokens, and Client Secrets are never stored in <code className="font-mono">localStorage</code>, <code className="font-mono">IndexedDB</code>, or frontend bundles.
        </p>
      </section>

      <section className="p-4 sm:p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Youtube className="h-4 w-4 shrink-0" />
          <span>YouTube Data API v3 OAuth Setup Instructions</span>
        </div>
        <ol className="text-xs text-slate-300 space-y-2 list-decimal pl-4 leading-relaxed">
          <li>
            Open Google Cloud Project <code className="font-mono text-amber-300 break-words">sainiwalaa-music-video-studio</code> (<code className="font-mono">624065254021</code>) and confirm <strong>YouTube Data API v3</strong> is enabled.
          </li>
          <li>
            Configure the OAuth consent screen with the minimum default scope <code className="font-mono text-amber-300 break-all">https://www.googleapis.com/auth/youtube.upload</code> (optional <code className="font-mono text-amber-300 break-all">https://www.googleapis.com/auth/youtube.force-ssl</code> is requested incrementally only when uploading SRT/VTT subtitles), and list approved tester Google accounts under <strong>Test users</strong> if the OAuth consent screen is in Testing mode.
          </li>
          <li>
            In OAuth 2.0 Client ID <strong>SAINIWALAA Music Video Studio Web Client</strong> (Web application), verify <strong>Authorized JavaScript origins</strong> includes <code className="font-mono text-amber-300 break-all">https://sainiwalaa-music-video-studio.web.app</code> (and <code className="font-mono break-all">http://localhost:3000</code> for local dev).
          </li>
          <li>
            Set only the public <strong>Web Client ID</strong> in <code className="font-mono text-amber-300">VITE_GOOGLE_CLIENT_ID</code> (build/GitHub variable or <code className="font-mono">.env</code>) or paste it on the Settings page. Never place <code className="font-mono">GOOGLE_CLIENT_SECRET</code> or any OAuth Client Secret in frontend code.
          </li>
        </ol>
      </section>

      <section className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-2.5">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <BookOpen className="h-4 w-4 shrink-0" />
          <span>Third-Party Infrastructure &amp; External Services</span>
        </div>
        <ul className="text-xs text-slate-300 space-y-1.5 leading-relaxed list-disc pl-4">
          <li>
            <strong>Google Fonts</strong> (<code className="font-mono text-slate-400">fonts.googleapis.com</code> / <code className="font-mono text-slate-400">fonts.gstatic.com</code>): loads Outfit, Plus Jakarta Sans, and JetBrains Mono stylesheets from Google infrastructure.
          </li>
          <li>
            <strong>jsDelivr / unpkg CDN</strong> (<code className="font-mono text-slate-400">cdn.jsdelivr.net</code> / <code className="font-mono text-slate-400">unpkg.com</code>): fetches <code className="font-mono">@ffmpeg/core</code> WebAssembly files on demand if FFmpeg.wasm fallback encoding runs during MP4 export.
          </li>
          <li>
            <strong>Google Identity Services &amp; YouTube Data API v3</strong>: optional services triggered only when you click to connect your Google/YouTube account and perform direct resumable uploads, metadata updates, optional thumbnails, or optional caption uploads.
          </li>
        </ul>
        <div className="pt-2 flex flex-wrap items-center gap-3 text-xs border-t border-white/[0.06]">
          <ShieldCheck className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          <span className="text-slate-400">Legal documents:</span>
          <a href="/privacy-policy" className="text-amber-300 underline hover:text-amber-200">
            Privacy Policy
          </a>
          <span className="text-slate-600">·</span>
          <a href="/terms-of-service" className="text-amber-300 underline hover:text-amber-200">
            Terms of Service
          </a>
        </div>
      </section>
    </div>
  );
}
