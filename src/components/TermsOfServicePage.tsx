import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Copyright,
  Globe,
  HardDrive,
  Scale,
  Shield,
  UserCheck,
  Youtube,
} from 'lucide-react';
import type { PageId } from '../types/studio';
import { BrandLogo } from './BrandLogo';

interface TermsOfServicePageProps {
  onNavigate: (page: PageId) => void;
}

export function TermsOfServicePage({ onNavigate }: TermsOfServicePageProps) {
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
              Terms of Service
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
          <Scale className="h-4 w-4 shrink-0" />
          <span>1. Use of SAINIWALAA Music Video Studio</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          By accessing or using SAINIWALAA Music Video Studio at{' '}
          <code className="font-mono text-slate-200 break-all">https://sainiwalaa-music-video-studio.web.app</code>, you agree to these Terms of Service. The application provides browser-based tools for audio mixing, music bundling, lyric/SRT timing, audio-reactive video rendering, MP4 export, and optional direct uploading to YouTube.
        </p>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <UserCheck className="h-4 w-4 shrink-0" />
          <span>2. User Account &amp; Google Authorization</span>
        </div>
        <ul className="text-xs sm:text-sm text-slate-300 space-y-2 list-disc pl-5 leading-relaxed">
          <li>
            SAINIWALAA Music Video Studio does not require a studio account or login for editing, mixing, bundling, or downloading MP4 videos locally.
          </li>
          <li>
            Connecting a Google/YouTube account via Google Identity Services is completely optional and authorizes uploads only for the Google account and YouTube channel you select during that session.
          </li>
          <li>
            You are responsible for safeguarding access to your device and browser session, and you may disconnect or revoke authorization anytime using <strong>Sign Out &amp; Revoke</strong> in the app or via your{' '}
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
          <Copyright className="h-4 w-4 shrink-0" />
          <span>3. Copyright &amp; User Content</span>
        </div>
        <ul className="text-xs sm:text-sm text-slate-300 space-y-2 list-disc pl-5 leading-relaxed">
          <li>
            You retain full ownership and responsibility for all audio files, vocals, lyrics, images, logos, video clips, subtitles, thumbnails, and exported MP4 videos you create, import, or upload.
          </li>
          <li>
            You represent and warrant that you own or hold valid rights, licenses, and permissions for any audio recordings, compositions, artwork, logos, or video footage you process, export, or publish using the studio.
          </li>
        </ul>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Youtube className="h-4 w-4 shrink-0" />
          <span>4. YouTube Publishing</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          When you choose to publish through the optional YouTube Upload page, your browser interacts directly with YouTube Data API v3. By using that feature, you also agree to be bound by the{' '}
          <a
            href="https://www.youtube.com/t/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-300 underline hover:text-amber-200"
          >
            YouTube Terms of Service
          </a>{' '}
          and acknowledge the{' '}
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-300 underline hover:text-amber-200"
          >
            Google Privacy Policy
          </a>
          . You are solely responsible for your video file selection, title, description, tags, hashtags, category, language, caption tracks, visibility settings (<strong>Private</strong>, <strong>Unlisted</strong>, or <strong>Public</strong>), and Made for Kids declarations.
        </p>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Globe className="h-4 w-4 shrink-0" />
          <span>5. Third-Party Services</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Certain capabilities depend on third-party infrastructure outside studio control, including Google Identity Services and YouTube Data API v3 (for optional sign-in and uploads), Google Fonts (for web typography), and jsDelivr or unpkg CDN (when downloading <code className="font-mono">@ffmpeg/core</code> WebAssembly fallback binaries during MP4 export). Use and availability of those third-party services are governed by their respective terms and network availability.
        </p>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <HardDrive className="h-4 w-4 shrink-0" />
          <span>6. Local Data &amp; Backups</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Project settings, Music Library metadata, and optional YouTube upload history are saved in your browser&apos;s <code className="font-mono text-amber-300">localStorage</code>, while larger audio, image, logo, video, mixer, and cached MP4 blobs are stored in your browser&apos;s <code className="font-mono text-amber-300">IndexedDB</code>. Clearing browser site data, using private/incognito browsing, changing devices, or reaching browser storage limits can permanently erase local data. JSON project backups store project settings rather than large audio/video binaries; always download finished MP4 exports and keep your own copies of source audio, artwork, and subtitles.
        </p>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Ban className="h-4 w-4 shrink-0" />
          <span>7. Acceptable Use</span>
        </div>
        <ul className="text-xs sm:text-sm text-slate-300 space-y-2 list-disc pl-5 leading-relaxed">
          <li>
            Do not use the studio to create, export, or upload infringing, unlawful, deceptive, abusive, or harmful material, or content that violates YouTube&apos;s Community Guidelines or applicable law.
          </li>
          <li>
            Do not misuse, reverse-engineer, bypass security controls on, or automate abusive traffic against the studio, Google OAuth, or YouTube API quotas.
          </li>
        </ul>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>8. Service Availability &amp; Disclaimer of Warranties</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          SAINIWALAA Music Video Studio is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis without warranties of any kind, whether express or implied, including fitness for a particular purpose, uninterrupted uptime, browser hardware/memory compatibility, third-party CDN availability, or YouTube API quota availability.
        </p>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Shield className="h-4 w-4 shrink-0" />
          <span>9. Limitation of Liability &amp; Changes to Terms</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          To the fullest extent permitted by applicable law, SAINIWALAA Music Video Studio and its maintainers shall not be liable for any indirect, incidental, consequential, or special damages, loss of local browser data, loss of revenue, or third-party platform/API interruptions arising from use of the studio. We may modify or discontinue features or update these Terms from time to time by updating the effective date on this page; continued use after updates constitutes acceptance of the revised Terms.
        </p>
        <div className="pt-2 flex flex-wrap items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => onNavigate('privacy')}
            className="w-full xs:w-auto px-3.5 py-2 min-h-[40px] rounded-lg bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/30 font-medium text-center"
          >
            Read Privacy Policy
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
