import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Disc,
  Download,
  Film,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Loader2,
  Pause,
  Play,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  MAX_BUNDLE_SONGS,
  SONG_CATEGORIES,
  type BundleTrackItem,
  type MusicBundleConfig,
  type SongCategory,
} from '../types/studio';
import { processBundleFilesSequentially } from '../utils/audioAnalysis';
import {
  clearCategorizedMediaByKind,
  computeQuickFileFingerprint,
  saveCategorizedMedia,
} from '../utils/mediaStorage';
import { formatBytes, sanitizeText, validateAudioFile, validateImageFile } from '../utils/security';
import { formatTime } from '../utils/srt';

interface MusicBundlePageProps {
  onSendBundleToStudio: (params: {
    audioFile: File;
    title: string;
    description: string;
    coverImageUrl: string | null;
    coverImageFile: File | null;
    songBoundaries?: number[];
    songLabels?: string[];
  }) => Promise<void>;
}

async function readAudioDuration(file: File): Promise<number> {
  if (!file || file.size <= 0) {
    throw new Error('File is empty (0 bytes).');
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const arr = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr);
    if (!Number.isFinite(decoded.duration) || decoded.duration <= 0 || decoded.length <= 0) {
      throw new Error('Decoded audio has zero or invalid duration.');
    }
    return decoded.duration;
  } finally {
    void ctx.close();
  }
}

export function MusicBundlePage({ onSendBundleToStudio }: MusicBundlePageProps) {
  const songsInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [config, setConfig] = useState<MusicBundleConfig>({
    name: 'Devotional & Acoustic Jukebox Mix',
    category: 'Desh Bhakti',
    description: 'Continuous multi-song music bundle created with SAINIWALAA Studio.',
    coverImageUrl: null,
    coverFileName: null,
    crossfadeSeconds: 2.0,
    bgInstrumentalVolume: 0.25,
  });
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [tracks, setTracks] = useState<BundleTrackItem[]>([]);
  const [introFile, setIntroFile] = useState<File | null>(null);
  const [outroFile, setOutroFile] = useState<File | null>(null);
  const [bgInstrumentalFile, setBgInstrumentalFile] = useState<File | null>(null);

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [bundleOutput, setBundleOutput] = useState<{
    blob: Blob;
    url: string;
    fileName: string;
    duration: number;
    songBoundaries: number[];
    songLabels: string[];
  } | null>(null);

  const stopPreview = () => {
    if (audioPreviewRef.current) {
      audioPreviewRef.current.pause();
      audioPreviewRef.current.src = '';
      audioPreviewRef.current = null;
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewId(null);
  };

  useEffect(() => {
    return () => {
      stopPreview();
      if (config.coverImageUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(config.coverImageUrl);
      }
      if (bundleOutput?.url) {
        URL.revokeObjectURL(bundleOutput.url);
      }
    };
  }, [config.coverImageUrl, bundleOutput?.url]);

  const handleAddSongs = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    setStatusMsg(null);

    const remainingSlots = MAX_BUNDLE_SONGS - tracks.length;
    if (remainingSlots <= 0) {
      setErrorMsg(`Bundle can hold at most ${MAX_BUNDLE_SONGS} songs. Remove a track to add another.`);
      return;
    }

    const picked = Array.from(files).slice(0, remainingSlots);
    const rejectedLimitCount = files.length - picked.length;
    const added: BundleTrackItem[] = [];
    const skippedReasons: string[] = [];

    for (const file of picked) {
      if (!file || file.size <= 0) {
        skippedReasons.push(`${file?.name || 'unknown'} (empty file)`);
        continue;
      }
      const valid = validateAudioFile(file);
      if (!valid.valid) {
        skippedReasons.push(`${file.name} (${valid.error || 'invalid audio file'})`);
        continue;
      }
      const fp = computeQuickFileFingerprint(file);
      try {
        const duration = await readAudioDuration(file);
        added.push({
          id: `btrack_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type || 'audio/mpeg',
          duration,
          trimStart: 0,
          trimEnd: duration,
          volume: 1.0,
          fadeIn: 0,
          fadeOut: 0,
          fingerprint: fp,
          file,
        });
      } catch (decodeErr) {
        const reason = decodeErr instanceof Error ? decodeErr.message : 'corrupted or unsupported format';
        skippedReasons.push(`${file.name} (${reason})`);
      }
    }

    if (skippedReasons.length > 0) {
      setErrorMsg(
        `Skipped ${skippedReasons.length} invalid/corrupted file(s): ${skippedReasons.slice(0, 4).join('; ')}${
          skippedReasons.length > 4 ? ` (+${skippedReasons.length - 4} more)` : ''
        }`,
      );
    }

    if (added.length > 0) {
      setTracks((prev) => [...prev, ...added]);
      const notes: string[] = [`Added ${added.length} song(s) to bundle workspace.`];
      if (skippedReasons.length > 0) notes.push(`${skippedReasons.length} invalid file(s) skipped.`);
      if (rejectedLimitCount > 0) notes.push(`${rejectedLimitCount} over limit (${MAX_BUNDLE_SONGS} max).`);
      setStatusMsg(notes.join(' '));
    }
  };

  const moveTrack = (from: number, to: number) => {
    if (to < 0 || to >= tracks.length || from === to) return;
    setTracks((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy;
    });
  };

  const handlePreviewTrack = async (track: BundleTrackItem) => {
    if (previewId === track.id) {
      stopPreview();
      return;
    }
    stopPreview();
    const url = URL.createObjectURL(track.file);
    previewUrlRef.current = url;
    const audio = new Audio(url);
    audio.volume = Math.min(1, track.volume);
    audio.currentTime = track.trimStart;
    audioPreviewRef.current = audio;
    audio.ontimeupdate = () => {
      if (audio.currentTime >= track.trimEnd) stopPreview();
    };
    audio.onended = () => stopPreview();
    await audio.play();
    setPreviewId(track.id);
  };

  const handleBuildBundle = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (tracks.length === 0) {
      setErrorMsg('Select at least 1 valid audio song before creating a bundle.');
      return;
    }

    try {
      setProcessing(true);
      setProgressPct(5);
      setProgressLabel('Starting sequential bundle processing...');

      // Optionally register temp reference in IndexedDB, then purge immediately after processing completes
      await saveCategorizedMedia(
        'temp',
        `bundle_marker_${Date.now()}`,
        new Blob(['bundle-processing'], { type: 'text/plain' }),
        `${config.name}.tmp`,
      );

      const res = await processBundleFilesSequentially({
        tracks: tracks.map((t) => ({
          file: t.file,
          trimStart: t.trimStart,
          trimEnd: t.trimEnd,
          volume: t.volume,
          fadeIn: t.fadeIn,
          fadeOut: t.fadeOut,
        })),
        introFile,
        outroFile,
        bgInstrumentalFile,
        bgInstrumentalVolume: config.bgInstrumentalVolume,
        crossfadeSeconds: config.crossfadeSeconds,
        onProgress: (completed, total, label) => {
          setProgressPct(Math.min(96, Math.round((completed / Math.max(1, total)) * 90)));
          setProgressLabel(label);
        },
      });

      if (bundleOutput?.url) URL.revokeObjectURL(bundleOutput.url);
      const url = URL.createObjectURL(res.wavBlob);
      const safeName =
        sanitizeText(config.name, 60).replace(/[^a-zA-Z0-9_-]+/g, '_') || 'music_bundle';
      const songLabels = [
        ...(introFile ? [`Intro: ${introFile.name}`] : []),
        ...tracks.map((t) => t.fileName),
        ...(outroFile ? [`Outro: ${outroFile.name}`] : []),
      ];

      setBundleOutput({
        blob: res.wavBlob,
        url,
        fileName: `${safeName}_${res.fileNameSuffix}`,
        duration: res.duration,
        songBoundaries: res.songBoundaries,
        songLabels,
      });

      // Clean temporary processing records right after final output is produced
      await clearCategorizedMediaByKind('temp');
      setProgressPct(100);
      setProgressLabel('Combined bundle ready! Temporary processing files cleaned.');
      setStatusMsg(
        `Combined ${tracks.length}-song bundle (${formatTime(res.duration, true)}, ${formatBytes(res.wavBlob.size)}) is ready with ${res.songBoundaries.length} transition marker(s) for smart video chunking.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Bundle processing failed.');
    } finally {
      setProcessing(false);
    }
  };

  const totalEstimatedDuration = tracks.reduce(
    (sum, t) => sum + Math.max(0.5, t.trimEnd - t.trimStart),
    0,
  );
  const estimatedWavBytes = Math.round(totalEstimatedDuration * 44100 * 2 * 2);

  return (
    <div className="p-4 sm:p-8 max-w-[1320px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(1.25rem,2.6vw,1.5rem)] font-bold text-white flex items-center gap-2.5">
            <Layers className="h-6 w-6 text-amber-400 shrink-0" />
            <span>Multi-Song Music Bundle Maker</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Combine any number of songs (<strong>1, 10, 20, 50+</strong>, up to {MAX_BUNDLE_SONGS} max depending on device RAM) with dynamic duration detection, Drag & Drop ordering, trimming, Crossfade or Gapless playback, Intro/Outro, and Background Instrumental.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs font-mono tabular-nums w-full sm:w-auto">
          <span className="px-3.5 py-2 rounded-lg bg-[#0D1322] border border-white/[0.08]">
            Bundle Tracks: <strong className="text-amber-300">{tracks.length} / {MAX_BUNDLE_SONGS}</strong>
          </span>
          <span className="px-3.5 py-2 rounded-lg bg-[#0D1322] border border-white/[0.08]">
            Est. Length: <strong className="text-white">{formatTime(totalEstimatedDuration, true)}</strong>
          </span>
          {totalEstimatedDuration > 0 && (
            <span className="px-3.5 py-2 rounded-lg bg-[#0D1322] border border-white/[0.08]">
              Est. WAV: <strong className="text-slate-200">~{formatBytes(estimatedWavBytes)}</strong>
            </span>
          )}
        </div>
      </div>

      {totalEstimatedDuration > 3600 && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            Long bundle over 60 minutes ({formatTime(totalEstimatedDuration, true)}). Uncompressed stereo WAV output is approximately <strong>{formatBytes(estimatedWavBytes)}</strong> (~10.6 MB/min). Ensure sufficient browser RAM/disk space, or close unused tabs before generating the bundle. Video Studio will automatically export in memory-safe 5–8 minute segments.
          </span>
        </div>
      )}

      {/* Bundle Metadata & Cover */}
      <section className="p-4 sm:p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-400 block">Bundle Name</span>
              <input
                type="text"
                value={config.name}
                onChange={(e) => setConfig((c) => ({ ...c, name: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400 block">Category</span>
              <select
                value={config.category}
                onChange={(e) => setConfig((c) => ({ ...c, category: e.target.value as SongCategory }))}
                className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
              >
                {SONG_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="text-slate-400">Description</span>
            <textarea
              rows={2}
              value={config.description}
              onChange={(e) => setConfig((c) => ({ ...c, description: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
            />
          </label>

          {/* Transition & Optional Intro / Outro / BG Instrumental */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1 text-xs">
            <label className="space-y-1 min-w-0 block">
              <span className="text-slate-400 block">
                Transition ({config.crossfadeSeconds === 0 ? 'Gapless 0s' : `Crossfade ${config.crossfadeSeconds}s`})
              </span>
              <input
                type="range"
                min={0}
                max={8}
                step={0.5}
                value={config.crossfadeSeconds}
                onChange={(e) => setConfig((c) => ({ ...c, crossfadeSeconds: Number(e.target.value) }))}
                className="studio-range w-full"
              />
            </label>

            <div className="space-y-1 min-w-0">
              <span className="text-slate-400 block">Intro Track (Optional)</span>
              <div className="flex items-center gap-1.5 min-w-0">
                <label className="flex-1 min-w-0 px-2.5 py-2 rounded bg-[#080C17] border border-white/[0.1] text-slate-200 cursor-pointer truncate block">
                  {introFile ? introFile.name : 'Choose Intro'}
                  <input
                    type="file"
                    accept=".mp3,.wav,audio/mpeg,audio/wav"
                    className="hidden"
                    onChange={(e) => setIntroFile(e.target.files?.[0] ?? null)}
                  />
                </label>
                {introFile && (
                  <button
                    type="button"
                    aria-label="Clear intro track"
                    onClick={() => setIntroFile(null)}
                    className="min-h-[34px] min-w-[28px] flex items-center justify-center text-rose-300 text-xs shrink-0"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1 min-w-0">
              <span className="text-slate-400 block">Outro Track (Optional)</span>
              <div className="flex items-center gap-1.5 min-w-0">
                <label className="flex-1 min-w-0 px-2.5 py-2 rounded bg-[#080C17] border border-white/[0.1] text-slate-200 cursor-pointer truncate block">
                  {outroFile ? outroFile.name : 'Choose Outro'}
                  <input
                    type="file"
                    accept=".mp3,.wav,audio/mpeg,audio/wav"
                    className="hidden"
                    onChange={(e) => setOutroFile(e.target.files?.[0] ?? null)}
                  />
                </label>
                {outroFile && (
                  <button
                    type="button"
                    aria-label="Clear outro track"
                    onClick={() => setOutroFile(null)}
                    className="min-h-[34px] min-w-[28px] flex items-center justify-center text-rose-300 text-xs shrink-0"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1 min-w-0">
              <span className="text-slate-400 block">BG Instrumental ({Math.round(config.bgInstrumentalVolume * 100)}%)</span>
              <div className="flex items-center gap-1.5 min-w-0">
                <label className="flex-1 min-w-0 px-2.5 py-2 rounded bg-[#080C17] border border-white/[0.1] text-slate-200 cursor-pointer truncate block">
                  {bgInstrumentalFile ? bgInstrumentalFile.name : 'Choose BG Audio'}
                  <input
                    type="file"
                    accept=".mp3,.wav,audio/mpeg,audio/wav"
                    className="hidden"
                    onChange={(e) => setBgInstrumentalFile(e.target.files?.[0] ?? null)}
                  />
                </label>
                {bgInstrumentalFile && (
                  <button
                    type="button"
                    aria-label="Clear background instrumental"
                    onClick={() => setBgInstrumentalFile(null)}
                    className="min-h-[34px] min-w-[28px] flex items-center justify-center text-rose-300 text-xs shrink-0"
                  >
                    ×
                  </button>
                )}
              </div>
              {bgInstrumentalFile && (
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={config.bgInstrumentalVolume}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, bgInstrumentalVolume: Number(e.target.value) }))
                  }
                  className="studio-range w-full"
                />
              )}
            </div>
          </div>
        </div>

        {/* Cover Image */}
        <div className="lg:col-span-4 flex flex-col justify-between p-3.5 rounded-xl bg-[#080C17] border border-white/[0.08] space-y-3">
          <div className="aspect-video rounded-lg bg-[#0D1322] border border-white/[0.06] overflow-hidden flex items-center justify-center">
            {config.coverImageUrl ? (
              <img src={config.coverImageUrl} alt="Bundle cover" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center text-xs text-slate-500 p-4">
                <ImageIcon className="h-6 w-6 mx-auto mb-1 text-slate-600" />
                Bundle Cover Image (Optional)
              </div>
            )}
          </div>
          <input
            ref={coverInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              const check = validateImageFile(f);
              if (!check.valid) {
                setErrorMsg(check.error || 'Invalid cover image.');
                return;
              }
              if (config.coverImageUrl?.startsWith('blob:')) {
                URL.revokeObjectURL(config.coverImageUrl);
              }
              setCoverFile(f);
              setConfig((c) => ({
                ...c,
                coverImageUrl: URL.createObjectURL(f),
                coverFileName: f.name,
              }));
            }}
          />
          <button
            type="button"
            onClick={() => coverInputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 border border-white/[0.08]"
          >
            <ImageIcon className="h-3.5 w-3.5 text-amber-400" />
            {config.coverFileName ? `Cover: ${config.coverFileName}` : 'Upload Bundle Cover'}
          </button>
        </div>
      </section>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}

      {/* Multi-Song Upload & Drag-and-Drop Queue */}
      <section className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Bundle Song Sequence (Drag & Drop to Reorder)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Tracks are decoded sequentially one-by-one to prevent browser RAM overload.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={songsInputRef}
              type="file"
              multiple
              accept=".mp3,.wav,audio/mpeg,audio/wav"
              className="hidden"
              onChange={(e) => {
                void handleAddSongs(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={tracks.length >= MAX_BUNDLE_SONGS || processing}
              onClick={() => songsInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-40"
            >
              <Upload className="h-3.5 w-3.5" />
              Add Songs ({tracks.length}/{MAX_BUNDLE_SONGS})
            </button>
            {tracks.length > 0 && (
              <button
                type="button"
                disabled={processing}
                onClick={() => {
                  stopPreview();
                  setTracks([]);
                }}
                className="px-3 py-2 rounded-lg text-xs text-rose-300 hover:bg-rose-500/10 border border-white/[0.08]"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {tracks.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-white/15 bg-[#080C17] text-center text-xs text-slate-400 space-y-1">
            <p className="text-sm font-medium text-slate-200">No bundle songs selected</p>
            <p>Select up to {MAX_BUNDLE_SONGS} MP3/WAV files at once or one-by-one.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {tracks.map((tr, idx) => {
              const isPlaying = previewId === tr.id;
              return (
                <div
                  key={tr.id}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIdx !== null) moveTrack(dragIdx, idx);
                    setDragIdx(null);
                  }}
                  className="p-3.5 rounded-xl bg-[#080C17] border border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <GripVertical className="h-4 w-4 text-slate-500 cursor-grab shrink-0" />
                    <span className="h-6 w-6 rounded bg-amber-400/15 text-amber-300 text-xs font-mono font-semibold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{tr.fileName}</p>
                      <p className="text-[11px] font-mono text-slate-400">
                        {formatBytes(tr.fileSize)} · Full {formatTime(tr.duration, true)} · Trimmed {formatTime(tr.trimEnd - tr.trimStart, true)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <label className="flex items-center gap-1">
                      <span className="text-slate-400">Start</span>
                      <input
                        type="number"
                        min={0}
                        max={Math.max(0, tr.trimEnd - 0.5)}
                        step={0.5}
                        value={Number(tr.trimStart.toFixed(1))}
                        onChange={(e) =>
                          setTracks((prev) =>
                            prev.map((item) =>
                              item.id === tr.id
                                ? { ...item, trimStart: Math.max(0, Math.min(item.trimEnd - 0.5, Number(e.target.value))) }
                                : item,
                            ),
                          )
                        }
                        className="w-16 px-2 py-1 rounded bg-[#0D1322] border border-white/[0.1] font-mono text-white"
                      />
                    </label>
                    <label className="flex items-center gap-1">
                      <span className="text-slate-400">End</span>
                      <input
                        type="number"
                        min={Math.min(tr.duration, tr.trimStart + 0.5)}
                        max={tr.duration}
                        step={0.5}
                        value={Number(tr.trimEnd.toFixed(1))}
                        onChange={(e) =>
                          setTracks((prev) =>
                            prev.map((item) =>
                              item.id === tr.id
                                ? { ...item, trimEnd: Math.min(item.duration, Math.max(item.trimStart + 0.5, Number(e.target.value))) }
                                : item,
                            ),
                          )
                        }
                        className="w-16 px-2 py-1 rounded bg-[#0D1322] border border-white/[0.1] font-mono text-white"
                      />
                    </label>
                    <label className="flex items-center gap-1">
                      <span className="text-slate-400">Vol</span>
                      <input
                        type="range"
                        min={0.1}
                        max={1.4}
                        step={0.05}
                        value={tr.volume}
                        onChange={(e) =>
                          setTracks((prev) =>
                            prev.map((item) =>
                              item.id === tr.id ? { ...item, volume: Number(e.target.value) } : item,
                            ),
                          )
                        }
                        className="studio-range w-16"
                      />
                      <span className="font-mono text-[11px] text-amber-300 w-9">
                        {Math.round(tr.volume * 100)}%
                      </span>
                    </label>

                    <button
                      type="button"
                      onClick={() => void handlePreviewTrack(tr)}
                      className={`min-h-[36px] min-w-[36px] flex items-center justify-center p-1.5 rounded border ${
                        isPlaying
                          ? 'bg-amber-400 text-slate-950 border-amber-400'
                          : 'bg-[#0D1322] text-slate-200 border-white/[0.08]'
                      }`}
                      title="Preview song"
                    >
                      {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveTrack(idx, idx - 1)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center p-1.5 rounded bg-[#0D1322] border border-white/[0.08] text-slate-300 disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === tracks.length - 1}
                      onClick={() => moveTrack(idx, idx + 1)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center p-1.5 rounded bg-[#0D1322] border border-white/[0.08] text-slate-300 disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (previewId === tr.id) stopPreview();
                        setTracks((prev) => prev.filter((item) => item.id !== tr.id));
                      }}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center p-1.5 rounded text-rose-300 hover:bg-rose-500/10 border border-white/[0.08]"
                      title="Remove from bundle"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={tracks.length === 0 || processing}
            onClick={() => void handleBuildBundle()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-40"
          >
            {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Disc className="h-4 w-4" />}
            {processing ? 'Building Combined Bundle...' : `Generate Combined Bundle Audio (${tracks.length} Songs)`}
          </button>

          {processing && (
            <div className="w-full sm:w-auto sm:flex-1 sm:min-w-[240px] min-w-0 space-y-1 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-300 truncate">{progressLabel}</span>
                <span className="font-mono text-amber-300 shrink-0">{progressPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                <div style={{ width: `${progressPct}%` }} className="h-full bg-amber-400" />
              </div>
            </div>
          )}
        </div>

        {bundleOutput && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
            <p className="text-xs font-semibold text-emerald-300 break-words">
              Bundle Combined Audio Ready: {bundleOutput.fileName} ({formatBytes(bundleOutput.blob.size)} · {formatTime(bundleOutput.duration, true)})
            </p>
            <audio src={bundleOutput.url} controls className="w-full" />
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5">
              <a
                href={bundleOutput.url}
                download={bundleOutput.fileName}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300"
              >
                <Download className="h-4 w-4 shrink-0" />
                Download Combined Audio (WAV)
              </a>
              <button
                type="button"
                onClick={() => {
                  const audioFile = new File([bundleOutput.blob], bundleOutput.fileName, {
                    type: 'audio/wav',
                  });
                  void onSendBundleToStudio({
                    audioFile,
                    title: config.name,
                    description: config.description,
                    coverImageUrl: config.coverImageUrl,
                    coverImageFile: coverFile,
                    songBoundaries: bundleOutput.songBoundaries,
                    songLabels: bundleOutput.songLabels,
                  });
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs font-medium bg-white/[0.08] hover:bg-white/[0.15] text-white border border-white/[0.1]"
              >
                <Film className="h-4 w-4 text-amber-400 shrink-0" />
                Create MP4 Video from Bundle
              </button>
            </div>
            {bundleOutput.duration > 600 && (
              <p className="text-[11px] text-emerald-200/80">
                Long bundle ({formatTime(bundleOutput.duration, true)}): Video Studio exports this automatically using smart memory-safe 5–8 minute segments (aligned to your song transitions) with no 10-minute limit. Your selected resolution is always preserved.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
