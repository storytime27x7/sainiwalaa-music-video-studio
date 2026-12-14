import { BookOpen, Cpu, Lock, Youtube } from 'lucide-react';

export function HelpPage() {
  return (
    <div className="p-5 sm:p-8 max-w-[960px] mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">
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

      <section className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Youtube className="h-4 w-4" />
          YouTube Data API v3 OAuth Setup Instructions
        </div>
        <ol className="text-xs text-slate-300 space-y-2 list-decimal pl-4 leading-relaxed">
          <li>Create or select a Google Cloud project in Google Cloud Console and enable <strong>YouTube Data API v3</strong>.</li>
          <li>Configure the OAuth consent screen (External or Testing) and add your test Google account if in Testing mode.</li>
          <li>Create an OAuth 2.0 Client ID of type <strong>Web application</strong>.</li>
          <li>Add your app origin (e.g., <code className="font-mono text-amber-300">http://localhost:3000</code> and your production origin) under <strong>Authorized JavaScript origins</strong>.</li>
          <li>Copy only the public <strong>Client ID</strong> into <code className="font-mono text-amber-300">.env</code> (<code className="font-mono">VITE_GOOGLE_CLIENT_ID</code>) or paste it on the Settings page. Never put a Client Secret in frontend code.</li>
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
