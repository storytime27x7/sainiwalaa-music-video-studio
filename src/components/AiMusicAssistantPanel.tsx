import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  AudioWaveform,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Mic,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Wand2,
} from 'lucide-react';
import type {
  AiEditingPlan,
  AiMetadataDraft,
  AiMusicGenre,
  AiMusicLanguage,
  AiSeoResearchResult,
  StudioProject,
} from '../types/studio';
import {
  AI_LANGUAGE_LABELS,
  AI_MUSIC_GENRES,
  DEFAULT_AI_DAILY_LIMIT,
  ESTIMATED_OPENAI_MINI_COST_USD,
  analyzeAudioBufferProfile,
  checkGeminiBackendStatus,
  encodeAudioSnippetToBase64Wav,
  extractSongFilenameHints,
  formatAiMetadataForCopy,
  isValidAiBackendUrl,
  loadAiUsageBudget,
  requestAiMusicMetadata,
  requestGeminiMusicAnalysis,
  requestGeminiSeoResearch,
  requestGeminiTranscription,
  stripLegacyPlaceholderValue,
  type GeminiBackendStatus,
} from '../utils/aiMusicAssistant';
import { sanitizeMultilineText, sanitizeText } from '../utils/security';
import { YOUTUBE_CATEGORIES } from '../utils/youtubeUploader';

interface AiMusicAssistantPanelProps {
  project: StudioProject;
  aiBackendUrl?: string;
  aiDailyLimit?: number;
  audioBuffer?: AudioBuffer | null;
  onSaveDraft: (draft: AiMetadataDraft) => void;
  onApplyToYouTube?: (draft: AiMetadataDraft, navigateToYouTube?: boolean) => void;
  onApplyEditingPlan?: (plan: AiEditingPlan) => void;
  compact?: boolean;
}

export function AiMusicAssistantPanel({
  project,
  aiBackendUrl,
  aiDailyLimit = DEFAULT_AI_DAILY_LIMIT,
  audioBuffer = null,
  onSaveDraft,
  onApplyToYouTube,
  onApplyEditingPlan,
  compact = false,
}: AiMusicAssistantPanelProps) {
  const [titleOverride, setTitleOverride] = useState(
    () =>
      stripLegacyPlaceholderValue(project.textOverlay.title) ||
      extractSongFilenameHints(project.audioMeta?.fileName),
  );
  const [artistOverride, setArtistOverride] = useState(() =>
    stripLegacyPlaceholderValue(project.textOverlay.artist),
  );
  const [albumOverride, setAlbumOverride] = useState(() =>
    stripLegacyPlaceholderValue(project.textOverlay.album),
  );
  const [lyricsOverride, setLyricsOverride] = useState('');
  const [lyricsSource, setLyricsSource] = useState<'provided' | 'transcribed' | 'unavailable'>('unavailable');
  const [notes, setNotes] = useState('');
  const [languageHint, setLanguageHint] = useState<AiMusicLanguage | ''>('');
  const [genreHint, setGenreHint] = useState<AiMusicGenre | ''>('');

  const [draft, setDraft] = useState<AiMetadataDraft | null>(project.aiMetadata ?? null);
  const [geminiStatus, setGeminiStatus] = useState<GeminiBackendStatus | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [loading, setLoading] = useState(false);
  const [seoLoading, setSeoLoading] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [planApplied, setPlanApplied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [usage, setUsage] = useState(() => loadAiUsageBudget(aiDailyLimit));

  const geminiReady = Boolean(geminiStatus?.configured);
  const customOpenAiConfigured = isValidAiBackendUrl(aiBackendUrl);
  const anyLiveBackend = geminiReady || customOpenAiConfigured;
  const activeSongKey = `${project.id}::${project.audioMeta?.fileName || ''}::${project.audioMeta?.fileSize || 0}`;

  const audioProfile = useMemo(() => {
    try {
      return analyzeAudioBufferProfile(audioBuffer);
    } catch {
      return null;
    }
  }, [audioBuffer]);

  const refreshGeminiStatus = async () => {
    setCheckingStatus(true);
    try {
      const status = await checkGeminiBackendStatus();
      setGeminiStatus(status);
      return status;
    } finally {
      setCheckingStatus(false);
    }
  };

  useEffect(() => {
    let active = true;
    setCheckingStatus(true);
    void checkGeminiBackendStatus().then((status) => {
      if (!active) return;
      setGeminiStatus(status);
      setCheckingStatus(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setDraft(project.aiMetadata ?? null);
    setPlanApplied(false);
  }, [project.id, project.aiMetadata]);

  // Reset song-specific context inputs when user switches projects or uploads a different song
  useEffect(() => {
    setLyricsOverride('');
    setLyricsSource('unavailable');
    setNotes('');
    setLanguageHint('');
    setGenreHint('');
    setPlanApplied(false);
    setNotice(null);
    setErrorMsg(null);
  }, [activeSongKey]);

  useEffect(() => {
    const cleanTitle = stripLegacyPlaceholderValue(project.textOverlay.title);
    setTitleOverride(cleanTitle || extractSongFilenameHints(project.audioMeta?.fileName));
    setArtistOverride(stripLegacyPlaceholderValue(project.textOverlay.artist));
    setAlbumOverride(stripLegacyPlaceholderValue(project.textOverlay.album));
  }, [project.id, project.audioMeta?.fileName, project.textOverlay.title, project.textOverlay.artist, project.textOverlay.album]);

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

  const handleGenerate = async (mode: 'gemini' | 'custom' | 'local') => {
    setErrorMsg(null);
    setNotice(null);
    setPlanApplied(false);

    const effectiveLyricsSource: 'provided' | 'transcribed' | 'unavailable' = lyricsOverride.trim()
      ? lyricsSource === 'transcribed'
        ? 'transcribed'
        : 'provided'
      : 'unavailable';

    const input = {
      project,
      titleOverride,
      artistOverride,
      albumOverride,
      lyricsOverride,
      lyricsSource: effectiveLyricsSource,
      notes,
      languageHint,
      genreHint,
      audioProfile,
    };

    try {
      setLoading(true);
      let resolvedMode = mode;
      if (mode === 'local' && !geminiReady) {
        // Quick re-check so users recover automatically if the server warmed up after mount
        const fresh = await refreshGeminiStatus();
        if (fresh.configured) resolvedMode = 'gemini';
      }
      const response =
        resolvedMode === 'gemini'
          ? await requestGeminiMusicAnalysis(input, { dailyLimit: aiDailyLimit })
          : await requestAiMusicMetadata(input, {
              aiBackendUrl,
              dailyLimit: aiDailyLimit,
              forceLocalDraft: resolvedMode === 'local',
            });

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

  const handleTranscribeAudio = async () => {
    if (!audioBuffer) return;
    setErrorMsg(null);
    setNotice(null);
    try {
      setTranscribing(true);
      const snippet = encodeAudioSnippetToBase64Wav(audioBuffer, 45);
      const result = await requestGeminiTranscription(
        {
          base64: snippet.base64,
          mimeType: snippet.mimeType,
          fileName: project.audioMeta?.fileName,
        },
        languageHint || undefined,
      );
      if (result.transcript.trim() === '[INSTRUMENTAL]') {
        setGenreHint('Instrumental');
        setLyricsOverride('');
        setLyricsSource('unavailable');
        setNotice(
          `Audio snippet (${snippet.durationSec}s) detected as instrumental — no lyrics were invented. Genre hint set to Instrumental.`,
        );
      } else {
        setLyricsOverride(result.transcript);
        setLyricsSource('transcribed');
        setNotice(
          `Transcribed ${snippet.durationSec}s clip via ${result.model}. Review accuracy before analyzing or publishing.`,
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Audio transcription failed.');
    } finally {
      setTranscribing(false);
    }
  };

  const handleSeoResearch = async () => {
    if (!draft) return;
    setErrorMsg(null);
    setNotice(null);
    try {
      setSeoLoading(true);
      const { result, notice: seoNotice } = await requestGeminiSeoResearch({
        songTitle: titleOverride || draft.youtubeTitle,
        genre: draft.detectedGenre,
        language: draft.detectedLanguage,
        artist: artistOverride || undefined,
        notes: notes || undefined,
      });
      updateDraftField('seoResearch', result as AiSeoResearchResult);
      setNotice(seoNotice);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'SEO research failed.');
    } finally {
      setSeoLoading(false);
    }
  };

  const handleApplyKeywordsToTags = () => {
    if (!draft?.seoResearch) return;
    const existing = draft.youtubeTagsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const merged = Array.from(new Set([...existing, ...draft.seoResearch.recommendedKeywords]));
    const limited: string[] = [];
    let len = 0;
    for (const tag of merged) {
      const add = tag.length + (limited.length > 0 ? 1 : 0);
      if (len + add > 470) break;
      limited.push(tag);
      len += add;
    }
    updateDraftField('youtubeTagsInput', limited.join(', '));
    setNotice('Merged recommended SEO keywords into YouTube Tags (kept within 480 chars).');
  };

  const handleApplyEditingPlan = () => {
    if (!draft?.editingPlan || !onApplyEditingPlan) return;
    onApplyEditingPlan(draft.editingPlan);
    setPlanApplied(true);
    setNotice(
      `Approved editing plan applied (${draft.editingPlan.templateName}). Review your video preview in Step 2 before exporting MP4.`,
    );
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

  const primaryActionMode: 'gemini' | 'custom' | 'local' = geminiReady
    ? 'gemini'
    : customOpenAiConfigured
      ? 'custom'
      : 'local';

  return (
    <section className={`rounded-xl bg-[#0D1322] border border-white/[0.08] ${compact ? 'p-4' : 'p-4 sm:p-5'} space-y-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h2 className="font-display text-sm sm:text-base font-semibold text-white flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
            AI Music Video Assistant
          </h2>
          <p className="text-[11px] text-slate-400">
            Song analysis, grounded SEO research, and approval-gated editing plans — Local Draft ($0) always available
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <span
            className={`px-2 py-1 rounded-md border ${
              geminiReady
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : customOpenAiConfigured
                  ? 'bg-sky-500/10 border-sky-500/30 text-sky-300'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
            }`}
          >
            {geminiReady
              ? 'Gemini Ready'
              : customOpenAiConfigured
                ? 'Custom AI Backend Ready'
                : 'Local Safe Draft ($0)'}
          </span>
          <span className="px-2 py-1 rounded-md bg-[#080C17] border border-white/[0.08] text-slate-300">
            {usage.usedToday}/{geminiStatus?.dailyLimit || usage.dailyLimit} today
          </span>
        </div>
      </div>

      {/* Security & Backend Notice */}
      <div className="p-3 rounded-lg bg-[#080C17] border border-white/[0.08] flex items-start gap-2.5 text-[11px] text-slate-300">
        <ShieldCheck className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1 flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0">
              {checkingStatus ? (
                <span className="text-slate-300">Checking Studio Gemini server status…</span>
              ) : geminiReady ? (
                <>
                  Connected to Studio&apos;s server-side Gemini engine (<code className="text-slate-200">{geminiStatus?.model}</code>). Audio stays in your browser unless you click <strong>Transcribe Audio</strong> to send a short 45s mono clip for lyrics.
                </>
              ) : customOpenAiConfigured ? (
                <>
                  Using your configured server-side AI backend (est.{' '}
                  <strong className="text-amber-300">~${ESTIMATED_OPENAI_MINI_COST_USD.toFixed(4)}/req</strong>). Total est. today:{' '}
                  <strong className="text-white">${usage.totalEstimatedCostUsd.toFixed(4)}</strong>.
                </>
              ) : (
                <>
                  <strong className="text-amber-200">Gemini server status unavailable right now:</strong> Safe local drafts work instantly at <strong className="text-emerald-300">$0</strong>. Click Check Status to retry the server connection.
                </>
              )}
            </p>
            {!geminiReady && !checkingStatus && (
              <button
                type="button"
                onClick={() => void refreshGeminiStatus()}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 border border-white/[0.1] text-[10px] shrink-0"
              >
                <RefreshCw className="h-3 w-3" />
                Check Status
              </button>
            )}
          </div>
          <p className="text-slate-400">
            API keys remain strictly server-side and are never stored in browser storage. No lyrics, artist credits, search volumes, or rankings are invented.
          </p>
        </div>
      </div>

      {/* Local Audio Profile Chips */}
      {audioProfile && (
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] text-slate-300">
            <AudioWaveform className="h-3.5 w-3.5 text-amber-400" />
            Audio Profile (Local):
          </span>
          <span className="px-2 py-1 rounded-md bg-[#080C17] border border-white/[0.08] text-slate-200">
            {audioProfile.durationSec}s
          </span>
          <span className="px-2 py-1 rounded-md bg-[#080C17] border border-white/[0.08] text-slate-200 capitalize">
            Energy: {audioProfile.energyLevel}
          </span>
          <span className="px-2 py-1 rounded-md bg-[#080C17] border border-white/[0.08] text-slate-200 capitalize">
            Dynamics: {audioProfile.dynamicRange}
          </span>
          {audioProfile.estimatedBpm && (
            <span className="px-2 py-1 rounded-md bg-[#080C17] border border-white/[0.08] text-amber-200">
              ~{audioProfile.estimatedBpm} BPM
            </span>
          )}
        </div>
      )}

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

      <div className="space-y-1.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-slate-400">
            Lyrics Snippet (optional — uses timeline SRT captions automatically if blank)
          </span>
          {geminiReady && audioBuffer && (
            <button
              type="button"
              disabled={transcribing}
              onClick={() => void handleTranscribeAudio()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/30 disabled:opacity-50"
            >
              {transcribing ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Mic className="h-3 w-3" />
              )}
              {transcribing ? 'Transcribing 45s clip...' : 'Transcribe Audio (Gemini)'}
            </button>
          )}
        </div>
        <textarea
          rows={2}
          value={lyricsOverride}
          onChange={(e) => {
            setLyricsOverride(e.target.value);
            setLyricsSource(e.target.value.trim() ? 'provided' : 'unavailable');
          }}
          placeholder="Paste Hindi, English, Rajasthani, or Punjabi lyrics here (no lyrics are invented if left blank)..."
          className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
        />
        {geminiReady && audioBuffer && (
          <p className="text-[10px] text-slate-400">
            Opt-in only: clicking <strong>Transcribe Audio</strong> sends the first 45s as a mono WAV clip solely for transcription and does not save it permanently.
          </p>
        )}
      </div>

      {/* Primary Action Row */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={loading}
          onClick={() => void handleGenerate(primaryActionMode)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          {geminiReady
            ? draft
              ? 'Re-analyze with Gemini'
              : 'Analyze Song with Gemini'
            : customOpenAiConfigured
              ? draft
                ? 'Regenerate with AI'
                : 'Generate with AI'
              : 'Generate Safe Draft ($0)'}
        </button>

        {anyLiveBackend && (
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGenerate('local')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 border border-white/[0.1] disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Local Draft ($0)
          </button>
        )}

        {draft && (
          <button
            type="button"
            disabled={seoLoading}
            onClick={() => void handleSeoResearch()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 border border-sky-500/30 disabled:opacity-50"
          >
            {seoLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            {draft.seoResearch ? 'Refresh SEO Research' : 'Research Trending SEO'}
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

      {/* Editable Generated Output */}
      {draft && (
        <div className="pt-3 border-t border-white/[0.08] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2 text-slate-300">
              <span>
                Detected: <strong className="text-white">{draft.detectedGenre}</strong> ·{' '}
                <strong className="text-amber-300">{AI_LANGUAGE_LABELS[draft.detectedLanguage]}</strong>
                {draft.mood && (
                  <>
                    {' '}· <strong className="text-sky-200">{draft.mood}</strong>
                  </>
                )}
              </span>
              <span className="text-slate-400">
                Source:{' '}
                {draft.source === 'gemini-backend'
                  ? `Gemini Generated Draft (${draft.model || 'gemini-helium'})`
                  : draft.source === 'openai-backend'
                    ? `Custom AI Draft (${draft.model || 'server-proxy'})`
                    : 'Local Safe Draft ($0)'}
              </span>
              <span
                className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                  draft.lyricsConfidence === 'provided' || draft.lyricsConfidence === 'transcribed'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-white/[0.04] border-white/[0.1] text-slate-300'
                }`}
              >
                Lyrics:{' '}
                {draft.lyricsConfidence === 'transcribed'
                  ? 'Transcribed (verify)'
                  : draft.lyricsConfidence === 'provided'
                    ? 'Provided'
                    : 'Unavailable (none invented)'}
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

          {/* Grounded Trending SEO Research Panel */}
          {draft.seoResearch && (
            <div className="p-3.5 rounded-xl bg-[#080C17] border border-sky-500/25 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <h3 className="font-semibold text-sky-200 flex items-center gap-1.5">
                    <Search className="h-3.5 w-3.5 text-sky-400" />
                    Trending SEO Research
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                      {draft.seoResearch.source === 'gemini-grounded' ? 'Google Search Grounded' : 'Local Fallback'}
                    </span>
                  </h3>
                  <p className="text-[10px] text-slate-400">{draft.seoResearch.disclaimer}</p>
                </div>
                {draft.seoResearch.recommendedKeywords.length > 0 && (
                  <button
                    type="button"
                    onClick={handleApplyKeywordsToTags}
                    className="px-2.5 py-1 rounded-md text-[10px] font-medium bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 border border-sky-500/30"
                  >
                    Merge Keywords into Tags
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-2.5 rounded-lg bg-emerald-500/[0.06] border border-emerald-500/20 space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                    Verified Grounded Signals
                  </p>
                  {draft.seoResearch.verifiedSignals.length > 0 ? (
                    <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-200">
                      {draft.seoResearch.verifiedSignals.map((sig) => (
                        <li key={sig}>{sig}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] text-slate-400">
                      No external web signals returned for this query — relying on general SEO best practices only.
                    </p>
                  )}
                  {draft.seoResearch.sources.length > 0 && (
                    <div className="pt-1.5 border-t border-emerald-500/15 space-y-1">
                      <p className="text-[10px] text-emerald-200/80 font-medium">Sources:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {draft.seoResearch.sources.map((src) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-[10px] text-emerald-200 max-w-[260px] truncate"
                          >
                            <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                            <span className="truncate">{src.title || src.url}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.08] space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                    General SEO Recommendations
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-300">
                    {draft.seoResearch.generalSeoRecommendations.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                  {draft.seoResearch.relatedQueries.length > 0 && (
                    <p className="text-[10px] text-slate-400 pt-1">
                      Related searches: <span className="text-slate-200">{draft.seoResearch.relatedQueries.join(' · ')}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Approval-Gated Video Editing Plan Card */}
          {draft.editingPlan && (
            <div className="p-3.5 rounded-xl bg-[#080C17] border border-amber-400/25 space-y-3 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <h3 className="font-semibold text-amber-200 flex items-center gap-1.5">
                    <Wand2 className="h-3.5 w-3.5 text-amber-400" />
                    Suggested Video Editing Plan
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-200 border border-amber-400/30">
                      Approval Required
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-400">{draft.editingPlan.reasoning}</p>
                </div>
                {onApplyEditingPlan && (
                  <button
                    type="button"
                    onClick={handleApplyEditingPlan}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold shrink-0 ${
                      planApplied
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                        : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                    }`}
                  >
                    {planApplied ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Wand2 className="h-3.5 w-3.5" />}
                    {planApplied ? 'Editing Plan Applied' : 'Approve & Apply Editing Plan'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 text-[11px]">
                <div className="p-2 rounded bg-white/[0.03] border border-white/[0.06]">
                  <span className="text-slate-400 block text-[10px]">Template</span>
                  <span className="text-white font-medium">{draft.editingPlan.templateName}</span>
                </div>
                <div className="p-2 rounded bg-white/[0.03] border border-white/[0.06]">
                  <span className="text-slate-400 block text-[10px]">Color Grade</span>
                  <span className="text-white font-medium capitalize">{draft.editingPlan.colorGrade}</span>
                </div>
                <div className="p-2 rounded bg-white/[0.03] border border-white/[0.06]">
                  <span className="text-slate-400 block text-[10px]">Motion / Transition</span>
                  <span className="text-white font-medium capitalize">{draft.editingPlan.imageMotion}</span>
                </div>
                <div className="p-2 rounded bg-white/[0.03] border border-white/[0.06]">
                  <span className="text-slate-400 block text-[10px]">Visualizer</span>
                  <span className="text-white font-medium capitalize">{draft.editingPlan.visualizerType}</span>
                </div>
                <div className="p-2 rounded bg-white/[0.03] border border-white/[0.06]">
                  <span className="text-slate-400 block text-[10px]">Cartoon Layer</span>
                  <span className="text-white font-medium">
                    {draft.editingPlan.cartoonEnabled
                      ? `${draft.editingPlan.cartoonStyle} (${draft.editingPlan.cartoonMotion})`
                      : 'Off'}
                  </span>
                </div>
                <div className="p-2 rounded bg-white/[0.03] border border-white/[0.06]">
                  <span className="text-slate-400 block text-[10px]">Cartoon Overlay</span>
                  <span className="text-white font-medium capitalize">{draft.editingPlan.cartoonOverlay}</span>
                </div>
                <div className="p-2 rounded bg-white/[0.03] border border-white/[0.06]">
                  <span className="text-slate-400 block text-[10px]">Effects ({draft.editingPlan.videoEffectIntensity})</span>
                  <span className="text-white font-medium">{draft.editingPlan.videoEffectPresets.join(', ') || 'None'}</span>
                </div>
                <div className="p-2 rounded bg-white/[0.03] border border-white/[0.06]">
                  <span className="text-slate-400 block text-[10px]">Hook / Text Anim</span>
                  <span className="text-white font-medium capitalize">
                    {draft.editingPlan.hookEnabled ? 'Hook On' : 'Hook Off'} · {draft.editingPlan.textAnimation}
                  </span>
                </div>
              </div>

              <p className="text-[10px] text-slate-400">
                {draft.editingPlan.timingNotes} Nothing in your project changes until you click <strong>Approve &amp; Apply Editing Plan</strong>.
              </p>
            </div>
          )}

          {/* Editable Metadata Fields */}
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
                <span className="text-slate-400 block">Alternative Title Options (editable — click Use Title to swap)</span>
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
