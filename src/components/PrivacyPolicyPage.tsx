import { ArrowLeft, Database, FileText, Globe, Lock, ShieldCheck, Youtube } from 'lucide-react';
import type { PageId } from '../types/studio';
import { BrandLogo } from './BrandLogo';

interface PrivacyPolicyPageProps {
  onNavigate: (page: PageId) => void;
}

export function PrivacyPolicyPage({ onNavigate }: PrivacyPolicyPageProps) {
  return (
    <div className="p-4 sm:p-8 max-w-[960px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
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
          <Lock className="h-4 w-4 shrink-0" />
          <span>1. Local Media Processing &amp; No Studio Backend Servers</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          SAINIWALAA Music Video Studio runs as a client-side web application without studio-owned backend servers or databases for media processing. During normal studio editing and rendering, your MP3/WAV audio tracks, images, logos, background videos, timed lyrics/SRT/VTT subtitles, Audio Mixer stems, Music Bundles, and rendered MP4 exports are processed locally in your browser using the Web Audio API, HTML5 Canvas, WebCodecs, and WebAssembly.
        </p>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Your media files remain on your device unless and until you explicitly connect your Google/YouTube account and choose to upload a video, metadata, thumbnail, or caption track to YouTube. Certain browser asset requests to external infrastructure (such as web fonts and fallback encoding binaries) also occur as disclosed in Section 4.
        </p>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Database className="h-4 w-4 shrink-0" />
          <span>2. Information Stored Locally in Your Browser</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          To keep your projects and media available across browser refreshes without a studio server, data is separated across two standard browser storage mechanisms on your device:
        </p>
        <ul className="text-xs sm:text-sm text-slate-300 space-y-2 list-disc pl-5 leading-relaxed">
          <li>
            <strong>Lightweight Metadata &amp; Settings (<code className="font-mono text-amber-300">localStorage</code>):</strong>
            <ul className="mt-1.5 space-y-1 list-[circle] pl-5 text-slate-300">
              <li>Project configurations and timelines (project name, format, FPS, template, audio metadata, logo placement, background styling, visualizer settings, effects, text overlays, timed lyrics/SRT cues, and timeline tracks).</li>
              <li>Studio Settings (default format, default FPS, low-memory export mode, auto-save toggle, and an optional public Google OAuth Web Client ID if entered in Settings).</li>
              <li>Music Library metadata for up to 5 saved songs (song name, singer, category, duration, file size, file name, MIME type, fingerprint, and upload timestamp).</li>
              <li>Optional non-sensitive YouTube Upload History for up to 30 uploads (video title, YouTube video ID, watch URL, channel title, channel ID, privacy status, category ID, language, Made for Kids flag, subtitle-uploaded flag, file name, file size, and upload timestamp).</li>
            </ul>
          </li>
          <li>
            <strong>Larger Binary Media Assets (<code className="font-mono text-amber-300">IndexedDB</code>):</strong> Stored in database <code className="font-mono text-amber-300">sainiwalaa_studio_media_v1</code> solely on your device, covering active project audio, artwork/background images, logos, and background videos (<code className="font-mono text-slate-400">media_blobs</code>), as well as Music Library audio files, Audio Mixer stems, cached exported MP4 videos, and temporary bundle items (<code className="font-mono text-slate-400">categorized_media</code>).
          </li>
          <li>
            <strong>No Advertising or Analytics Trackers:</strong> This application does not use third-party advertising networks, behavioral profiling scripts, or studio telemetry trackers.
          </li>
        </ul>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Youtube className="h-4 w-4 shrink-0" />
          <span>3. Google OAuth 2.0 &amp; YouTube Data API v3 (Optional)</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          YouTube sign-in and direct uploading are entirely optional; all audio editing, mixing, bundling, and MP4 export features work without signing in. If you choose to click <strong>Connect YouTube Channel</strong>, authentication and uploads take place directly between your browser and Google/YouTube servers via Google Identity Services and the YouTube Data API v3:
        </p>
        <ul className="text-xs sm:text-sm text-slate-300 space-y-2 list-disc pl-5 leading-relaxed">
          <li>
            <strong>Minimum Requested Scopes:</strong> Standard sign-in requests only <code className="font-mono text-amber-300 break-all">https://www.googleapis.com/auth/youtube.upload</code> so the browser can upload your selected MP4 video, user-edited metadata (title, description, tags, hashtags, category, language, visibility, Made for Kids setting), and optional custom thumbnail image directly to your chosen YouTube channel. If you enable uploading <code className="font-mono">.srt</code> or <code className="font-mono">.vtt</code> subtitle tracks, the studio requests incremental consent for <code className="font-mono text-amber-300 break-all">https://www.googleapis.com/auth/youtube.force-ssl</code> solely to upload that caption track.
          </li>
          <li>
            <strong>In-Memory Access Token Security:</strong> OAuth access tokens (and their expiration time and granted scope) remain strictly in JavaScript runtime memory for your active session and are cleared automatically on expiration or when you click <strong>Sign Out &amp; Revoke</strong>. OAuth access tokens, refresh tokens, and OAuth Client Secrets are never written to <code className="font-mono">localStorage</code>, <code className="font-mono">IndexedDB</code>, cookies, or any studio server.
          </li>
          <li>
            <strong>Google API Services User Data Policy &amp; Limited Use:</strong> SAINIWALAA Music Video Studio&apos;s use of information received from Google APIs adheres to the{' '}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-300 underline hover:text-amber-200"
            >
              Google API Services User Data Policy
            </a>
            , including the Limited Use requirements. Google/YouTube data is used solely to perform the user-requested video, thumbnail, and caption uploads to your channel, is never transferred to studio servers, and is never sold or used for advertising.
          </li>
        </ul>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Globe className="h-4 w-4 shrink-0" />
          <span>4. Third-Party Services &amp; Network Requests</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          While the studio does not operate its own processing backend, your browser interacts with the following third-party services under their respective privacy policies and terms:
        </p>
        <ul className="text-xs sm:text-sm text-slate-300 space-y-2 list-disc pl-5 leading-relaxed">
          <li>
            <strong>Google Fonts</strong> (<code className="font-mono text-slate-400">fonts.googleapis.com</code>, <code className="font-mono text-slate-400">fonts.gstatic.com</code>): Loads the <em>Outfit</em>, <em>Plus Jakarta Sans</em>, and <em>JetBrains Mono</em> stylesheets and font files from Google infrastructure.
          </li>
          <li>
            <strong>jsDelivr &amp; unpkg CDNs</strong> (<code className="font-mono text-slate-400">cdn.jsdelivr.net</code>, <code className="font-mono text-slate-400">unpkg.com</code>): When WebCodecs encoding is unavailable or falls back during MP4 export, the browser downloads <code className="font-mono">@ffmpeg/core</code> WebAssembly binaries on demand from jsDelivr or unpkg.
          </li>
          <li>
            <strong>Google Identity Services &amp; YouTube Data API v3</strong> (<code className="font-mono text-slate-400">accounts.google.com</code>, <code className="font-mono text-slate-400">www.googleapis.com</code>): Used only when you connect your Google account to upload videos, metadata, thumbnails, or optional captions directly to Google/YouTube. See{' '}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-300 underline hover:text-amber-200"
            >
              Google&apos;s Privacy Policy
            </a>
            .
          </li>
          <li>
            <strong>Static App Hosting:</strong> The static frontend bundle is served from Firebase Hosting at <code className="font-mono text-slate-300">https://sainiwalaa-music-video-studio.web.app</code>.
          </li>
        </ul>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>5. User Controls, Data Deletion &amp; Retention Notice</span>
        </div>
        <ul className="text-xs sm:text-sm text-slate-300 space-y-2 list-disc pl-5 leading-relaxed">
          <li>
            <strong>In-App Deletion Tools:</strong> You can delete temporary files, orphaned project media, mixer audio caches, or cached exported MP4s anytime in the <strong>Storage Manager</strong>; remove all saved local projects via <strong>Settings → Reset Local Projects</strong>; or erase upload history via <strong>Clear History</strong> on the YouTube Upload page.
          </li>
          <li>
            <strong>Revoking Google Access:</strong> Click <strong>Sign Out &amp; Revoke</strong> inside the YouTube Upload page or revoke access anytime in your{' '}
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
          <li>
            <strong>Local Browser Data Warning:</strong> Clearing browser site data/cache, using private/incognito windows, or hitting device storage quotas can permanently remove projects, Music Library songs, and media stored in <code className="font-mono">localStorage</code> and <code className="font-mono">IndexedDB</code>. Download completed MP4 videos and export JSON project backups for files you wish to keep.
          </li>
        </ul>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <FileText className="h-4 w-4 shrink-0" />
          <span>6. Policy Updates &amp; Related Documents</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          We may update this Privacy Policy to reflect technical or legal changes. When updated, the revised effective date at the top of this page will change accordingly.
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
