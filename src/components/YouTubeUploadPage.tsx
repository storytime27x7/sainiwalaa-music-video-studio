import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Captions,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  Image as ImageIcon,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UploadCloud,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AiMetadataDraft,
  ExportedVideoResult,
  PageId,
  StudioProject,
  YouTubeAuthState,
  YouTubeUploadHistoryItem,
} from '../types/studio';
import { findDuplicateYouTubeUpload } from '../utils/aiMusicAssistant';
import { AiMusicAssistantPanel } from './AiMusicAssistantPanel';
import {
  appendYouTubeHistoryItem,
  clearYouTubeHistory,
  loadYouTubeHistory,
  updateYouTubeHistoryItemCaptionStatus,
} from '../utils/libraryStorage';
import { listCategorizedMedia, type CategorizedMediaRecord } from '../utils/mediaStorage';
import {
  formatBytes,
  validateExportMp4File,
  validateImageFile,
  validateSubtitleFile,
} from '../utils/security';
import { serializeToSrt, validateSubtitleFormat } from '../utils/srt';
import {
  AUTHORIZED_LOCAL_ORIGIN,
  AUTHORIZED_PRODUCTION_ORIGIN,
  connectYouTubeChannel,
  disconnectYouTubeChannel,
  generateYouTubeMetadataSuggestions,
  getRemainingTokenSeconds,
  hasCaptionsScope,
  isTokenExpired,
  sanitizeYouTubeMetadata,
  uploadCaptionTrackToYouTube,
  uploadVideoResumableToYouTube,
  YOUTUBE_CAPTIONS_SCOPE,
  YOUTUBE_CATEGORIES,
  YOUTUBE_LANGUAGES,
  YOUTUBE_UPLOAD_SCOPE,
  YouTubeApiError,
  type YouTubeSubtitlePayload,
  type YouTubeUploadProgressInfo,
  type YouTubeUploadResult,
} from '../utils/youtubeUploader';

interface YouTubeUploadPageProps {
  project: StudioProject;
  googleClientId: string;
  lastExportedVideo: ExportedVideoResult | null;
  authState: YouTubeAuthState;
  onChangeAuth: (next: YouTubeAuthState) => void;
  onNavigate: (page: PageId) => void;
  aiBackendUrl?: string;
  aiDailyLimit?: number;
  onSaveAiDraft?: (draft: AiMetadataDraft) => void;
}

type UploadLifecycle = 'idle' | 'uploading' | 'completed' | 'cancelled' | 'error';

interface SelectedSubtitleState {
  fileName: string;
  format: 'srt' | 'vtt';
  content: string;
  cueCount: number;
}

export function YouTubeUploadPage({
  project,
  googleClientId,
  lastExportedVideo,
  authState,
  onChangeAuth,
  onNavigate,
  aiBackendUrl,
  aiDailyLimit,
  onSaveAiDraft,
}: YouTubeUploadPageProps) {
  const approvedAi = project.aiMetadata?.approved ? project.aiMetadata : null;
  const [title, setTitle] = useState(
    approvedAi?.youtubeTitle ||
      (project.textOverlay.title
        ? `${project.textOverlay.title}${project.textOverlay.artist ? ` - ${project.textOverlay.artist}` : ''}`
        : project.name),
  );
  const [description, setDescription] = useState(
    approvedAi?.youtubeDescription ||
      `${project.textOverlay.title || project.name}\nArtist: ${project.textOverlay.artist || 'Independent'}\nCreated with SAINIWALAA Music Video Studio.`,
  );
  const [tagsInput, setTagsInput] = useState(
    approvedAi?.youtubeTagsInput || 'music video, visualizer, sainiwalaa studio',
  );
  const [hashtagsInput, setHashtagsInput] = useState(
    approvedAi?.hashtagsInput || '#MusicVideo #OfficialAudio #SAINIWALAA',
  );
  const [categoryId, setCategoryId] = useState(approvedAi?.suggestedCategoryId || '10');
  const [language, setLanguage] = useState(
    approvedAi?.detectedLanguage === 'raj'
      ? 'hi'
      : approvedAi?.detectedLanguage === 'hi-en'
        ? 'hi'
        : approvedAi?.detectedLanguage === 'en'
          ? 'en'
          : approvedAi?.detectedLanguage === 'pa'
            ? 'pa'
            : 'hi',
  );
  const [privacyStatus, setPrivacyStatus] = useState<'private' | 'unlisted' | 'public'>('private');
  const [madeForKids, setMadeForKids] = useState(false);
  const [suggestionNotice, setSuggestionNotice] = useState<string | null>(
    approvedAi
      ? `Approved AI metadata prefilled (${approvedAi.detectedGenre}). Ready to review and upload.`
      : null,
  );
  const [showAiAssistant, setShowAiAssistant] = useState(false);
  const [allowDuplicateUpload, setAllowDuplicateUpload] = useState(false);
  const lastSyncedAiTimestampRef = useRef<string | null>(approvedAi?.generatedAt ?? null);

  useEffect(() => {
    const latest = project.aiMetadata?.approved ? project.aiMetadata : null;
    if (!latest || latest.generatedAt === lastSyncedAiTimestampRef.current) return;
    lastSyncedAiTimestampRef.current = latest.generatedAt;
    if (latest.youtubeTitle) setTitle(latest.youtubeTitle);
    if (latest.youtubeDescription) setDescription(latest.youtubeDescription);
    if (latest.youtubeTagsInput) setTagsInput(latest.youtubeTagsInput);
    if (latest.hashtagsInput) setHashtagsInput(latest.hashtagsInput);
    if (latest.suggestedCategoryId) setCategoryId(latest.suggestedCategoryId);
    setSuggestionNotice('Approved metadata prefilled. Review and edit before uploading — nothing publishes automatically.');
  }, [project.aiMetadata]);

  const [videoSource, setVideoSource] = useState<'exported' | 'saved' | 'local'>(
    lastExportedVideo ? 'exported' : 'local',
  );
  const [savedExports, setSavedExports] = useState<CategorizedMediaRecord[]>([]);
  const [selectedSavedKey, setSelectedSavedKey] = useState<string | null>(null);
  const [localMp4File, setLocalMp4File] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [subtitleTrack, setSubtitleTrack] = useState<SelectedSubtitleState | null>(null);
  const [subtitleName, setSubtitleName] = useState('');
  const [subtitleLanguage, setSubtitleLanguage] = useState('hi');
  const [subtitleError, setSubtitleError] = useState<string | null>(null);
  const [confirmedRights, setConfirmedRights] = useState(false);

  const [connecting, setConnecting] = useState(false);
  const [grantingCaptions, setGrantingCaptions] = useState(false);
  const [retryingCaptions, setRetryingCaptions] = useState(false);
  const [lifecycle, setLifecycle] = useState<UploadLifecycle>('idle');
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadStage, setUploadStage] = useState('');
  const [uploadTelemetry, setUploadTelemetry] = useState<YouTubeUploadProgressInfo | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<YouTubeUploadResult | null>(null);
  const [history, setHistory] = useState<YouTubeUploadHistoryItem[]>(() => loadYouTubeHistory());
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    getRemainingTokenSeconds(authState.expiresAt),
  );

  const uploadAbortRef = useRef<AbortController | null>(null);
  const resumableUrlRef = useRef<string | null>(null);
  const mp4InputRef = useRef<HTMLInputElement>(null);
  const thumbInputRef = useRef<HTMLInputElement>(null);
  const subtitleInputRef = useRef<HTMLInputElement>(null);

  const applyDraftToForm = (draft: AiMetadataDraft) => {
    setTitle(draft.youtubeTitle);
    setDescription(draft.youtubeDescription);
    setTagsInput(draft.youtubeTagsInput);
    setHashtagsInput(draft.hashtagsInput);
    setCategoryId(draft.suggestedCategoryId || '10');
    const langCode =
      draft.detectedLanguage === 'en'
        ? 'en'
        : draft.detectedLanguage === 'pa'
          ? 'pa'
          : 'hi';
    setLanguage(langCode);
    setSubtitleLanguage(langCode);
    setSuggestionNotice(
      `Approved AI metadata applied (${draft.detectedGenre}${draft.thumbnailText ? ` · Thumbnail idea: "${draft.thumbnailText}"` : ''}).`,
    );
  };

  useEffect(() => {
    if (project.aiMetadata?.approved) {
      applyDraftToForm(project.aiMetadata);
      return;
    }
    setTitle(
      project.textOverlay.title
        ? `${project.textOverlay.title}${project.textOverlay.artist ? ` - ${project.textOverlay.artist}` : ''}`
        : project.name,
    );
    setDescription(
      `${project.textOverlay.title || project.name}\nArtist: ${project.textOverlay.artist || 'Independent'}\nCreated with SAINIWALAA Music Video Studio.`,
    );
    setSuggestionNotice(null);
  }, [
    project.id,
    project.name,
    project.textOverlay.title,
    project.textOverlay.artist,
    project.aiMetadata?.approved,
    project.aiMetadata?.approvedAt,
  ]);

  useEffect(() => {
    if (lastExportedVideo) {
      setVideoSource('exported');
    }
  }, [lastExportedVideo]);

  useEffect(() => {
    let active = true;
    listCategorizedMedia('exported')
      .then((records) => {
        if (!active) return;
        const valid = records.filter((r) => r.blob instanceof Blob && r.sizeBytes > 0);
        setSavedExports(valid);
        if (!lastExportedVideo && !localMp4File && valid.length > 0) {
          setSelectedSavedKey((prev) => prev || valid[0].key);
          setVideoSource((prev) => (prev === 'local' ? 'saved' : prev));
        }
      })
      .catch(() => {
        // IndexedDB unavailable in non-supporting environments
      });
    return () => {
      active = false;
    };
  }, [lastExportedVideo, localMp4File]);

  // Monitor in-memory OAuth access token expiration and automatically clear expired sessions when idle
  useEffect(() => {
    if (!authState.accessToken || !authState.expiresAt) {
      setRemainingSeconds(0);
      return;
    }

    const tick = () => {
      const left = getRemainingTokenSeconds(authState.expiresAt);
      setRemainingSeconds(left);
      if (lifecycle !== 'uploading' && isTokenExpired(authState.expiresAt, 0)) {
        onChangeAuth({
          accessToken: null,
          expiresAt: null,
          channelTitle: null,
          channelId: null,
          scope: undefined,
          authorizedAt: undefined,
        });
        setSessionNotice(
          'Your Google OAuth session expired. Reconnect your YouTube channel to authorize a fresh upload token.',
        );
      }
    };

    tick();
    const timer = window.setInterval(tick, 1_000);
    return () => window.clearInterval(timer);
  }, [authState.accessToken, authState.expiresAt, lifecycle, onChangeAuth]);

  // Reset cached resumable session URL if the selected video changes
  useEffect(() => {
    resumableUrlRef.current = null;
  }, [videoSource, selectedSavedKey, lastExportedVideo, localMp4File]);

  const isConnected = Boolean(
    authState.accessToken && authState.expiresAt && !isTokenExpired(authState.expiresAt, 5_000),
  );
  const captionsAuthorized = isConnected && hasCaptionsScope(authState.scope);

  const selectedSavedRecord =
    videoSource === 'saved'
      ? savedExports.find((r) => r.key === selectedSavedKey) ?? null
      : null;

  const activeVideoBlob: Blob | null =
    videoSource === 'exported' && lastExportedVideo
      ? lastExportedVideo.blob
      : videoSource === 'saved' && selectedSavedRecord
        ? selectedSavedRecord.blob
        : videoSource === 'local' && localMp4File
          ? localMp4File
          : null;

  const activeVideoName =
    videoSource === 'exported' && lastExportedVideo
      ? lastExportedVideo.fileName
      : videoSource === 'saved' && selectedSavedRecord
        ? selectedSavedRecord.fileName
        : localMp4File?.name ?? 'video.mp4';

  const activeVideoSize =
    videoSource === 'exported' && lastExportedVideo
      ? lastExportedVideo.sizeBytes
      : videoSource === 'saved' && selectedSavedRecord
        ? selectedSavedRecord.sizeBytes
        : localMp4File?.size ?? 0;

  const activeVideoSourceLabel =
    videoSource === 'exported' && lastExportedVideo
      ? 'Current Studio Export'
      : videoSource === 'saved' && selectedSavedRecord
        ? 'Saved Studio Export (IndexedDB)'
        : localMp4File
          ? 'Local MP4 File'
          : '';

  const duplicateUpload = activeVideoBlob
    ? findDuplicateYouTubeUpload(history, activeVideoName, activeVideoSize)
    : null;

  const resetUploadStatusForNewVideo = () => {
    resumableUrlRef.current = null;
    setAllowDuplicateUpload(false);
    setUploadResult(null);
    setErrorMsg(null);
    setUploadPct(0);
    setUploadStage('');
    setUploadTelemetry(null);
    setLifecycle((prev) => (prev === 'uploading' ? prev : 'idle'));
  };

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const isLocalhostOrigin =
    currentOrigin === AUTHORIZED_LOCAL_ORIGIN ||
    currentOrigin.startsWith('http://localhost:') ||
    currentOrigin.startsWith('http://127.0.0.1:');
  const isAuthorizedOrigin =
    currentOrigin === AUTHORIZED_PRODUCTION_ORIGIN || isLocalhostOrigin;

  const uploading = lifecycle === 'uploading';

  const handleConnect = async (includeCaptionsScope = false) => {
    setErrorMsg(null);
    setSessionNotice(null);
    try {
      setConnecting(true);
      const next = await connectYouTubeChannel(googleClientId, {
        prompt: 'select_account consent',
        includeCaptionsScope,
      });
      onChangeAuth(next);
      if (includeCaptionsScope && !hasCaptionsScope(next.scope)) {
        setSessionNotice(
          'Connected for video upload, but YouTube Captions permission was not checked on the consent screen.',
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to connect YouTube account.');
    } finally {
      setConnecting(false);
    }
  };

  const handleGrantCaptionsPermission = async (): Promise<YouTubeAuthState | null> => {
    setErrorMsg(null);
    setSubtitleError(null);
    try {
      setGrantingCaptions(true);
      const next = await connectYouTubeChannel(googleClientId, {
        prompt: 'select_account consent',
        includeCaptionsScope: true,
      });
      onChangeAuth(next);
      if (!hasCaptionsScope(next.scope)) {
        setSubtitleError(
          'Google returned without the youtube.force-ssl captions scope. Check the captions permission box to upload SRT/VTT tracks.',
        );
        return null;
      }
      setSessionNotice('Captions permission granted for this session.');
      return next;
    } catch (err) {
      setSubtitleError(
        err instanceof Error ? err.message : 'Failed to authorize YouTube captions permission.',
      );
      return null;
    } finally {
      setGrantingCaptions(false);
    }
  };

  const handleDisconnect = () => {
    uploadAbortRef.current?.abort();
    resumableUrlRef.current = null;
    disconnectYouTubeChannel(authState.accessToken);
    onChangeAuth({
      accessToken: null,
      expiresAt: null,
      channelTitle: null,
      channelId: null,
      scope: undefined,
      authorizedAt: undefined,
    });
    setLifecycle('idle');
    setUploadTelemetry(null);
    setErrorMsg(null);
    setSessionNotice('Signed out. OAuth access token revoked and removed from memory.');
  };

  const handleCancelUpload = () => {
    uploadAbortRef.current?.abort();
  };

  const handleSuggestMetadata = () => {
    const suggested = generateYouTubeMetadataSuggestions({
      project,
      currentTitle: title,
      categoryId,
      language,
    });
    setTitle(suggested.title);
    setDescription(suggested.description);
    setTagsInput(suggested.tagsInput);
    setHashtagsInput(suggested.hashtagsInput);
    setSuggestionNotice(
      'Metadata suggestions applied below. Review and edit freely before clicking Upload Video.',
    );
  };

  const handleLoadStudioLyricsAsSrt = () => {
    setSubtitleError(null);
    if (!project.captions || project.captions.length === 0) {
      setSubtitleError('No lyric cues found in the current Studio timeline.');
      return;
    }
    const srtContent = serializeToSrt(project.captions);
    const check = validateSubtitleFormat(srtContent, 'srt');
    if (!check.valid) {
      setSubtitleError(check.error || 'Studio lyrics could not be formatted as SRT.');
      return;
    }
    const fileName = `${(project.name || 'studio_lyrics').replace(/[^a-zA-Z0-9_-]+/g, '_')}.srt`;
    setSubtitleTrack({
      fileName,
      format: 'srt',
      content: srtContent,
      cueCount: check.cueCount,
    });
    setSubtitleName((project.name || 'Studio Lyrics').slice(0, 60));
  };

  const handleSelectSubtitleFile = async (file: File) => {
    setSubtitleError(null);
    const fileCheck = validateSubtitleFile(file);
    if (!fileCheck.valid) {
      setSubtitleError(fileCheck.error || 'Invalid subtitle file.');
      return;
    }
    const ext = file.name.toLowerCase().endsWith('.vtt') ? 'vtt' : 'srt';
    const text = await file.text();
    const formatCheck = validateSubtitleFormat(text, ext);
    if (!formatCheck.valid) {
      setSubtitleError(formatCheck.error || `Invalid ${ext.toUpperCase()} subtitle format.`);
      return;
    }
    setSubtitleTrack({
      fileName: file.name,
      format: ext,
      content: text,
      cueCount: formatCheck.cueCount,
    });
    setSubtitleName(file.name.replace(/\.(srt|vtt)$/i, '').slice(0, 60));
  };

  const handleUpload = async () => {
    setErrorMsg(null);
    setSessionNotice(null);
    setUploadResult(null);
    setUploadTelemetry(null);

    if (!isConnected || !authState.accessToken) {
      setErrorMsg('Connect and authorize your YouTube channel first.');
      return;
    }
    if (!activeVideoBlob) {
      setErrorMsg('Select an exported MP4 or upload a local MP4 file first.');
      return;
    }
    if (duplicateUpload && !allowDuplicateUpload) {
      setErrorMsg(
        `This exact MP4 ("${duplicateUpload.fileName}") was already uploaded (${duplicateUpload.videoUrl}). Check "Upload anyway" only if you intend to create a duplicate.`,
      );
      return;
    }
    if (!confirmedRights) {
      setErrorMsg('Please confirm ownership/distribution rights and explicit upload permission.');
      return;
    }
    if (subtitleError) {
      setErrorMsg('Resolve or clear the invalid subtitle file before uploading.');
      return;
    }

    const controller = new AbortController();
    uploadAbortRef.current = controller;

    try {
      const metadata = sanitizeYouTubeMetadata({
        title,
        description,
        tagsInput,
        hashtagsInput,
        categoryId,
        defaultLanguage: language || undefined,
        privacyStatus,
        madeForKids,
      });

      const subtitlePayload: YouTubeSubtitlePayload | null = subtitleTrack
        ? {
            content: subtitleTrack.content,
            format: subtitleTrack.format,
            language: subtitleLanguage || 'en',
            name: subtitleName.trim() || subtitleTrack.fileName.replace(/\.(srt|vtt)$/i, ''),
          }
        : null;

      setLifecycle('uploading');
      setUploadPct(1);
      setUploadStage('Starting resumable YouTube upload...');

      const res = await uploadVideoResumableToYouTube({
        accessToken: authState.accessToken,
        expiresAt: authState.expiresAt,
        grantedScope: authState.scope,
        videoFile: activeVideoBlob,
        metadata,
        thumbnailFile,
        subtitle: subtitlePayload,
        signal: controller.signal,
        existingUploadUrl: resumableUrlRef.current,
        onSessionCreated: (url) => {
          resumableUrlRef.current = url;
        },
        onProgress: (pct, stage, info) => {
          setUploadPct(pct);
          setUploadStage(stage);
          if (info) setUploadTelemetry(info);
        },
      });

      setLifecycle('completed');
      setUploadResult(res);
      resumableUrlRef.current = null;

      if (res.channelTitle || res.channelId) {
        onChangeAuth({
          ...authState,
          channelTitle: res.channelTitle || authState.channelTitle,
          channelId: res.channelId ?? authState.channelId,
        });
      }

      const updatedHistory = appendYouTubeHistoryItem({
        id: `yt_${Date.now()}`,
        title: metadata.title,
        videoId: res.videoId,
        videoUrl: res.videoUrl,
        channelTitle: res.channelTitle || authState.channelTitle || null,
        channelId: res.channelId ?? authState.channelId ?? null,
        privacyStatus: metadata.privacyStatus,
        categoryId: metadata.categoryId,
        language: metadata.defaultLanguage,
        madeForKids: metadata.madeForKids,
        captionUploaded: res.captionUploaded,
        fileName: activeVideoName,
        fileSize: activeVideoBlob.size,
        uploadedAt: new Date().toISOString(),
      });
      setHistory(updatedHistory);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setLifecycle('cancelled');
        setUploadStage('Upload cancelled. You can click Retry Upload to resume from the last byte.');
        setErrorMsg('Upload cancelled by user.');
      } else if (err instanceof YouTubeApiError && err.isAuthExpired) {
        onChangeAuth({
          accessToken: null,
          expiresAt: null,
          channelTitle: null,
          channelId: null,
          scope: undefined,
          authorizedAt: undefined,
        });
        setLifecycle('error');
        setErrorMsg(err.message);
      } else if (err instanceof YouTubeApiError && (err.isSessionExpired || err.isNotFound)) {
        resumableUrlRef.current = null;
        setLifecycle('error');
        setErrorMsg(err.message);
      } else {
        setLifecycle('error');
        setErrorMsg(err instanceof Error ? err.message : 'YouTube upload failed.');
      }
    } finally {
      uploadAbortRef.current = null;
    }
  };

  const handleRetrySubtitleOnUploadedVideo = async () => {
    if (!uploadResult || !subtitleTrack) return;
    setSubtitleError(null);
    try {
      setRetryingCaptions(true);
      let activeAuth = authState;
      if (!activeAuth.accessToken || !hasCaptionsScope(activeAuth.scope)) {
        const granted = await handleGrantCaptionsPermission();
        if (!granted || !granted.accessToken) return;
        activeAuth = granted;
      }

      const resolvedTrackName =
        subtitleName.trim() || subtitleTrack.fileName.replace(/\.(srt|vtt)$/i, '');
      const captionRes = await uploadCaptionTrackToYouTube({
        accessToken: activeAuth.accessToken!,
        grantedScope: activeAuth.scope,
        videoId: uploadResult.videoId,
        subtitle: {
          content: subtitleTrack.content,
          format: subtitleTrack.format,
          language: subtitleLanguage || 'en',
          name: resolvedTrackName,
        },
      });

      setUploadResult((prev) =>
        prev
          ? {
              ...prev,
              captionUploaded: true,
              captionStatus: 'uploaded',
              captionTrackId: captionRes.id,
              captionTrackName: resolvedTrackName,
              captionWarning: undefined,
            }
          : prev,
      );
      const updatedHistory = updateYouTubeHistoryItemCaptionStatus(uploadResult.videoId, true);
      setHistory(updatedHistory);
      setSessionNotice(`Subtitle track "${resolvedTrackName}" uploaded and confirmed by YouTube.`);
    } catch (err) {
      setSubtitleError(
        err instanceof Error ? err.message : 'Failed to upload subtitle track to YouTube.',
      );
    } finally {
      setRetryingCaptions(false);
    }
  };

  const remainingMinutes = Math.floor(remainingSeconds / 60);

  return (
    <div className="p-4 sm:p-8 max-w-[1160px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(1.25rem,2.6vw,1.5rem)] font-bold text-white">YouTube Direct Upload</h1>
          <p className="text-sm text-slate-400 mt-1">
            Official Google Identity Services OAuth 2.0 + YouTube Data API v3 resumable uploader (Default: Private).
          </p>
        </div>
        <div className="text-xs font-mono text-slate-400 text-left sm:text-right w-full sm:w-auto">
          <div>
            Scope:{' '}
            <span className="text-amber-300">
              {captionsAuthorized ? 'youtube.upload + captions' : 'youtube.upload (Minimum)'}
            </span>
          </div>
          <div>
            Client: <span className="text-slate-300">SAINIWALAA Music Video Studio Web Client</span>
          </div>
        </div>
      </div>

      {/* OAuth Client Configuration Check */}
      {!googleClientId.trim() && (
        <div className="p-5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1.5 text-xs text-amber-100 leading-relaxed">
              <p className="font-semibold text-sm text-amber-300">
                Google OAuth Web Client ID Not Configured
              </p>
              <p>
                All audio editing, mixing, bundle creation, visualizer, timeline, and MP4 export features work locally without YouTube OAuth. To enable direct YouTube uploads, set <code className="font-mono text-amber-300">VITE_GOOGLE_CLIENT_ID</code> at build time or paste your public Web Client ID in Studio Settings (OAuth Client Secrets are never used or stored in frontend code).
              </p>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 mt-1 rounded-lg bg-amber-400 text-slate-950 font-semibold"
              >
                Open Settings to Add Client ID
              </button>
            </div>
          </div>
        </div>
      )}

      {googleClientId.trim() && currentOrigin && !isAuthorizedOrigin && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-100">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            Current browser origin is <code className="font-mono text-amber-300">{currentOrigin}</code>. Authorized JavaScript Origins must include{' '}
            <code className="font-mono text-amber-300">{AUTHORIZED_PRODUCTION_ORIGIN}</code> (production) and{' '}
            <code className="font-mono text-amber-300">{AUTHORIZED_LOCAL_ORIGIN}</code> (local dev) in Google Cloud Console (Project <code className="font-mono">624065254021</code>).
          </span>
        </div>
      )}

      {/* Multi-User Channel Connection Card */}
      <section className="p-4 sm:p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
          <span
            aria-hidden="true"
            className="h-11 w-11 rounded-xl bg-amber-400/12 border border-amber-400/30 flex items-center justify-center shrink-0"
          >
            <UploadCloud className={`h-5 w-5 ${isConnected ? 'text-emerald-400' : 'text-amber-400'}`} />
          </span>
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="sainiwalaa-brand-text sainiwalaa-brand-text--subtle font-display text-xs font-bold tracking-wider uppercase">
                SAINIWALAA
              </span>
              <span className="text-[11px] font-medium text-amber-300/95">
                Music Video Studio
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <p className="text-xs text-slate-400">Google OAuth 2.0 Session (In-Memory Only)</p>
              {isConnected && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-300">
                  <Clock className="h-3 w-3" />
                  {remainingMinutes > 0 ? `~${remainingMinutes}m left` : `${remainingSeconds}s left`}
                </span>
              )}
            </div>
            <p className="font-display text-base font-semibold text-white truncate">
              {isConnected ? authState.channelTitle || 'Authorized YouTube Account' : 'Not Connected'}
            </p>
            <p className="text-xs text-slate-400 break-words">
              Default login requests only <code className="font-mono text-slate-300 break-all">{YOUTUBE_UPLOAD_SCOPE}</code> so every visitor connects their own YouTube account. No tokens are persisted to storage.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full sm:w-auto">
          {isConnected ? (
            <>
              <button
                type="button"
                disabled={uploading || connecting}
                onClick={() => void handleConnect(false)}
                className="flex-1 xs:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 border border-white/[0.08] disabled:opacity-40"
              >
                <RefreshCw className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                Switch Account
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={handleDisconnect}
                className="flex-1 xs:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-rose-500/15 text-slate-200 hover:text-rose-200 border border-white/[0.08] disabled:opacity-40"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                Sign Out &amp; Revoke
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={!googleClientId.trim() || connecting}
              onClick={() => void handleConnect(false)}
              className="w-full xs:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {connecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5" />}
              {connecting ? 'Authorizing...' : 'Connect YouTube Channel'}
            </button>
          )}
        </div>
      </section>

      {sessionNotice && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
          <Clock className="h-4 w-4 text-amber-400 shrink-0" />
          <span>{sessionNotice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-200">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          {isConnected && activeVideoBlob && confirmedRights && !uploading && (
            <button
              type="button"
              onClick={() => void handleUpload()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-white font-semibold shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry Upload
            </button>
          )}
        </div>
      )}

      {uploadResult && (
        <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
              <CheckCircle2 className="h-4 w-4" />
              Video Confirmed on YouTube ({privacyStatus})
              {uploadResult.channelTitle && (
                <span className="text-xs font-normal text-emerald-200">
                  · Channel: {uploadResult.channelTitle}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={uploadResult.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300"
              >
                Open Video on YouTube
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={`https://studio.youtube.com/video/${encodeURIComponent(uploadResult.videoId)}/edit`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.08] text-emerald-200 hover:bg-white/[0.14]"
              >
                YouTube Studio
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono">
            <span className="text-slate-300">
              Video ID: <span className="text-white select-all">{uploadResult.videoId}</span>
            </span>
            <span className="text-amber-300 break-all">{uploadResult.videoUrl}</span>
          </div>

          {uploadResult.thumbnailWarning && (
            <p className="text-xs text-amber-200">{uploadResult.thumbnailWarning}</p>
          )}

          {uploadResult.captionStatus === 'uploaded' && (
            <p className="text-xs text-emerald-200 flex flex-wrap items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>
                Subtitle / caption track confirmed uploaded to YouTube (
                {subtitleLanguage.toUpperCase()}
                {uploadResult.captionTrackName ? ` · "${uploadResult.captionTrackName}"` : ''}
                {uploadResult.captionTrackId ? ` · ID: ${uploadResult.captionTrackId}` : ''}).
              </span>
            </p>
          )}

          {(uploadResult.captionStatus === 'failed' ||
            uploadResult.captionStatus === 'permission-required') && (
            <div className="p-3 rounded-lg bg-amber-500/15 border border-amber-400/40 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-100">
              <span>{uploadResult.captionWarning}</span>
              {subtitleTrack && (
                <button
                  type="button"
                  disabled={retryingCaptions || grantingCaptions}
                  onClick={() => void handleRetrySubtitleOnUploadedVideo()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-semibold shrink-0 disabled:opacity-50"
                >
                  {retryingCaptions || grantingCaptions ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Captions className="h-3.5 w-3.5" />
                  )}
                  {captionsAuthorized ? 'Retry Subtitle Upload' : 'Authorize & Upload Subtitles'}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Upload Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-white">Video Metadata</h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => setShowAiAssistant((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {showAiAssistant ? 'Hide AI Assistant' : 'AI Music Assistant'}
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={handleSuggestMetadata}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/30 disabled:opacity-40"
              >
                Quick Suggest
              </button>
            </div>
          </div>

          {showAiAssistant && (
            <AiMusicAssistantPanel
              project={project}
              aiBackendUrl={aiBackendUrl}
              aiDailyLimit={aiDailyLimit}
              compact
              onSaveDraft={(draft) => onSaveAiDraft?.(draft)}
              onApplyToYouTube={(draft) => {
                onSaveAiDraft?.(draft);
                applyDraftToForm(draft);
                setShowAiAssistant(false);
              }}
            />
          )}

          {project.aiMetadata?.approved && project.aiMetadata.thumbnailText && (
            <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-100">
              Approved AI Thumbnail Text Idea:{' '}
              <strong className="text-white select-all">{project.aiMetadata.thumbnailText}</strong>
            </div>
          )}

          {suggestionNotice && (
            <div className="p-2.5 rounded-lg bg-amber-400/10 border border-amber-400/25 text-[11px] text-amber-200 flex items-center justify-between gap-2">
              <span>{suggestionNotice}</span>
              <button
                type="button"
                aria-label="Dismiss suggestion notice"
                onClick={() => setSuggestionNotice(null)}
                className="text-amber-300 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <label className="block space-y-1 text-xs">
            <span className="text-slate-400">Video Title (max 100 chars)</span>
            <input
              type="text"
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="text-slate-400">
              Description (kept separate from SRT/VTT caption tracks)
            </span>
            <textarea
              rows={4}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Tags / Keywords (comma-separated)</span>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="music video, visualizer, hindi song"
                className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Hashtags (space or comma separated)</span>
              <input
                type="text"
                value={hashtagsInput}
                onChange={(e) => setHashtagsInput(e.target.value)}
                placeholder="#MusicVideo #OfficialAudio #SAINIWALAA"
                className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-400 block">Category</span>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100"
              >
                {YOUTUBE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-400 block">Video Language</span>
              <select
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value);
                  if (e.target.value) setSubtitleLanguage(e.target.value);
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100"
              >
                {YOUTUBE_LANGUAGES.map((lang) => (
                  <option key={lang.code || 'none'} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-400 block">Visibility (Default: Private)</span>
              <select
                value={privacyStatus}
                onChange={(e) =>
                  setPrivacyStatus(e.target.value as 'private' | 'unlisted' | 'public')
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100"
              >
                <option value="private">Private (Recommended)</option>
                <option value="unlisted">Unlisted</option>
                <option value="public">Public</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-400 block">Made for Kids</span>
              <select
                value={madeForKids ? 'yes' : 'no'}
                onChange={(e) => setMadeForKids(e.target.value === 'yes')}
                className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100"
              >
                <option value="no">No, not made for kids</option>
                <option value="yes">Yes, made for kids</option>
              </select>
            </label>
          </div>
        </div>

        <div className="lg:col-span-5 p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <h2 className="font-display text-base font-semibold text-white">
              MP4, Thumbnail &amp; Subtitles
            </h2>

            {lastExportedVideo && (
              <button
                type="button"
                disabled={uploading}
                onClick={() => {
                  resetUploadStatusForNewVideo();
                  setVideoSource('exported');
                }}
                className={`w-full p-3 rounded-lg border text-left text-xs disabled:opacity-50 ${
                  videoSource === 'exported'
                    ? 'bg-amber-400/15 border-amber-400 text-amber-100'
                    : 'bg-[#080C17] border-white/[0.08] text-slate-300 hover:border-white/[0.2]'
                }`}
              >
                <p className="font-semibold">Use Current Studio Exported MP4</p>
                <p className="font-mono text-[11px] text-slate-400 mt-0.5 truncate">
                  {lastExportedVideo.fileName} · {formatBytes(lastExportedVideo.sizeBytes)}
                </p>
              </button>
            )}

            {savedExports.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-slate-400">
                  Saved Studio Exports in Browser ({savedExports.length})
                </p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                  {savedExports.slice(0, 5).map((rec) => {
                    const selected = videoSource === 'saved' && selectedSavedKey === rec.key;
                    return (
                      <button
                        key={rec.key}
                        type="button"
                        disabled={uploading}
                        onClick={() => {
                          resetUploadStatusForNewVideo();
                          setSelectedSavedKey(rec.key);
                          setVideoSource('saved');
                        }}
                        className={`w-full p-2.5 rounded-lg border text-left text-xs disabled:opacity-50 ${
                          selected
                            ? 'bg-amber-400/15 border-amber-400 text-amber-100'
                            : 'bg-[#080C17] border-white/[0.08] text-slate-300 hover:border-white/[0.2]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium truncate">{rec.fileName}</span>
                          <span className="font-mono text-[11px] text-amber-300 shrink-0">
                            {formatBytes(rec.sizeBytes)}
                          </span>
                        </div>
                        <p className="text-[10px] font-mono text-slate-400 mt-0.5">
                          Exported {new Date(rec.updatedAt).toLocaleString()}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <input
                ref={mp4InputRef}
                type="file"
                accept="video/mp4,.mp4"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  const check = validateExportMp4File(file);
                  if (!check.valid) {
                    setErrorMsg(check.error || 'Invalid MP4 file.');
                    return;
                  }
                  resetUploadStatusForNewVideo();
                  setLocalMp4File(file);
                  setVideoSource('local');
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => mp4InputRef.current?.click()}
                className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-medium border disabled:opacity-40 ${
                  videoSource === 'local' && localMp4File
                    ? 'bg-amber-400/15 border-amber-400 text-amber-100'
                    : 'bg-white/[0.06] hover:bg-white/[0.1] text-slate-100 border-white/[0.08]'
                }`}
              >
                <Upload className="h-3.5 w-3.5 text-amber-400" />
                {videoSource === 'local' && localMp4File ? 'Change Local MP4 File' : 'Select Local MP4 File'}
              </button>
              {activeVideoBlob && (
                <div className="mt-2 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[11px] space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-emerald-300 font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      Selected MP4 Ready
                    </span>
                    <span className="font-mono text-[10px] text-emerald-200/90">
                      {activeVideoSourceLabel}
                    </span>
                  </div>
                  <p className="font-mono text-slate-200 truncate">
                    {activeVideoName} ({formatBytes(activeVideoSize)})
                  </p>
                </div>
              )}
            </div>

            {/* Thumbnail Upload */}
            <div className="pt-2 border-t border-white/[0.08] space-y-2">
              <input
                ref={thumbInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  const check = validateImageFile(file);
                  if (!check.valid) {
                    setErrorMsg(check.error || 'Invalid thumbnail image.');
                    return;
                  }
                  setErrorMsg(null);
                  setThumbnailFile(file);
                }}
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => thumbInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium bg-[#080C17] hover:bg-white/[0.06] text-slate-200 border border-white/[0.08] disabled:opacity-40 truncate"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">
                    {thumbnailFile ? `Thumbnail: ${thumbnailFile.name}` : 'Optional Custom Thumbnail (PNG/JPG)'}
                  </span>
                </button>
                {thumbnailFile && (
                  <button
                    type="button"
                    disabled={uploading}
                    aria-label="Remove thumbnail"
                    onClick={() => setThumbnailFile(null)}
                    className="p-2 rounded-lg bg-[#080C17] border border-white/[0.08] text-slate-400 hover:text-rose-300"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Subtitles / Captions (SRT / VTT) */}
            <div className="pt-2 border-t border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium flex items-center gap-1.5">
                  <Captions className="h-3.5 w-3.5 text-amber-400" />
                  Subtitles / Captions (SRT / VTT)
                </span>
                {project.captions.length > 0 && (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={handleLoadStudioLyricsAsSrt}
                    className="text-[11px] text-amber-300 hover:underline disabled:opacity-40"
                  >
                    Use Studio Lyrics ({project.captions.length})
                  </button>
                )}
              </div>

              <input
                ref={subtitleInputRef}
                type="file"
                accept=".srt,.vtt,text/vtt,text/plain,application/x-subrip"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleSelectSubtitleFile(file);
                }}
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => subtitleInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium bg-[#080C17] hover:bg-white/[0.06] text-slate-200 border border-white/[0.08] disabled:opacity-40 truncate"
                >
                  <Captions className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">
                    {subtitleTrack
                      ? `${subtitleTrack.fileName} (${subtitleTrack.cueCount} cues)`
                      : 'Attach .SRT or .VTT Subtitles'}
                  </span>
                </button>
                {subtitleTrack && (
                  <button
                    type="button"
                    disabled={uploading}
                    aria-label="Remove subtitle file"
                    onClick={() => {
                      setSubtitleTrack(null);
                      setSubtitleName('');
                      setSubtitleError(null);
                    }}
                    className="p-2 rounded-lg bg-[#080C17] border border-white/[0.08] text-slate-400 hover:text-rose-300"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {subtitleTrack && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 xs:grid-cols-2 gap-2 text-[11px] text-slate-300">
                    <label className="space-y-1">
                      <span className="block text-slate-400">Subtitle Track Name</span>
                      <input
                        type="text"
                        maxLength={60}
                        disabled={uploading}
                        value={subtitleName}
                        onChange={(e) => setSubtitleName(e.target.value)}
                        placeholder="e.g. Official Lyrics"
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="block text-slate-400">Subtitle Language</span>
                      <select
                        value={subtitleLanguage}
                        disabled={uploading}
                        onChange={(e) => setSubtitleLanguage(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#080C17] border border-white/[0.1] text-slate-100"
                      >
                        {YOUTUBE_LANGUAGES.filter((l) => l.code).map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {!captionsAuthorized && (
                    <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-100 space-y-1.5">
                      <p>
                        YouTube caption uploads require additional permission (<code className="font-mono text-amber-300">{YOUTUBE_CAPTIONS_SCOPE}</code>). Your video will still upload without it, or authorize captions now:
                      </p>
                      <button
                        type="button"
                        disabled={!isConnected || grantingCaptions || uploading}
                        onClick={() => void handleGrantCaptionsPermission()}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-400 text-slate-950 font-semibold disabled:opacity-40"
                      >
                        {grantingCaptions ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Captions className="h-3 w-3" />
                        )}
                        Authorize Captions Permission
                      </button>
                    </div>
                  )}
                </div>
              )}

              {subtitleError && (
                <p className="text-[11px] text-rose-300 flex items-start gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{subtitleError}</span>
                </p>
              )}
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#080C17] border border-white/[0.08] text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedRights}
                onChange={(e) => setConfirmedRights(e.target.checked)}
                className="mt-0.5 accent-amber-400"
              />
              <span>
                I confirm I own or have distribution permission for this audio and video, and I explicitly authorize uploading it to my YouTube channel as <strong>{privacyStatus}</strong>.
              </span>
            </label>
          </div>

          <div className="space-y-3 pt-2">
            {(uploading || lifecycle === 'cancelled') && (
              <div className="space-y-1.5">
                <div className="flex justify-between gap-2 text-xs">
                  <span className="text-slate-300 truncate">{uploadStage}</span>
                  <span className="font-mono tabular-nums text-amber-400 shrink-0">
                    {uploadPct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    style={{ width: `${uploadPct}%` }}
                    className={`h-full transition-all duration-150 ${
                      lifecycle === 'cancelled' ? 'bg-rose-500' : 'bg-amber-400'
                    }`}
                  />
                </div>
                {uploadTelemetry && uploadTelemetry.totalBytes ? (
                  <div className="flex flex-wrap justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400">
                    <span>
                      {formatBytes(uploadTelemetry.bytesUploaded ?? 0)} /{' '}
                      {formatBytes(uploadTelemetry.totalBytes)}
                    </span>
                    <span>
                      {uploadTelemetry.speedBytesPerSec && uploadTelemetry.speedBytesPerSec > 0
                        ? `${formatBytes(uploadTelemetry.speedBytesPerSec)}/s`
                        : 'Connecting...'}
                      {uploadTelemetry.etaSeconds != null ? ` · ETA ~${uploadTelemetry.etaSeconds}s` : ''}
                    </span>
                  </div>
                ) : null}
              </div>
            )}

            {duplicateUpload && (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/35 text-[11px] text-amber-100 space-y-2">
                <p className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Possible Duplicate Video Detected
                </p>
                <p>
                  This exact MP4 (<code className="text-white">{duplicateUpload.fileName}</code>, {formatBytes(duplicateUpload.fileSize)}) was already uploaded as{' '}
                  <a
                    href={duplicateUpload.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline text-amber-200 hover:text-white"
                  >
                    {duplicateUpload.title}
                  </a>.
                </p>
                <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                  <input
                    type="checkbox"
                    checked={allowDuplicateUpload}
                    onChange={(e) => setAllowDuplicateUpload(e.target.checked)}
                    className="accent-amber-400"
                  />
                  Upload anyway (create a second copy on YouTube)
                </label>
              </div>
            )}

            <div className="flex items-center gap-2">
              {uploading ? (
                <button
                  type="button"
                  onClick={handleCancelUpload}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-semibold bg-rose-500/20 text-rose-200 border border-rose-500/40 hover:bg-rose-500/30"
                >
                  <XCircle className="h-4 w-4" />
                  Cancel Upload
                </button>
              ) : (
                <button
                  type="button"
                  disabled={
                    !isConnected ||
                    !activeVideoBlob ||
                    !confirmedRights ||
                    Boolean(subtitleError) ||
                    Boolean(duplicateUpload && !allowDuplicateUpload)
                  }
                  onClick={() => void handleUpload()}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {lifecycle === 'error' || lifecycle === 'cancelled'
                    ? 'Retry Upload'
                    : 'Upload Video'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Upload History */}
      <section className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-base font-semibold text-white">
              YouTube Upload History ({history.length})
            </h2>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearYouTubeHistory();
                setHistory([]);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-slate-400 hover:text-rose-300 border border-white/[0.08]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear History
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-slate-400">
            No completed YouTube uploads recorded in this browser yet.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {history.map((item) => (
              <div
                key={item.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-white truncate">{item.title}</p>
                  <p className="text-[11px] font-mono text-slate-400 mt-0.5 break-words">
                    {item.channelTitle ? `${item.channelTitle} · ` : ''}
                    {item.privacyStatus} · {new Date(item.uploadedAt).toLocaleString()} · {item.fileName} ({formatBytes(item.fileSize)})
                    {item.captionUploaded ? ' · Subtitles uploaded' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0 w-full xs:w-auto">
                  <a
                    href={item.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full xs:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300"
                  >
                    Open on YouTube
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
