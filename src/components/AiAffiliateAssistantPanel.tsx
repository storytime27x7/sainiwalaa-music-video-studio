import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckSquare,
  Copy,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
  UploadCloud,
} from 'lucide-react';
import type { AffiliateReelConfig, AiMetadataDraft } from '../types/studio';
import {
  AFFILIATE_PRODUCT_CATEGORIES,
  buildAffiliateAiInputFromConfig,
  generateAffiliateMetadata,
  isValidHttpsAffiliateUrl,
  toApprovedYouTubeAiMetadata,
  type AffiliateAiDraft,
} from '../utils/aiAffiliateAssistant';
import { isValidAiBackendUrl } from '../utils/aiMusicAssistant';

interface AiAffiliateAssistantPanelProps {
  config: AffiliateReelConfig;
  aiBackendUrl?: string;
  onUpdateConfig: (updater: (prev: AffiliateReelConfig) => AffiliateReelConfig) => void;
  onApplyApprovedToYouTube: (draft: AiMetadataDraft, syncedCopy: {
    title: string;
    caption: string;
    tags: string;
    hashtags: string;
    ctaText: string;
    promoText: string;
  }) => void;
  onGoToYouTubeUpload?: () => void;
}

type DraftFieldKey =
  | 'youtubeTitle'
  | 'youtubeDescription'
  | 'keywordsTags'
  | 'hashtags'
  | 'promoText'
  | 'ctaText';

const FIELD_META: Array<{
  key: DraftFieldKey;
  label: string;
  multiline?: boolean;
  rows?: number;
  hint: string;
}> = [
  { key: 'youtubeTitle', label: '1. SEO YouTube Video Title', hint: 'Max 100 characters' },
  {
    key: 'youtubeDescription',
    label: '2. Professional YouTube Description',
    multiline: true,
    rows: 6,
    hint: 'Includes affiliate link & disclosure when enabled',
  },
  { key: 'keywordsTags', label: '3. Keywords & Tags (comma-separated)', hint: 'Max 480 characters' },
  { key: 'hashtags', label: '4. Hashtags', hint: 'Up to 6 relevant hashtags' },
  { key: 'promoText', label: '5. Short Promotional Product Text', hint: 'For video overlay or hook' },
  { key: 'ctaText', label: '6. Call-to-Action Text', hint: 'e.g. CHECK PRICE & ORDER' },
];

async function blobUrlToResizedJpegDataUrl(url: string): Promise<string | null> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = url;
    });
    const maxDim = 640;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || maxDim) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || maxDim) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return null;
  }
}

export function AiAffiliateAssistantPanel({
  config,
  aiBackendUrl,
  onUpdateConfig,
  onApplyApprovedToYouTube,
  onGoToYouTubeUpload,
}: AiAffiliateAssistantPanelProps) {
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [draft, setDraft] = useState<AffiliateAiDraft | null>(null);
  const [approvedFields, setApprovedFields] = useState<Record<DraftFieldKey, boolean>>({
    youtubeTitle: true,
    youtubeDescription: true,
    keywordsTags: true,
    hashtags: true,
    promoText: true,
    ctaText: true,
  });

  const hasLiveBackend = Boolean(aiBackendUrl?.trim() && isValidAiBackendUrl(aiBackendUrl));
  const category = config.aiCategory || config.featureIconCategory || 'General Shopping';
  const featuresNotes = config.aiFeaturesNotes ?? '';

  const handleGenerate = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setGenerating(true);
    try {
      const baseInput = buildAffiliateAiInputFromConfig({
        ...config,
        aiCategory: category,
        aiFeaturesNotes: featuresNotes,
      });

      // Only convert product photos for Vision AI when a user-configured HTTPS backend is connected.
      if (hasLiveBackend && config.photos.length > 0) {
        const dataUrls: string[] = [];
        for (const p of config.photos.slice(0, 3)) {
          if (p.previewUrl) {
            const converted = await blobUrlToResizedJpegDataUrl(p.previewUrl);
            if (converted) dataUrls.push(converted);
          }
        }
        if (dataUrls.length > 0) {
          baseInput.photoDataUrls = dataUrls;
        }
      }

      const next = await generateAffiliateMetadata(baseInput, { aiBackendUrl });
      setDraft(next);
      setApprovedFields({
        youtubeTitle: true,
        youtubeDescription: true,
        keywordsTags: true,
        hashtags: true,
        promoText: true,
        ctaText: true,
      });
      setStatusMsg(
        next.liveAiUsed
          ? 'Draft generated from your configured Vision AI backend. Confirm every detail before approving.'
          : 'Draft built strictly from your entered product details. Review and confirm visible image text below.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not generate affiliate metadata.');
    } finally {
      setGenerating(false);
    }
  };

  const handleFieldChange = (key: DraftFieldKey, value: string) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleToggleApprove = (key: DraftFieldKey) => {
    setApprovedFields((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopyAll = async () => {
    if (!draft) return;
    const text = [
      `TITLE:\n${draft.youtubeTitle}`,
      `DESCRIPTION:\n${draft.youtubeDescription}`,
      `KEYWORDS / TAGS:\n${draft.keywordsTags}`,
      `HASHTAGS:\n${draft.hashtags}`,
      `PROMO TEXT:\n${draft.promoText}`,
      `CTA:\n${draft.ctaText}`,
    ].join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      setErrorMsg('Clipboard access denied. Select and copy fields manually.');
    }
  };

  const handleApplyToYouTube = (openYouTubeAfter: boolean) => {
    if (!draft) return;
    const filtered: AffiliateAiDraft = {
      ...draft,
      youtubeTitle: approvedFields.youtubeTitle ? draft.youtubeTitle : config.title || config.productName,
      youtubeDescription: approvedFields.youtubeDescription ? draft.youtubeDescription : config.caption,
      keywordsTags: approvedFields.keywordsTags ? draft.keywordsTags : config.tags,
      hashtags: approvedFields.hashtags ? draft.hashtags : config.hashtags,
      promoText: approvedFields.promoText ? draft.promoText : config.offerText,
      ctaText: approvedFields.ctaText ? draft.ctaText : config.ctaText,
    };
    const ytDraft = toApprovedYouTubeAiMetadata(filtered, true);
    onApplyApprovedToYouTube(ytDraft, {
      title: filtered.youtubeTitle,
      caption: filtered.youtubeDescription,
      tags: filtered.keywordsTags,
      hashtags: filtered.hashtags,
      ctaText: filtered.ctaText,
      promoText: filtered.promoText,
    });
    setStatusMsg('Approved fields saved and prefilled for YouTube Upload. Nothing was published automatically.');
    if (openYouTubeAfter && onGoToYouTubeUpload) {
      onGoToYouTubeUpload();
    }
  };

  const hasValidAffiliateLink =
    !config.affiliateLink.trim() || isValidHttpsAffiliateUrl(config.affiliateLink);

  return (
    <section className="rounded-xl bg-[#0D1322] border border-white/[0.08] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
            <Sparkles className="h-4.5 w-4.5 text-amber-400 shrink-0" />
            AI Affiliate Assistant
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Creates editable YouTube title, description, keywords, hashtags, promo line, and CTA from your product details.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={generating}
          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          {generating ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          {draft ? 'Regenerate' : 'Generate Metadata'}
        </button>
      </div>

      {/* Honest Server-Side AI Status Notice */}
      <div
        className={`rounded-lg border p-3 text-xs flex items-start gap-2.5 ${
          hasLiveBackend
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-100'
            : 'bg-amber-500/10 border-amber-500/30 text-amber-100'
        }`}
      >
        {hasLiveBackend ? (
          <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
        )}
        <p className="leading-relaxed">
          {hasLiveBackend ? (
            <>
              <strong>Server-side AI backend connected.</strong> Product details and resized uploaded images will be sent only to your configured HTTPS endpoint. Never publishes without your approval.
            </>
          ) : (
            <>
              <strong>Vision AI backend not configured:</strong> API keys remain strictly server-side (never in browser code). Until a backend endpoint is configured in <strong>Settings</strong>, automatic product image OCR is unavailable — drafts use <strong>only the details you enter</strong> and never invent prices, discounts, brands, or specs.
            </>
          )}
        </p>
      </div>

      {/* Inputs linked to Affiliate Product */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <label className="space-y-1">
          <span className="text-slate-300 font-medium block">Product Category</span>
          <select
            value={category}
            onChange={(e) =>
              onUpdateConfig((prev) => ({
                ...prev,
                aiCategory: e.target.value,
              }))
            }
            className="w-full rounded-lg bg-[#080C17] border border-white/[0.1] px-3 py-2 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
          >
            {AFFILIATE_PRODUCT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat} className="bg-[#080C17]">
                {cat}
              </option>
            ))}
          </select>
        </label>

        <div className="rounded-lg bg-[#080C17] border border-white/[0.08] px-3 py-2 text-[11px] text-slate-300 space-y-0.5">
          <p className="text-slate-400">Using from your form:</p>
          <p className="truncate">
            Photos: <strong className="text-white tabular-nums">{config.photos.length}</strong> · Price:{' '}
            <strong className="text-white">{config.price || '—'}</strong> · MRP:{' '}
            <strong className="text-white">{config.mrp || '—'}</strong>
          </p>
          <p className={`truncate ${hasValidAffiliateLink ? 'text-slate-400' : 'text-rose-300'}`}>
            Link: {config.affiliateLink.trim() ? (hasValidAffiliateLink ? 'Valid HTTPS' : 'Must start with https://') : 'Not entered'}
          </p>
        </div>
      </div>

      <label className="space-y-1 block text-xs">
        <span className="text-slate-300 font-medium block">
          Product Features &amp; Confirmed Text from Image (one per line)
        </span>
        <textarea
          rows={3}
          value={featuresNotes}
          onChange={(e) =>
            onUpdateConfig((prev) => ({
              ...prev,
              aiFeaturesNotes: e.target.value,
            }))
          }
          placeholder="Enter only real product specifications, material, size, or text you confirm from the product photo..."
          className="w-full rounded-lg bg-[#080C17] border border-white/[0.1] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
        />
      </label>

      {errorMsg && (
        <p role="alert" className="text-xs text-rose-200 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
          {errorMsg}
        </p>
      )}
      {statusMsg && (
        <p className="text-xs text-emerald-200 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
          {statusMsg}
        </p>
      )}

      {/* Editable & Approvable Generated Draft */}
      {draft && (
        <div className="space-y-4 pt-3 border-t border-white/[0.08]">
          {draft.confirmationsNeeded.length > 0 && (
            <div className="rounded-lg bg-[#080C17] border border-amber-400/25 p-3 space-y-1.5 text-xs">
              <p className="font-semibold text-amber-300">Please Confirm Before Publishing:</p>
              <ul className="list-disc pl-5 space-y-1 text-slate-300">
                {draft.confirmationsNeeded.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-3">
            {FIELD_META.map((meta) => {
              const isApproved = approvedFields[meta.key];
              return (
                <div key={meta.key} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-200">
                      {meta.label}{' '}
                      <span className="text-[11px] text-slate-500 font-normal">· {meta.hint}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleApprove(meta.key)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border cursor-pointer transition-colors ${
                        isApproved
                          ? 'bg-emerald-500/15 text-emerald-200 border-emerald-500/35'
                          : 'bg-white/[0.04] text-slate-400 border-white/[0.1]'
                      }`}
                    >
                      {isApproved ? <CheckSquare className="h-3 w-3" /> : <Square className="h-3 w-3" />}
                      {isApproved ? 'Approved' : 'Skip'}
                    </button>
                  </div>
                  {meta.multiline ? (
                    <textarea
                      rows={meta.rows ?? 4}
                      value={draft[meta.key]}
                      onChange={(e) => handleFieldChange(meta.key, e.target.value)}
                      className="w-full rounded-lg bg-[#080C17] border border-white/[0.1] px-3 py-2 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                    />
                  ) : (
                    <input
                      type="text"
                      value={draft[meta.key]}
                      onChange={(e) => handleFieldChange(meta.key, e.target.value)}
                      className="w-full rounded-lg bg-[#080C17] border border-white/[0.1] px-3 py-2 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleCopyAll()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-slate-100 border border-white/[0.1] cursor-pointer"
            >
              {copiedAll ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-amber-400" />}
              {copiedAll ? 'Copied All!' : 'Copy All'}
            </button>

            <button
              type="button"
              onClick={() => handleApplyToYouTube(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold bg-emerald-400 text-slate-950 hover:bg-emerald-300 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              Save &amp; Prefill YouTube Upload
            </button>

            {onGoToYouTubeUpload && (
              <button
                type="button"
                onClick={() => handleApplyToYouTube(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                Apply &amp; Open YouTube Upload
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
