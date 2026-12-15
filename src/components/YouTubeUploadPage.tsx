import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  History,
  Image as ImageIcon,
  Loader2,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  UploadCloud,
} from 'lucide-react';
import type {
  ExportedVideoResult,
  PageId,
  StudioProject,
  YouTubeAuthState,
  YouTubeUploadHistoryItem,
} from '../types/studio';
import {
  appendYouTubeHistoryItem,
  clearYouTubeHistory,
  loadYouTubeHistory,
} from '../utils/libraryStorage';
import { formatBytes, validateExportMp4File, validateImageFile } from '../utils/security';
import {
  connectYouTubeChannel,
  disconnectYouTubeChannel,
  sanitizeYouTubeMetadata,
  uploadVideoResumableToYouTube,
  type YouTubeUploadResult,
} from '../utils/youtubeUploader';

interface YouTubeUploadPageProps {
  project: StudioProject;
  googleClientId: string;
  lastExportedVideo: ExportedVideoResult | null;
  authState: YouTubeAuthState;
  onChangeAuth: (next: YouTubeAuthState) => void;
  onNavigate: (page: PageId) => void;
}

const YOUTUBE_CATEGORIES = [
  { id: '10', label: 'Music' },
  { id: '24', label: 'Entertainment' },
  { id: '22', label: 'People & Blogs' },
  { id: '1', label: 'Film & Animation' },
  { id: '27', label: 'Education' },
];

export function YouTubeUploadPage({
  project,
  googleClientId,
  lastExportedVideo,
  authState,
  onChangeAuth,
  onNavigate,
}: YouTubeUploadPageProps) {
  const [title, setTitle] = useState(
    project.textOverlay.title
      ? `${project.textOverlay.title}${project.textOverlay.artist ? ` - ${project.textOverlay.artist}` : ''}`
      : project.name,
  );
  const [description, setDescription] = useState(
    `${project.textOverlay.title || project.name}\nArtist: ${project.textOverlay.artist || 'Independent'}\nCreated with SAINIWALAA Music Video Studio.`,
  );
  const [tagsInput, setTagsInput] = useState('music video, visualizer, sainiwalaa studio');
  const [categoryId, setCategoryId] = useState('10');
  const [privacyStatus, setPrivacyStatus] = useState<'private' | 'unlisted' | 'public'>('private');
  const [madeForKids, setMadeForKids] = useState(false);
  const [useExportedVideo, setUseExportedVideo] = useState(Boolean(lastExportedVideo));
  const [localMp4File, setLocalMp4File] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [confirmedRights, setConfirmedRights] = useState(false);

  const [connecting, setConnecting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadStage, setUploadStage] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<YouTubeUploadResult | null>(null);
  const [history, setHistory] = useState<YouTubeUploadHistoryItem[]>(() => loadYouTubeHistory());

  useEffect(() => {
    setTitle(
      project.textOverlay.title
        ? `${project.textOverlay.title}${project.textOverlay.artist ? ` - ${project.textOverlay.artist}` : ''}`
        : project.name,
    );
    setDescription(
      `${project.textOverlay.title || project.name}\nArtist: ${project.textOverlay.artist || 'Independent'}\nCreated with SAINIWALAA Music Video Studio.`,
    );
  }, [project.id, project.name, project.textOverlay.title, project.textOverlay.artist]);

  useEffect(() => {
    if (lastExportedVideo) {
      setUseExportedVideo(true);
    }
  }, [lastExportedVideo]);

  const mp4InputRef = useRef<HTMLInputElement>(null);
  const thumbInputRef = useRef<HTMLInputElement>(null);

  const isConnected = Boolean(
    authState.accessToken && authState.expiresAt && authState.expiresAt > Date.now(),
  );

  const activeVideoBlob: Blob | null =
    useExportedVideo && lastExportedVideo ? lastExportedVideo.blob : localMp4File;
  const activeVideoName =
    useExportedVideo && lastExportedVideo
      ? lastExportedVideo.fileName
      : localMp4File?.name ?? 'video.mp4';
  const activeVideoLabel =
    useExportedVideo && lastExportedVideo
      ? `${lastExportedVideo.fileName} (${formatBytes(lastExportedVideo.sizeBytes)})`
      : localMp4File
        ? `${localMp4File.name} (${formatBytes(localMp4File.size)})`
        : null;

  const handleConnect = async () => {
    setErrorMsg(null);
    try {
      setConnecting(true);
      const next = await connectYouTubeChannel(googleClientId);
      onChangeAuth(next);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to connect YouTube account.');
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = () => {
    disconnectYouTubeChannel(authState.accessToken);
    onChangeAuth({
      accessToken: null,
      expiresAt: null,
      channelTitle: null,
      channelId: null,
    });
  };

  const handleUpload = async () => {
    setErrorMsg(null);
    setUploadResult(null);

    if (!isConnected || !authState.accessToken) {
      setErrorMsg('Connect your YouTube channel first.');
      return;
    }
    if (!activeVideoBlob) {
      setErrorMsg('Select an exported MP4 or upload a local MP4 file first.');
      return;
    }
    if (!confirmedRights) {
      setErrorMsg('Please confirm ownership/distribution rights and explicit upload permission.');
      return;
    }

    try {
      const metadata = sanitizeYouTubeMetadata({
        title,
        description,
        tagsInput,
        categoryId,
        privacyStatus,
        madeForKids,
      });

      setUploading(true);
      setUploadPct(1);
      setUploadStage('Starting resumable YouTube upload...');

      const res = await uploadVideoResumableToYouTube({
        accessToken: authState.accessToken,
        videoFile: activeVideoBlob,
        metadata,
        thumbnailFile,
        onProgress: (pct, stage) => {
          setUploadPct(pct);
          setUploadStage(stage);
        },
      });
      setUploadResult(res);
      const updatedHistory = appendYouTubeHistoryItem({
        id: `yt_${Date.now()}`,
        title: metadata.title,
        videoId: res.videoId,
        videoUrl: res.videoUrl,
        privacyStatus: metadata.privacyStatus,
        categoryId: metadata.categoryId,
        madeForKids: metadata.madeForKids,
        fileName: activeVideoName,
        fileSize: activeVideoBlob.size,
        uploadedAt: new Date().toISOString(),
      });
      setHistory(updatedHistory);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'YouTube upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-5 sm:p-8 max-w-[1160px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">YouTube Direct Upload</h1>
          <p className="text-sm text-slate-400 mt-1">
            Google Identity Services + YouTube Data API v3 resumable uploader (Default: Private).
          </p>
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
                All audio editing, mixing, bundle creation, visualizer, timeline, and MP4 export features work offline without YouTube OAuth. To enable direct YouTube uploads, configure your public <code className="font-mono text-amber-300">VITE_GOOGLE_CLIENT_ID</code> in <code className="font-mono text-amber-300">.env</code> or enter it in Studio Settings (OAuth Client Secrets are never used or stored in frontend code).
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

      {/* Channel Connection Card */}
      <section className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-400">YouTube OAuth 2.0 Session (In-Memory Only)</p>
          <p className="font-display text-base font-semibold text-white">
            {isConnected ? authState.channelTitle || 'Connected Channel' : 'Not Connected'}
          </p>
          <p className="text-xs text-slate-400">
            Access tokens stay in React memory only and are cleared automatically when you disconnect or close this tab.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {isConnected ? (
            <button
              type="button"
              onClick={handleDisconnect}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-rose-500/15 text-slate-200 hover:text-rose-200 border border-white/[0.08]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Disconnect Account
            </button>
          ) : (
            <button
              type="button"
              disabled={!googleClientId.trim() || connecting}
              onClick={() => void handleConnect()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {connecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5" />}
              Connect YouTube Channel
            </button>
          )}
        </div>
      </section>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-200">
          <span>{errorMsg}</span>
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
        <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
          <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
            <CheckCircle2 className="h-4 w-4" />
            Video Uploaded to YouTube ({privacyStatus})
          </div>
          <a
            href={uploadResult.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-mono text-amber-300 hover:underline"
          >
            {uploadResult.videoUrl}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          {uploadResult.thumbnailWarning && (
            <p className="text-xs text-amber-200">{uploadResult.thumbnailWarning}</p>
          )}
        </div>
      )}

      {/* Upload Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-4">
          <h2 className="font-display text-base font-semibold text-white">Video Metadata</h2>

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
            <span className="text-slate-400">Description</span>
            <textarea
              rows={4}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="text-slate-400">Tags (comma-separated)</span>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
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
              <span className="text-slate-400 block">Audience (Made for Kids)</span>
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
            <h2 className="font-display text-base font-semibold text-white">MP4 & Thumbnail Source</h2>

            {lastExportedVideo && (
              <button
                type="button"
                onClick={() => setUseExportedVideo(true)}
                className={`w-full p-3 rounded-lg border text-left text-xs ${
                  useExportedVideo
                    ? 'bg-amber-400/15 border-amber-400 text-amber-100'
                    : 'bg-[#080C17] border-white/[0.08] text-slate-300'
                }`}
              >
                <p className="font-semibold">Use Studio Exported MP4</p>
                <p className="font-mono text-[11px] text-slate-400 mt-0.5 truncate">
                  {lastExportedVideo.fileName} · {formatBytes(lastExportedVideo.sizeBytes)}
                </p>
              </button>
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
                  setErrorMsg(null);
                  setLocalMp4File(file);
                  setUseExportedVideo(false);
                }}
              />
              <button
                type="button"
                onClick={() => mp4InputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] text-slate-100 border border-white/[0.08]"
              >
                <Upload className="h-3.5 w-3.5 text-amber-400" />
                Select Local MP4 File
              </button>
              {activeVideoLabel && (
                <p className="text-[11px] font-mono text-amber-300 mt-1.5 truncate">
                  Ready: {activeVideoLabel}
                </p>
              )}
            </div>

            <div className="pt-2 border-t border-white/[0.08]">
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
              <button
                type="button"
                onClick={() => thumbInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium bg-[#080C17] hover:bg-white/[0.06] text-slate-200 border border-white/[0.08]"
              >
                <ImageIcon className="h-3.5 w-3.5 text-amber-400" />
                {thumbnailFile ? `Thumbnail: ${thumbnailFile.name}` : 'Optional Custom Thumbnail (PNG/JPG)'}
              </button>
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
            {uploading && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">{uploadStage}</span>
                  <span className="font-mono tabular-nums text-amber-400">{uploadPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    style={{ width: `${uploadPct}%` }}
                    className="h-full bg-amber-400 transition-all duration-150"
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={!isConnected || !activeVideoBlob || !confirmedRights || uploading}
              onClick={() => void handleUpload()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              {uploading ? 'Uploading to YouTube...' : 'Upload Video'}
            </button>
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
                <div className="min-w-0">
                  <p className="font-medium text-white truncate">{item.title}</p>
                  <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                    {item.fileName} · {formatBytes(item.fileSize)} · {item.privacyStatus} · {item.madeForKids ? 'Made for Kids' : 'General Audience'} · {new Date(item.uploadedAt).toLocaleString()}
                  </p>
                </div>
                <a
                  href={item.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-amber-300 hover:underline shrink-0"
                >
                  {item.videoUrl}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
