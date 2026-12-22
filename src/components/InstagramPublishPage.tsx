import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Instagram,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { ExportedVideoResult, StudioProject, StudioSettings } from '../types/studio';
import {
  INSTAGRAM_FEATURE_AUDIT,
  INSTAGRAM_PREREQUISITES,
  INSTAGRAM_WORKFLOW_STEPS,
  formatInstagramCaption,
  validateReelForInstagram,
  type InstagramAuditStatus,
} from '../utils/instagramValidator';
import { formatBytes, sanitizeText } from '../utils/security';
import { triggerMp4Download } from '../utils/videoExporter';

interface InstagramPublishPageProps {
  settings: StudioSettings;
  lastExportedVideo: ExportedVideoResult | null;
  project?: StudioProject;
  onUpdateSettings: (next: StudioSettings) => void;
  onNavigateToStudio: () => void;
}

function getAuditBadgeClass(status: InstagramAuditStatus): string {
  if (status === 'Fully implemented') {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  }
  if (status === 'Partially implemented') {
    return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  }
  if (status === 'Blocked by Meta permissions or configuration') {
    return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  }
  return 'bg-slate-700/40 text-slate-300 border-white/[0.1]';
}

export function InstagramPublishPage({
  settings,
  lastExportedVideo,
  project,
  onUpdateSettings,
  onNavigateToStudio,
}: InstagramPublishPageProps) {
  const [manualHandle, setManualHandle] = useState(settings.defaultUsername || '');
  const [backendUrlInput, setBackendUrlInput] = useState(settings.instagramBackendUrl || '');
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [disclosure, setDisclosure] = useState('');
  const [confirmReady, setConfirmReady] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const backendConfigured = Boolean(
    settings.instagramBackendUrl && /^https:\/\//i.test(settings.instagramBackendUrl.trim()),
  );

  const validation = useMemo(
    () => validateReelForInstagram(lastExportedVideo),
    [lastExportedVideo],
  );

  const formattedCaption = useMemo(
    () => formatInstagramCaption(caption, hashtags, disclosure),
    [caption, hashtags, disclosure],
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
        ? 'Backend endpoint URL saved. Connect & publish still require a live deployed backend with Meta App Review.'
        : 'Backend endpoint cleared. Manual Reels workflow remains ready.',
    );
  };

  const handleCopyCaption = async () => {
    if (!formattedCaption) {
      setStatusNotice('Enter a caption, hashtags, or disclosure first.');
      return;
    }
    try {
      await navigator.clipboard.writeText(formattedCaption);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2000);
    } catch {
      setStatusNotice('Clipboard access blocked. Select and copy the caption text manually.');
    }
  };

  const getStepStatus = (step: number): 'ready' | 'pending' | 'blocked' => {
    if (step === 1 || step === 2 || step === 7 || step === 8) return 'blocked';
    if (step === 3) return validation.valid ? 'ready' : 'pending';
    if (step === 4) return formattedCaption ? 'ready' : 'pending';
    if (step === 5) return lastExportedVideo ? 'ready' : 'pending';
    if (step === 6) return confirmReady && validation.valid ? 'ready' : 'pending';
    return 'pending';
  };

  return (
    <div className="p-3.5 sm:p-6 max-w-[1200px] mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-lg sm:text-xl font-semibold text-white flex items-center gap-2">
            <Instagram className="h-5 w-5 text-amber-400" />
            Instagram Business &amp; Reels Publishing
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Official Meta Instagram API only · Never asks for your password · Honest status &amp; manual MP4 workflow ready now
          </p>
        </div>
      </div>

      {/* Honest Prerequisite & Blocker Banner */}
      <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-100">
        <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-amber-300">
            {backendConfigured
              ? 'Backend URL saved — Live Meta OAuth, App Review & public HTTPS MP4 hosting are still required before direct publishing can run.'
              : 'Direct Instagram publishing is NOT active — no fake login, no mock publish, and no hidden tokens.'}
          </p>
          <p className="text-amber-100/85">
            Export your 9:16 MP4 from the Studio, validate specs below, and download/copy directly via the Manual Reels Workflow today while Meta backend infrastructure remains unprovisioned.
          </p>
        </div>
      </div>

      {statusNotice && (
        <div className="px-3.5 py-2.5 rounded-lg bg-white/[0.05] border border-white/[0.1] text-xs text-slate-200">
          {statusNotice}
        </div>
      )}

      {/* 8-Step Honest Publishing Workflow Tracker */}
      <div className="p-4 sm:p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">8-Step Reels Publishing Workflow</h2>
          <span className="text-[11px] text-slate-400">
            Steps 1, 2, 7 &amp; 8 require deployed Meta backend + approved scopes
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {INSTAGRAM_WORKFLOW_STEPS.map((item) => {
            const state = getStepStatus(item.step);
            return (
              <div
                key={item.step}
                className={`p-2.5 rounded-lg border text-xs space-y-1 ${
                  state === 'ready'
                    ? 'bg-emerald-500/10 border-emerald-500/30'
                    : state === 'blocked'
                      ? 'bg-[#080C17] border-rose-500/25'
                      : 'bg-[#080C17] border-white/[0.08]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[10px] text-slate-400">STEP {item.step}</span>
                  <span
                    className={`text-[10px] font-semibold ${
                      state === 'ready'
                        ? 'text-emerald-300'
                        : state === 'blocked'
                          ? 'text-rose-300'
                          : 'text-amber-300'
                    }`}
                  >
                    {state === 'ready' ? 'Ready' : state === 'blocked' ? 'Blocked' : 'Pending'}
                  </span>
                </div>
                <p className="font-semibold text-white text-[11px]">{item.label}</p>
                <p className="text-[10px] text-slate-400 leading-snug">{item.detail}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Manual Reels Workflow (Working Today) */}
        <div className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-4">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">Manual Reels Workflow (Ready Now)</h2>
          </div>

          <div className="space-y-2 text-xs">
            <label className="text-slate-400 block">Default Instagram @Username Watermark</label>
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
          </div>

          {/* Step 3 & 5: Select, Validate & Preview Exported MP4 */}
          <div className="pt-3 border-t border-white/[0.06] space-y-2.5 text-xs">
            <h3 className="text-xs font-semibold text-white">
              Step 3 &amp; 5 — Exported MP4 Spec Check &amp; Preview
            </h3>
            {lastExportedVideo ? (
              <div className="p-3 rounded-lg bg-[#080C17] border border-white/[0.08] space-y-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-white truncate">
                    {lastExportedVideo.fileName}
                  </p>
                  <p className="text-[11px] font-mono text-slate-400">
                    {lastExportedVideo.width}×{lastExportedVideo.height} ·{' '}
                    {formatBytes(lastExportedVideo.sizeBytes)} ·{' '}
                    {lastExportedVideo.duration.toFixed(1)}s
                  </p>
                </div>

                {lastExportedVideo.url && (
                  <video
                    src={lastExportedVideo.url}
                    controls
                    playsInline
                    className="w-full max-h-[280px] rounded-lg bg-black border border-white/[0.08]"
                  />
                )}

                <div className="space-y-1.5">
                  {validation.checks.map((chk) => (
                    <div
                      key={chk.label}
                      className="flex items-start justify-between gap-2 text-[11px]"
                    >
                      <span className="inline-flex items-center gap-1.5 text-slate-300">
                        {chk.passed ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                        )}
                        {chk.label}: <strong className="text-white">{chk.value}</strong>
                      </span>
                      <span className="text-slate-500 text-right">{chk.requirement}</span>
                    </div>
                  ))}
                  {validation.warnings.map((warn) => (
                    <p key={warn} className="text-[10px] text-amber-300">
                      Note: {warn}
                    </p>
                  ))}
                </div>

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

          {/* Step 4: Caption, Hashtags & Disclosure */}
          <div className="pt-3 border-t border-white/[0.06] space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-white">
                Step 4 — Caption, Hashtags &amp; Disclosure
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                {project?.aiMetadata?.instagramCaption && (
                  <button
                    type="button"
                    onClick={() => {
                      setCaption(project.aiMetadata!.instagramCaption);
                      if (project.aiMetadata!.hashtagsInput) {
                        setHashtags(project.aiMetadata!.hashtagsInput);
                      }
                      setStatusNotice('Loaded AI-generated Instagram caption and hashtags.');
                    }}
                    className="px-2 py-1 rounded bg-amber-400/15 hover:bg-amber-400/25 text-[11px] text-amber-200 border border-amber-400/30"
                  >
                    Use AI Caption
                  </button>
                )}
                {project?.affiliateConfig?.includeDisclosure &&
                  project.affiliateConfig.disclosureText?.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setDisclosure(project.affiliateConfig!.disclosureText.trim());
                        setStatusNotice('Added affiliate disclosure to manual caption.');
                      }}
                      className="px-2 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-slate-200 border border-white/[0.1]"
                    >
                      Add Disclosure
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => void handleCopyCaption()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-white border border-white/[0.1]"
                >
                  {copiedCaption ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3 text-amber-400" />
                  )}
                  {copiedCaption ? 'Copied' : 'Copy All'}
                </button>
              </div>
            </div>
            <textarea
              rows={2}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write Reel caption..."
              className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={hashtags}
                onChange={(e) => setHashtags(e.target.value)}
                placeholder="#reels #product #deals"
                className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
              />
              <input
                type="text"
                value={disclosure}
                onChange={(e) => setDisclosure(e.target.value)}
                placeholder="Affiliate link · paid partnership"
                className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
              />
            </div>
          </div>

          {/* Step 6: Confirm Checklist */}
          <label className="flex items-start gap-2 text-[11px] text-slate-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={confirmReady}
              onChange={(e) => setConfirmReady(e.target.checked)}
              className="accent-amber-400 mt-0.5"
            />
            <span>
              Step 6 — I confirm I own the rights to this video/audio, included any required affiliate disclosure, and reviewed the preview.
            </span>
          </label>
        </div>

        {/* Official Meta API Connection + Honest Blocker */}
        <div className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-white">
              Official Meta API Connection (Steps 1, 2, 7 &amp; 8)
            </h2>
          </div>

          <div className="space-y-2 text-xs">
            <label className="text-slate-400 block">
              Secure Backend API Base URL (Server-Side OAuth Only)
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
              Never paste an Instagram password, Meta App Secret, or access token into this browser app. All OAuth credentials and tokens stay server-side only.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-white/[0.06] text-slate-400 border border-white/[0.08] cursor-not-allowed"
            >
              <Instagram className="h-4 w-4" />
              Connect (Blocked)
            </button>
            <button
              type="button"
              disabled
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-white/[0.06] text-slate-400 border border-white/[0.08] cursor-not-allowed"
            >
              Publish Reel (Blocked)
            </button>
          </div>

          <div className="p-3 rounded-lg bg-[#080C17] border border-white/[0.08] text-[11px] space-y-1">
            <p className="font-semibold text-white">Step 8 — Actual Publishing Result</p>
            <p className="text-slate-400">
              No live publish attempted. Real container status and returned Instagram Media ID will appear here only after a live authorized backend publishes successfully.
            </p>
          </div>

          <div className="pt-3 border-t border-white/[0.06] space-y-2 text-xs text-slate-300">
            <p className="font-semibold text-white">Required Meta &amp; Backend Prerequisites</p>
            <ul className="space-y-1.5 text-[11px] text-slate-400 list-disc pl-4">
              {INSTAGRAM_PREREQUISITES.map((req) => (
                <li key={req}>{req}</li>
              ))}
            </ul>
            <p className="text-[10px] text-slate-500 pt-1">
              Code scaffold: <code>backend/instagram-api-scaffold.ts</code> (undeployed) · Audit report: <code>docs/INSTAGRAM_INFRASTRUCTURE_REPORT.md</code> · Reels API limit: ~25 posts / 24h rolling window via <code>GET /&#123;ig-user-id&#125;/content_publishing_limit</code>.
            </p>
          </div>
        </div>
      </div>

      {/* Feature-by-Feature Code Audit Matrix (A–G) */}
      <div className="p-4 sm:p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-white">
            Instagram Publishing Feature Audit (A–G)
          </h2>
          <p className="text-[11px] text-slate-400">
            Exact status verified against repository source code and official Meta Instagram API requirements.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[680px]">
            <thead>
              <tr className="border-b border-white/[0.08] text-[11px] text-slate-400">
                <th className="py-2 pr-3 font-medium">ID</th>
                <th className="py-2 pr-3 font-medium">Feature</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Current Code Reality</th>
                <th className="py-2 font-medium">Still Required</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {INSTAGRAM_FEATURE_AUDIT.map((row) => (
                <tr key={row.code} className="align-top">
                  <td className="py-2.5 pr-3 font-mono text-amber-300">{row.code}</td>
                  <td className="py-2.5 pr-3 font-medium text-white whitespace-nowrap">
                    {row.feature}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded border text-[10px] font-medium whitespace-nowrap ${getAuditBadgeClass(row.status)}`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-[11px] text-slate-300">{row.evidence}</td>
                  <td className="py-2.5 text-[11px] text-slate-400">{row.missing}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
