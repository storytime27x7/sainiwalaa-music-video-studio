import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import type {
  AiMetadataDraft,
  AiMusicGenre,
  AiMusicLanguage,
  StudioProject,
} from '../types/studio';
import {
  AI_LANGUAGE_LABELS,
  AI_MUSIC_GENRES,
  DEFAULT_AI_DAILY_LIMIT,
  ESTIMATED_OPENAI_MINI_COST_USD,
  formatAiMetadataForCopy,
  isValidAiBackendUrl,
  loadAiUsageBudget,
  requestAiMusicMetadata,
} from '../utils/aiMusicAssistant';
import { sanitizeMultilineText, sanitizeText } from '../utils/security';
import { YOUTUBE_CATEGORIES } from '../utils/youtubeUploader';

interface AiMusicAssistantPanelProps {
  project: StudioProject;
  aiBackendUrl?: string;
  aiDailyLimit?: number;
  onSaveDraft: (draft: AiMetadataDraft) => void;
  onApplyToYouTube?: (draft: AiMetadataDraft, navigateToYouTube?: boolean) => void;
  compact?: boolean;
}

export function AiMusicAssistantPanel({
  project,
  aiBackendUrl,
  aiDailyLimit = DEFAULT_AI_DAILY_LIMIT,
  onSaveDraft,
  onApplyToYouTube,
  compact = false,
}: AiMusicAssistantPanelProps) {
  const [titleOverride, setTitleOverride] = useState(project.textOverlay.title || '');
  const [artistOverride, setArtistOverride] = useState(project.textOverlay.artist || '');
  const [albumOverride, setAlbumOverride] = useState(project.textOverlay.album || '');
  const [lyricsOverride, setLyricsOverride] = useState('');
  const [notes, setNotes] = useState('');
  const [languageHint, setLanguageHint] = useState<AiMusicLanguage | ''>('');
  const [genreHint, setGenreHint] = useState<AiMusicGenre | ''>('');

  const [draft, setDraft] = useState<AiMetadataDraft | null>(project.aiMetadata ?? null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [usage, setUsage] = useState(() => loadAiUsageBudget(aiDailyLimit));

  const backendConfigured = isValidAiBackendUrl(aiBackendUrl);

  useEffect(() => {
    setDraft(project.aiMetadata ?? null);
  }, [project.id, project.aiMetadata]);

  useEffect(() => {
    setTitleOverride(project.textOverlay.title || '');
    setArtistOverride(project.textOverlay.artist || '');
    setAlbumOverride(project.textOverlay.album || '');
  }, [project.id, project.textOverlay.title, project.textOverlay.artist, project.textOverlay.album]);

  useEffect(() => {
    setUsage(loadAiUsageBudget(aiDailyLimit));
  }, [aiDailyLimit, draft?.generatedAt]);

  const combinedTagsLength = useMemo(() => {
    if (!draft?.youtubeTagsInput) return 0;
    return draft.youtubeTagsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .join(',').length;
  }, [draft?.youtubeTagsInput]);

  const updateDraftField = <K extends keyof AiMetadataDraft>(
    key: K,
    value: AiMetadataDraft[K],
  ) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const updated: AiMetadataDraft = {
        ...prev,
        [key]: value,
        approved: false,
      };
      onSaveDraft(updated);
      return updated;
    });
  };

  const handleGenerate = async (forceLocal = false) => {
    setErrorMsg(null);
    setNotice(null);
    try {
      setLoading(true);
      const response = await requestAiMusicMetadata(
        {
          project,
          titleOverride,
          artistOverride,
          albumOverride,
          lyricsOverride,
          notes,
          languageHint,
          genreHint,
        },
        {
          aiBackendUrl,
          dailyLimit: aiDailyLimit,
          forceLocalDraft: forceLocal,
        },
      );
      setDraft(response.draft);
      onSaveDraft(response.draft);
      setNotice(response.notice);
      setUsage(loadAiUsageBudget(aiDailyLimit));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate metadata.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyText = async (key: string, text: string) => {
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setNotice('Clipboard blocked — select and copy text manually.');
    }
  };

  const handleApproveAndApply = (navigateToYouTube = false) => {
    if (!draft) return;
    const approvedDraft: AiMetadataDraft = {
      ...draft,
      youtubeTitle: sanitizeText(draft.youtubeTitle, 100),
      youtubeDescription: sanitizeMultilineText(draft.youtubeDescription, 5000),
      youtubeTagsInput: sanitizeText(draft.youtubeTagsInput, 480),
      hashtagsInput: sanitizeText(draft.hashtagsInput, 300),
      thumbnailText: sanitizeText(draft.thumbnailText, 60),
      ctaText: draft.ctaText ? sanitizeText(draft.ctaText, 240) : draft.ctaText,
      alternativeTitles: draft.alternativeTitles?.map((t) => sanitizeText(t, 100)).filter(Boolean),
      instagramCaption: sanitizeMultilineText(draft.instagramCaption, 2200),
      approved: true,
      approvedAt: new Date().toISOString(),
    };
    setDraft(approvedDraft);
    onSaveDraft(approvedDraft);
    onApplyToYouTube?.(approvedDraft, navigateToYouTube);
    setNotice(
      navigateToYouTube
        ? 'Approved metadata applied and sent to YouTube Upload.'
        : 'Metadata approved and saved to this project. YouTube Upload will prefill it automatically.',
    );
  };

  return (
    <section className={`rounded-xl bg-[#0D1322] border border-white/[0.08] ${compact ? 'p-4' : 'p-4 sm:p-5'} space-y-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h2 className="font-display text-sm sm:text-base font-semibold text-white flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
            ChatGPT AI Music Assistant
          </h2>
          <p className="text-[11px] text-slate-400">
            Hindi, English, Rajasthani &amp; mixed · Bhajan, Devotional, Desh Bhakti, Shayari &amp; Folk SEO metadata
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <span
            className={`px-2 py-1 rounded-md border ${
              backendConfigured
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
            }`}
          >
            {backendConfigured ? 'OpenAI Backend Ready' : 'Local Safe Draft ($0)'}
          </span>
          <span className="px-2 py-1 rounded-md bg-[#080C17] border border-white/[0.08] text-slate-300">
            {usage.usedToday}/{usage.dailyLimit} today
          </span>
        </div>
      </div>

      {/* API Cost & Security Notice */}
      <div className="p-3 rounded-lg bg-[#080C17] border border-white/[0.08] flex items-start gap-2.5 text-[11px] text-slate-300">
        <ShieldCheck className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p>
            {backendConfigured ? (
              <>
                Live requests route through your configured server-side OpenAI backend (est.{' '}
                <strong className="text-amber-300">~${ESTIMATED_OPENAI_MINI_COST_USD.toFixed(4)}/req</strong> on{' '}
                <code className="text-slate-200">gpt-4o-mini</code>). Total est. today:{' '}
                <strong className="text-white">${usage.totalEstimatedCostUsd.toFixed(4)}</strong>.
              </>
            ) : (
              <>
                <strong className="text-amber-200">OpenAI API backend not connected:</strong> Generating a safe local draft costs <strong className="text-emerald-300">$0</strong>. Live ChatGPT API calls require a server-side backend holding <code className="text-slate-200">OPENAI_API_KEY</code> (a ChatGPT subscription does <strong>not</strong> include API credits).
              </>
            )}
          </p>
          <p className="text-slate-400">
            API keys are never stored in the browser. Audio transcription (Whisper) also requires a deployed server-side backend; paste lyrics or upload SRT in Step 2 for better accuracy.
          </p>
        </div>
      </div>

      {/* Optional Song Context Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
        <label className="space-y-1">
          <span className="text-slate-400 block">Song Title (or inferred from file)</span>
          <input
            type="text"
            value={titleOverride}
            onChange={(e) => setTitleOverride(e.target.value)}
            placeholder={project.audioMeta?.fileName || 'e.g. Khatu Shyam Bhajan'}
            className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
          />
        </label>
        <label className="space-y-1">
          <span className="text-slate-400 block">Artist / Singer (optional — never guessed)</span>
          <input
            type="text"
            value={artistOverride}
            onChange={(e) => setArtistOverride(e.target.value)}
            placeholder="Leave blank if unknown"
            className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
          />
        </label>
        <label className="space-y-1">
          <span className="text-slate-400 block">Album / Session (optional)</span>
          <input
            type="text"
            value={albumOverride}
            onChange={(e) => setAlbumOverride(e.target.value)}
            placeholder="Optional album name"
            className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
          />
        </label>
        <label className="space-y-1">
          <span className="text-slate-400 block">Language Hint</span>
          <select
            value={languageHint}
            onChange={(e) => setLanguageHint(e.target.value as AiMusicLanguage | '')}
            className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
          >
            <option value="">Auto-detect</option>
            {(Object.keys(AI_LANGUAGE_LABELS) as AiMusicLanguage[]).map((code) => (
              <option key={code} value={code}>
                {AI_LANGUAGE_LABELS[code]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-slate-400 block">Genre Hint</span>
          <select
            value={genreHint}
            onChange={(e) => setGenreHint(e.target.value as AiMusicGenre | '')}
            className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
          >
            <option value="">Auto-detect</option>
            {AI_MUSIC_GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-slate-400 block">Extra Context / Mood</span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Morning temple release"
            className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
          />
        </label>
      </div>

      <label className="block space-y-1 text-xs">
        <span className="text-slate-400 block">
          Lyrics Snippet (optional — uses timeline SRT captions automatically if blank)
        </span>
        <textarea
          rows={2}
          value={lyricsOverride}
          onChange={(e) => setLyricsOverride(e.target.value)}
          placeholder="Paste Hindi, English, or Rajasthani lyrics here (no lyrics are invented if left blank)..."
          className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
        />
      </label>

      {/* Primary Action Row */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={loading}
          onClick={() => void handleGenerate(false)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          {draft ? 'Regenerate with AI' : backendConfigured ? 'Generate with AI' : 'Generate Safe Draft ($0)'}
        </button>

        {backendConfigured && (
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGenerate(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 border border-white/[0.1] disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Local Draft ($0)
          </button>
        )}

        {draft && (
          <button
            type="button"
            onClick={() => void handleCopyText('all', formatAiMetadataForCopy(draft))}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 border border-white/[0.1]"
          >
            {copiedKey === 'all' ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-amber-400" />
            )}
            {copiedKey === 'all' ? 'Copied All!' : 'Copy All'}
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {notice && (
        <div className="p-2.5 rounded-lg bg-amber-400/10 border border-amber-400/25 text-[11px] text-amber-100">
          {notice}
        </div>
      )}

      {/* Editable Generated Output (All 7 Required Fields) */}
      {draft && (
        <div className="pt-3 border-t border-white/[0.08] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2 text-slate-300">
              <span>
                Detected: <strong className="text-white">{draft.detectedGenre}</strong> ·{' '}
                <strong className="text-amber-300">{AI_LANGUAGE_LABELS[draft.detectedLanguage]}</strong>
              </span>
              <span className="text-slate-400">
                Source: {draft.source === 'openai-backend' ? draft.model || 'OpenAI API' : 'Local Rule Analyzer ($0)'}
              </span>
              <span
                className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                  draft.lyricsConfidence === 'provided'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-white/[0.04] border-white/[0.1] text-slate-300'
                }`}
              >
                Lyrics: {draft.lyricsConfidence === 'provided' ? 'Provided' : 'Unavailable (no lyrics invented)'}
              </span>
            </div>
            {draft.approved && (
              <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approved for YouTube Upload
              </span>
            )}
          </div>

          {draft.uncertainties.length > 0 && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 space-y-1 text-[11px] text-amber-100">
              <p className="font-semibold text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5" />
                Review Uncertain / Missing Information Before Uploading
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-amber-100/90">
                {draft.uncertainties.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <div className="flex items-center justify-between text-slate-400">
                <span>1. YouTube SEO Title</span>
                <span className="font-mono text-[10px]">{draft.youtubeTitle.length}/100</span>
              </div>
              <input
                type="text"
                maxLength={100}
                value={draft.youtubeTitle}
                onChange={(e) => updateDraftField('youtubeTitle', e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
              />
            </label>

            {draft.alternativeTitles && draft.alternativeTitles.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-slate-400 block">Alternative Title Options (editable — click Use to swap)</span>
                <div className="space-y-1.5">
                  {draft.alternativeTitles.map((alt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={100}
                        value={alt}
                        onChange={(e) => {
                          const next = [...(draft.alternativeTitles ?? [])];
                          next[idx] = e.target.value;
                          updateDraftField('alternativeTitles', next);
                        }}
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#080C17] border border-white/[0.08] text-slate-200 text-[11px]"
                      />
                      <button
                        type="button"
                        onClick={() => updateDraftField('youtubeTitle', alt)}
                        className="px-2.5 py-1.5 rounded-lg text-[10px] font-medium bg-white/[0.06] hover:bg-amber-400/20 text-amber-200 border border-white/[0.1] shrink-0 cursor-pointer"
                      >
                        Use Title
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <label className="block space-y-1">
              <div className="flex items-center justify-between text-slate-400">
                <span>2. Detailed YouTube Description</span>
                <span className="font-mono text-[10px]">{draft.youtubeDescription.length}/5000</span>
              </div>
              <textarea
                rows={4}
                maxLength={5000}
                value={draft.youtubeDescription}
                onChange={(e) => updateDraftField('youtubeDescription', e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <div className="flex items-center justify-between text-slate-400">
                  <span>3. YouTube Keywords / Tags</span>
                  <span className={`font-mono text-[10px] ${combinedTagsLength > 480 ? 'text-rose-300' : ''}`}>
                    {combinedTagsLength}/480 chars
                  </span>
                </div>
                <input
                  type="text"
                  value={draft.youtubeTagsInput}
                  onChange={(e) => updateDraftField('youtubeTagsInput', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400 block">4. Relevant Hashtags</span>
                <input
                  type="text"
                  value={draft.hashtagsInput}
                  onChange={(e) => updateDraftField('hashtagsInput', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400 block">5. Thumbnail Text</span>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.thumbnailText}
                  onChange={(e) => updateDraftField('thumbnailText', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400 block">7. Suggested YouTube Category</span>
                <select
                  value={draft.suggestedCategoryId}
                  onChange={(e) => updateDraftField('suggestedCategoryId', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                >
                  {YOUTUBE_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <div className="flex items-center justify-between text-slate-400">
                <span>Call-to-Action (CTA)</span>
                <span className="font-mono text-[10px]">{(draft.ctaText ?? '').length}/240</span>
              </div>
              <input
                type="text"
                maxLength={240}
                value={draft.ctaText ?? ''}
                onChange={(e) => updateDraftField('ctaText', e.target.value)}
                placeholder="Genre-specific listener call-to-action"
                className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between text-slate-400">
                <span>6. Instagram Reel Caption</span>
                <button
                  type="button"
                  onClick={() => void handleCopyText('ig', draft.instagramCaption)}
                  className="inline-flex items-center gap-1 text-[10px] text-amber-300 hover:text-amber-200"
                >
                  {copiedKey === 'ig' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedKey === 'ig' ? 'Copied' : 'Copy Caption'}
                </button>
              </div>
              <textarea
                rows={3}
                value={draft.instagramCaption}
                onChange={(e) => updateDraftField('instagramCaption', e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleApproveAndApply(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approve Metadata
            </button>
            {onApplyToYouTube && (
              <button
                type="button"
                onClick={() => handleApproveAndApply(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                Apply to YouTube Upload
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
