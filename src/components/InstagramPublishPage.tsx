import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Instagram,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { ExportedVideoResult, StudioSettings } from '../types/studio';
import { formatBytes, sanitizeText } from '../utils/security';
import { triggerMp4Download } from '../utils/videoExporter';

interface InstagramPublishPageProps {
  settings: StudioSettings;
  lastExportedVideo: ExportedVideoResult | null;
  onUpdateSettings: (next: StudioSettings) => void;
  onNavigateToStudio: () => void;
}

export function InstagramPublishPage({
  settings,
  lastExportedVideo,
  onUpdateSettings,
  onNavigateToStudio,
}: InstagramPublishPageProps) {
  const [manualHandle, setManualHandle] = useState(settings.defaultUsername || '');
  const [backendUrlInput, setBackendUrlInput] = useState(settings.instagramBackendUrl || '');
  const [caption, setCaption] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const backendConfigured = Boolean(
    settings.instagramBackendUrl && /^https:\/\//i.test(settings.instagramBackendUrl.trim()),
  );

  const handleSaveManualHandle = () => {
    const clean = sanitizeText(manualHandle, 50).replace(/^@+/, '');
    onUpdateSettings({
      ...settings,
      defaultUsername: clean ? `@${clean}` : '',
    });
    setStatusNotice(clean ? `Saved manual watermark handle @${clean}.` : 'Cleared manual handle.');
  };

  const handleSaveBackendUrl = () => {
    const trimmed = backendUrlInput.trim();
    if (trimmed && !/^https:\/\//i.test(trimmed)) {
      setStatusNotice('Backend endpoint URL must start with https://.');
      return;
    }
    onUpdateSettings({
      ...settings,
      instagramBackendUrl: trimmed,
    });
    setStatusNotice(
      trimmed
        ? 'Backend endpoint URL saved. Connect button requires live deployed OAuth + Meta App Review.'
        : 'Backend endpoint cleared. Manual Reels workflow remains active.',
    );
  };

  return (
    <div className="p-3.5 sm:p-6 max-w-[1100px] mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-lg sm:text-xl font-semibold text-white flex items-center gap-2">
            <Instagram className="h-5 w-5 text-amber-400" />
            Instagram Business & Reels Publishing
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Official Meta Instagram API only · Never asks for your Instagram password · Manual MP4 download always ready
          </p>
        </div>
      </div>

      {/* Honest Connection & Prerequisites Banner */}
      <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2">
        <div className="flex items-start gap-2.5 text-xs text-amber-100">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-amber-300">
              {backendConfigured
                ? 'Backend URL configured — Live Meta OAuth & App Review still required to publish.'
                : 'Backend not configured — Direct Instagram publishing is disabled (no fake login).'}
            </p>
            <p className="text-amber-100/85">
              Official Instagram Reels publishing requires a secure server-side backend holding your Meta App Secret, a Meta Developer App with Business Verification &amp; App Review for{' '}
              <code className="text-amber-200">instagram_business_basic</code> and{' '}
              <code className="text-amber-200">instagram_business_content_publish</code>, and temporary public HTTPS video hosting for the 3-step Graph API flow.
            </p>
          </div>
        </div>
      </div>

      {statusNotice && (
        <div className="px-3.5 py-2.5 rounded-lg bg-white/[0.05] border border-white/[0.1] text-xs text-slate-200">
          {statusNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Manual MP4 + @Username Fallback (100% Working Today) */}
        <div className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-4">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">Manual Reels Workflow (Ready Now)</h2>
          </div>

          <div className="space-y-2 text-xs">
            <label className="text-slate-400 block">
              Default Instagram @Username Watermark
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualHandle}
                onChange={(e) => setManualHandle(e.target.value)}
                placeholder="@yourhandle"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
              />
              <button
                type="button"
                onClick={handleSaveManualHandle}
                className="px-3.5 py-2 rounded-lg bg-amber-400 text-slate-950 font-semibold hover:bg-amber-300"
              >
                Save
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Used automatically on Shayari &amp; Affiliate Reels watermarks when posting manually.
            </p>
          </div>

          <div className="pt-3 border-t border-white/[0.06] space-y-2.5">
            <h3 className="text-xs font-semibold text-white">Latest Exported Video</h3>
            {lastExportedVideo ? (
              <div className="p-3 rounded-lg bg-[#080C17] border border-white/[0.08] space-y-2.5">
                <p className="text-xs font-medium text-white truncate">
                  {lastExportedVideo.fileName}
                </p>
                <p className="text-[11px] font-mono text-slate-400">
                  {lastExportedVideo.width}×{lastExportedVideo.height} · {formatBytes(lastExportedVideo.sizeBytes)} · {lastExportedVideo.duration.toFixed(1)}s
                </p>
                <button
                  type="button"
                  onClick={() => triggerMp4Download(lastExportedVideo.url, lastExportedVideo.fileName)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-amber-400 text-slate-950 font-semibold text-xs hover:bg-amber-300"
                >
                  <Download className="h-4 w-4" />
                  Download MP4 for Instagram Reels
                </button>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-[#080C17] border border-white/[0.08] space-y-2">
                <p className="text-xs text-slate-400">
                  No video exported yet in this session.
                </p>
                <button
                  type="button"
                  onClick={onNavigateToStudio}
                  className="text-xs font-medium text-amber-300 hover:text-amber-200"
                >
                  Open Video Studio to Export 9:16 MP4 →
                </button>
              </div>
            )}
          </div>

          <div className="space-y-1.5 text-xs">
            <label className="text-slate-400 block">Draft Reel Caption (Manual Copy)</label>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write caption, hashtags & affiliate disclosure..."
              className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
            />
          </div>
        </div>

        {/* Official Meta Backend Configuration */}
        <div className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-white">Official Meta API Connection</h2>
          </div>

          <div className="space-y-2 text-xs">
            <label className="text-slate-400 block">
              Secure Backend API Base URL (Optional)
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={backendUrlInput}
                onChange={(e) => setBackendUrlInput(e.target.value)}
                placeholder="https://your-backend.example.com/api/instagram"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
              />
              <button
                type="button"
                onClick={handleSaveBackendUrl}
                className="px-3.5 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white font-medium border border-white/[0.1]"
              >
                Save
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Never paste Meta App Secret or long-lived access tokens into the browser. Tokens remain server-side only.
            </p>
          </div>

          <button
            type="button"
            disabled
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-white/[0.06] text-slate-400 border border-white/[0.08] cursor-not-allowed"
          >
            <Instagram className="h-4 w-4" />
            Connect Instagram Business (Requires Live Backend)
          </button>

          <div className="pt-3 border-t border-white/[0.06] space-y-2 text-xs text-slate-300">
            <p className="font-semibold text-white">Required Prerequisites (Scaffold Ready)</p>
            <ul className="space-y-1.5 text-[11px] text-slate-400">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>Backend blueprint prepared in <code className="text-slate-200">backend/instagram-api-scaffold.ts</code> (not deployed).</span>
              </li>
              <li className="flex items-start gap-2">
                <ExternalLink className="h-3.5 w-3.5 text-slate-500 shrink-0 mt-0.5" />
                <span>Meta App with Business Login for Instagram &amp; approved <code className="text-slate-200">instagram_business_content_publish</code>.</span>
              </li>
              <li className="flex items-start gap-2">
                <ExternalLink className="h-3.5 w-3.5 text-slate-500 shrink-0 mt-0.5" />
                <span>Temporary public HTTPS MP4 staging URL (Reels: H.264/AAC, 9:16, 5–90s, ~25 posts/24h rolling API limit).</span>
              </li>
              <li className="flex items-start gap-2">
                <ExternalLink className="h-3.5 w-3.5 text-slate-500 shrink-0 mt-0.5" />
                <span>Firebase billing/Cloud Functions/Storage are NOT enabled — see <code className="text-slate-200">docs/INSTAGRAM_INFRASTRUCTURE_REPORT.md</code>.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
