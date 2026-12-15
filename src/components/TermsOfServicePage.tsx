import { AlertTriangle, ArrowLeft, Copyright, Scale, Shield, Youtube } from 'lucide-react';
import type { PageId } from '../types/studio';
import { BrandLogo } from './BrandLogo';

interface TermsOfServicePageProps {
  onNavigate: (page: PageId) => void;
}

export function TermsOfServicePage({ onNavigate }: TermsOfServicePageProps) {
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
          <Scale className="h-4 w-4" />
          1. Use of SAINIWALAA Music Video Studio
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          By accessing or using SAINIWALAA Music Video Studio, you agree to these Terms of Service. The studio provides browser-based tools for audio mixing, music bundling, lyric/SRT timing, audio-reactive video rendering, MP4 export, and optional direct publishing to YouTube.
        </p>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Copyright className="h-4 w-4" />
          2. Content Ownership &amp; Copyright Responsibility
        </div>
        <ul className="text-xs sm:text-sm text-slate-300 space-y-2 list-disc pl-5 leading-relaxed">
          <li>
            You retain full ownership and responsibility for all audio files, vocals, lyrics, images, logos, video clips, subtitles, and exported MP4 videos you create or import into the studio.
          </li>
          <li>
            You represent and warrant that you own or hold valid distribution rights and licenses for any music, artwork, or video content you mix, bundle, export, or upload through the application.
          </li>
          <li>
            You must not use the studio to infringe third-party copyrights, trademarks, or distribution agreements.
          </li>
        </ul>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Youtube className="h-4 w-4" />
          3. YouTube API Services &amp; Third-Party Terms
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          When you use the optional YouTube Direct Upload feature, you authenticate directly with Google and interact with YouTube Data API v3. By uploading videos or caption tracks to YouTube through this studio, you also agree to be bound by the{' '}
          <a
            href="https://www.youtube.com/t/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-300 underline hover:text-amber-200"
          >
            YouTube Terms of Service
          </a>{' '}
          and{' '}
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-300 underline hover:text-amber-200"
          >
            Google Privacy Policy
          </a>
          . You are solely responsible for your video metadata, visibility settings (Private, Unlisted, Public), and Made for Kids compliance.
        </p>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <AlertTriangle className="h-4 w-4" />
          4. Local Browser Storage &amp; Service Availability
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Because projects and cached media reside locally in your browser&apos;s <code className="font-mono text-amber-300">localStorage</code> and <code className="font-mono text-amber-300">IndexedDB</code>, private browsing sessions, browser resets, or device storage limits may erase local data. Always download finished MP4 files and export JSON backups for important sessions.
        </p>
      </section>

      <section className="p-5 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-display font-semibold text-base">
          <Shield className="h-4 w-4" />
          5. Disclaimer of Warranties
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          SAINIWALAA Music Video Studio is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of uninterrupted availability, third-party CDN uptime, or YouTube API quota availability.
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
