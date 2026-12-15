import { ArrowLeft, FileText, Lock, ShieldCheck, Youtube } from 'lucide-react';
import type { PageId } from '../types/studio';
import { BrandLogo } from './BrandLogo';

interface PrivacyPolicyPageProps {
  onNavigate: (page: PageId) => void;
}

export function PrivacyPolicyPage({ onNavigate }: PrivacyPolicyPageProps) {
  return (
    <div className="p-4 sm:p-8 max-w-[960px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <BrandLogo variant="sidebar" showSheen />
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              SAINIWALAA Music Video Studio
            </p>
            <h1 className="font-display text-[clamp(1.375rem,3.2vw,1.875rem)] font-bold text-white mt-0.5">
              Privacy Policy
            </h1>
            <p className="text-xs text-slate-400 mt-1 font-mono break-words">
              Effective Date: December 15, 2026 · App URL: https://sainiwalaa-music-video-studio.web.app
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 border border-white/[0.08] w-full xs:w-auto"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          Back to Studio
        </button>
      </div>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Lock className="h-4 w-4" />
          1. Local-First Audio &amp; Video Processing
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          SAINIWALAA Music Video Studio is a browser-based production application. Your MP3/WAV audio tracks, images, logos, background videos, lyrics/SRT files, and rendered MP4 exports are processed locally on your device using Web Audio API, HTML5 Canvas, WebCodecs, and WebAssembly. Audio and media files are never uploaded to any studio backend server.
        </p>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <ShieldCheck className="h-4 w-4" />
          2. Data Stored Locally in Your Browser
        </div>
        <ul className="text-xs sm:text-sm text-slate-300 space-y-2 list-disc pl-5 leading-relaxed">
          <li>
            <strong>Project Settings &amp; Preferences (<code className="font-mono text-amber-300">localStorage</code>):</strong> Stores visualizer layouts, colors, text overlays, SRT cues, public Google OAuth Web Client ID (if configured in Settings), and non-sensitive YouTube upload history (video title, video ID, URL, channel name, visibility, and timestamp).
          </li>
          <li>
            <strong>Cached Media Blobs (<code className="font-mono text-amber-300">IndexedDB</code>):</strong> Stores locally uploaded Music Library songs, project artwork/audio/video caches, and exported MP4 results solely inside your browser so you can resume work across refreshes.
          </li>
          <li>
            <strong>No Tracking or Analytics:</strong> This application does not run third-party advertising trackers, behavioral analytics, or hidden telemetry beacons.
          </li>
        </ul>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Youtube className="h-4 w-4" />
          3. Google OAuth 2.0 &amp; YouTube Data API v3 Usage
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Direct YouTube uploading is completely optional. When you choose to connect your Google/YouTube account via Google Identity Services, the application communicates directly between your browser and Google/YouTube APIs:
        </p>
        <ul className="text-xs sm:text-sm text-slate-300 space-y-2 list-disc pl-5 leading-relaxed">
          <li>
            <strong>Minimum Requested Scopes:</strong> Sign-in requests only <code className="font-mono text-amber-300 break-all">https://www.googleapis.com/auth/youtube.upload</code> to upload your selected MP4, metadata (title, description, tags, hashtags, category, language, visibility, Made for Kids), and optional thumbnail. If you choose to upload <code className="font-mono">.srt</code>/<code className="font-mono">.vtt</code> subtitle tracks, the app transparently requests incremental permission for <code className="font-mono text-amber-300 break-all">https://www.googleapis.com/auth/youtube.force-ssl</code>.
          </li>
          <li>
            <strong>In-Memory Token Handling:</strong> OAuth access tokens are kept strictly in JavaScript runtime memory for the active session and are automatically cleared upon expiration or when you click <strong>Sign Out &amp; Revoke</strong>. Access tokens, refresh tokens, and OAuth Client Secrets are never persisted to <code className="font-mono">localStorage</code>, <code className="font-mono">IndexedDB</code>, or external servers.
          </li>
          <li>
            <strong>Google API Limited Use Compliance:</strong> Information received from Google APIs is used strictly to perform user-initiated video, thumbnail, and caption uploads to the user&apos;s own YouTube channel and is never sold, shared, or used for advertising. You may review{' '}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-300 underline hover:text-amber-200"
            >
              Google&apos;s Privacy Policy
            </a>{' '}
            or revoke app access anytime from your{' '}
            <a
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-300 underline hover:text-amber-200"
            >
              Google Account Permissions
            </a>
            .
          </li>
        </ul>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <FileText className="h-4 w-4" />
          4. Your Controls &amp; Data Deletion
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          You can delete cached songs, projects, and exported videos at any time using the <strong>Storage Manager</strong>, <strong>Settings</strong>, or <strong>Clear History</strong> button on the YouTube Upload page, or by clearing site data in your browser.
        </p>
        <div className="pt-2 flex flex-wrap items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => onNavigate('terms')}
            className="w-full xs:w-auto px-3.5 py-2 min-h-[40px] rounded-lg bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/30 font-medium text-center"
          >
            Read Terms of Service
          </button>
          <button
            type="button"
            onClick={() => onNavigate('help')}
            className="w-full xs:w-auto px-3.5 py-2 min-h-[40px] rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 border border-white/[0.08] text-center"
          >
            Help &amp; About
          </button>
        </div>
      </section>
    </div>
  );
}
