import { BookOpen, Cpu, Lock, Youtube } from 'lucide-react';

export function HelpPage() {
  return (
    <div className="p-4 sm:p-8 max-w-[960px] mx-auto space-y-6">
      <div>
        <h1 className="font-display text-[clamp(1.25rem,2.6vw,1.5rem)] font-bold text-white">
          About SAINIWALAA Music Video Studio
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Independent browser-first music video production studio. No external servers, trackers, or database dependencies.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-2.5">
          <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
            <Cpu className="h-4 w-4" />
            Browser Audio & MP4 Rendering
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Audio files (MP3 / WAV) are decoded locally via the Web Audio API. Real-time previews use <code className="font-mono text-amber-300">AnalyserNode</code> FFT buffers, while MP4 export uses deterministic Radix-2 FFT analysis over your trimmed PCM samples paired with HTML5 Canvas rendering and lazy-loaded single-thread <code className="font-mono text-amber-300">FFmpeg.wasm</code> (H.264 + AAC).
          </p>
          <p className="text-xs text-slate-400 leading-relaxed">
            Note: Single-thread FFmpeg.wasm fetches core WebAssembly binaries from jsDelivr/unpkg CDN when you start an export, and works without <code className="font-mono">SharedArrayBuffer</code> headers. For tracks longer than 3 minutes or devices with 4 GB RAM, enable Low-Memory Fallback (720p / 24 FPS).
          </p>
        </section>

        <section className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-2.5">
          <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
            <Lock className="h-4 w-4" />
            Privacy & Security Model
          </div>
          <ul className="text-xs text-slate-300 space-y-1.5 leading-relaxed list-disc pl-4">
            <li>MP3, WAV, logo, and video files never upload to any studio backend.</li>
            <li>Only lightweight project settings (visualizer, colors, text, SRT cues) are stored in browser <code className="font-mono">localStorage</code>.</li>
            <li>No analytics, telemetry beacons, or hidden third-party trackers.</li>
            <li>YouTube OAuth access tokens stay strictly in JavaScript memory and are never saved to disk or storage.</li>
          </ul>
        </section>
      </div>

      <section className="p-4 sm:p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Youtube className="h-4 w-4 shrink-0" />
          <span>YouTube Data API v3 OAuth Setup Instructions</span>
        </div>
        <ol className="text-xs text-slate-300 space-y-2 list-decimal pl-4 leading-relaxed">
          <li>Open Google Cloud Project <code className="font-mono text-amber-300 break-words">sainiwalaa-music-video-studio</code> (<code className="font-mono">624065254021</code>) and confirm <strong>YouTube Data API v3</strong> is enabled.</li>
          <li>Configure the OAuth consent screen with the minimum default scope <code className="font-mono text-amber-300 break-all">https://www.googleapis.com/auth/youtube.upload</code> (optional <code className="font-mono text-amber-300">youtube.force-ssl</code> is requested only when uploading SRT/VTT subtitles), and add your uploader Google accounts under <strong>Test users</strong> while in Testing mode.</li>
          <li>In OAuth 2.0 Client ID <strong>SAINIWALAA Music Video Studio Web Client</strong> (Web application), verify <strong>Authorized JavaScript origins</strong> includes <code className="font-mono text-amber-300 break-all">https://sainiwalaa-music-video-studio.web.app</code> (and <code className="font-mono break-all">http://localhost:3000</code> for local dev).</li>
          <li>Set only the public <strong>Web Client ID</strong> in <code className="font-mono text-amber-300">VITE_GOOGLE_CLIENT_ID</code> (build/GitHub variable or <code className="font-mono">.env</code>) or paste it on the Settings page. Never place <code className="font-mono">GOOGLE_CLIENT_SECRET</code> in frontend code.</li>
        </ol>
      </section>

      <section className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-2">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <BookOpen className="h-4 w-4" />
          External Services Used
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          1. <strong>jsDelivr / unpkg CDN</strong> (only during MP4 export): loads <code className="font-mono">@ffmpeg/core</code> WebAssembly encoder.<br />
          2. <strong>Google Identity Services &amp; YouTube Data API v3</strong> (optional, only when you click Connect YouTube Channel): authenticates and performs resumable uploads directly from your browser to YouTube.<br />
          3. <strong>Google Fonts</strong>: loads Outfit, Plus Jakarta Sans, and JetBrains Mono stylesheets.
        </p>
      </section>
    </div>
  );
}
