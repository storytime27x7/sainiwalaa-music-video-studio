import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  Film,
  Library,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  encodeBuiltInMusicUrl,
  filterBuiltInTracks,
  getCachedBuiltInTrackBlob,
  getCachedBuiltInTrackIds,
  sortBuiltInTracks,
  type BuiltInAddProgressState,
  type BuiltInMusicTrack,
  type BuiltInSortMode,
  type MissingBuiltInMusicTrack,
} from '../utils/builtInMusicLibrary';
import { formatTime } from '../utils/srt';

interface BuiltInMusicLibraryPanelProps {
  tracks: BuiltInMusicTrack[];
  missingTracks: MissingBuiltInMusicTrack[];
  loading: boolean;
  error: string | null;
  addedTrackId?: string | null;
  /** True ONLY when the active BGM AudioBuffer is decoded and attached to CompanionAudioPlayer. */
  activeBgConnected?: boolean;
  /** Optional live phase message (e.g., Loading first time 3.2/5.7 MB, Decoding, Connecting). */
  statusMessage?: string | null;
  /** Track-scoped add progress state so one track's download never mislabels another track. */
  addProgressState?: BuiltInAddProgressState | null;
  onRefresh: () => void;
  onAddToVideo?: (track: BuiltInMusicTrack) => Promise<void> | void;
  onUseAsMainSong?: (track: BuiltInMusicTrack) => Promise<void> | void;
  onError?: (message: string) => void;
  /** Signal counter incremented by parent when another audio source starts playing. */
  stopPreviewSignal?: number;
  compact?: boolean;
  title?: string;
  /** Optional custom button text when switching/replacing an active BGM track. */
  addButtonLabel?: string;
}

type TrackAddState = {
  status: 'idle' | 'loading' | 'failed';
  error?: string;
};

export function BuiltInMusicLibraryPanel({
  tracks,
  missingTracks,
  loading,
  error,
  addedTrackId = null,
  activeBgConnected = true,
  statusMessage = null,
  addProgressState = null,
  onRefresh,
  onAddToVideo,
  onUseAsMainSong,
  onError,
  stopPreviewSignal = 0,
  compact = false,
  title = 'Built-in Music Library',
  addButtonLabel = 'Add to Video',
}: BuiltInMusicLibraryPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<BuiltInSortMode>('title-asc');
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [busyMainSongId, setBusyMainSongId] = useState<string | null>(null);
  const [trackAddStates, setTrackAddStates] = useState<Record<string, TrackAddState>>({});
  const [cachedTrackIds, setCachedTrackIds] = useState<Set<string>>(() => new Set());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewBlobUrlRef = useRef<string | null>(null);
  const previewReqIdRef = useRef(0);
  const addAttemptRef = useRef<Record<string, number>>({});
  const latestAddTrackRef = useRef<string | null>(null);
  const inFlightClickRef = useRef<string | null>(null);

  const stopPreview = () => {
    previewReqIdRef.current += 1;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      audioRef.current = null;
    }
    if (previewBlobUrlRef.current) {
      try {
        URL.revokeObjectURL(previewBlobUrlRef.current);
      } catch {
        // ignore
      }
      previewBlobUrlRef.current = null;
    }
    setActiveTrackId(null);
    setIsPreviewPlaying(false);
  };

  useEffect(() => {
    return () => {
      stopPreview();
    };
  }, []);

  useEffect(() => {
    if (stopPreviewSignal > 0) {
      stopPreview();
    }
  }, [stopPreviewSignal]);

  // Inspect local memory/Cache Storage status without any network calls
  useEffect(() => {
    let cancelled = false;
    if (tracks.length === 0) return;
    void getCachedBuiltInTrackIds(tracks).then((ids) => {
      if (!cancelled) setCachedTrackIds(ids);
    });
    return () => {
      cancelled = true;
    };
  }, [tracks, addedTrackId, activeBgConnected]);

  // Clear any stale failed/loading state once a track genuinely connects to the Audio Engine
  useEffect(() => {
    if (addedTrackId && activeBgConnected) {
      setTrackAddStates((prev) => {
        if (!prev[addedTrackId]) return prev;
        const next = { ...prev };
        delete next[addedTrackId];
        return next;
      });
    }
  }, [addedTrackId, activeBgConnected]);

  const handlePlayTrack = async (track: BuiltInMusicTrack) => {
    if (activeTrackId === track.id && audioRef.current) {
      void audioRef.current.play().then(() => {
        setIsPreviewPlaying(true);
      }).catch(() => {
        stopPreview();
        onError?.(`Preview could not start for "${track.title}".`);
      });
      return;
    }

    stopPreview();
    const reqId = previewReqIdRef.current;
    try {
      // Check in-memory File cache & Cache Storage first so previewing cached tracks makes 0 network GETs
      const cachedBlob = await getCachedBuiltInTrackBlob(track);
      if (reqId !== previewReqIdRef.current) return;
      let srcUrl = encodeBuiltInMusicUrl(track.filePath);
      if (cachedBlob) {
        const blobUrl = URL.createObjectURL(cachedBlob);
        previewBlobUrlRef.current = blobUrl;
        srcUrl = blobUrl;
      }
      const audio = new Audio(srcUrl);
      audio.onended = () => {
        if (audioRef.current === audio) {
          stopPreview();
        }
      };
      audio.onerror = () => {
        if (audioRef.current === audio) {
          stopPreview();
        }
        onError?.(`Preview failed: "${track.filePath}" could not be played.`);
      };
      audioRef.current = audio;
      setActiveTrackId(track.id);
      setIsPreviewPlaying(true);
      void audio.play().catch(() => {
        if (audioRef.current === audio) {
          stopPreview();
        }
        onError?.(`Preview could not start for "${track.title}".`);
      });
    } catch {
      if (reqId === previewReqIdRef.current) {
        stopPreview();
        onError?.(`Preview could not start for "${track.title}".`);
      }
    }
  };

  const handlePauseTrack = (track: BuiltInMusicTrack) => {
    if (activeTrackId !== track.id || !audioRef.current) return;
    audioRef.current.pause();
    setIsPreviewPlaying(false);
  };

  const handleAddClick = async (track: BuiltInMusicTrack) => {
    if (!onAddToVideo) return;
    // Already connected to Audio Engine — prevent duplicate fetch/decode/source
    if (addedTrackId === track.id && activeBgConnected) return;
    // Synchronous guard blocks rapid double-clicks on the same track within the same render tick
    if (inFlightClickRef.current === track.id) return;

    stopPreview();

    // If user switches to another track while one was loading, clear the old spinner immediately
    const prevLoadingId = latestAddTrackRef.current;
    latestAddTrackRef.current = track.id;
    inFlightClickRef.current = track.id;
    const seq = (addAttemptRef.current[track.id] ?? 0) + 1;
    addAttemptRef.current[track.id] = seq;

    setTrackAddStates((prev) => {
      const next: Record<string, TrackAddState> = { ...prev };
      if (prevLoadingId && prevLoadingId !== track.id && next[prevLoadingId]?.status === 'loading') {
        delete next[prevLoadingId];
      }
      next[track.id] = { status: 'loading' };
      return next;
    });

    try {
      await onAddToVideo(track);
      if (addAttemptRef.current[track.id] === seq) {
        setCachedTrackIds((prev) => {
          if (prev.has(track.id)) return prev;
          const next = new Set(prev);
          next.add(track.id);
          return next;
        });
        setTrackAddStates((prev) => {
          const next = { ...prev };
          delete next[track.id];
          return next;
        });
      }
    } catch (err) {
      // Ignore silent cancellation when user switched to a different track
      const isAbort =
        (err instanceof DOMException && err.name === 'AbortError') ||
        (err instanceof Error && err.name === 'AbortError');
      if (isAbort || addAttemptRef.current[track.id] !== seq) {
        if (addAttemptRef.current[track.id] === seq) {
          setTrackAddStates((prev) => {
            const next = { ...prev };
            delete next[track.id];
            return next;
          });
        }
        return;
      }
      const message =
        err instanceof Error && err.message
          ? err.message
          : `Could not add "${track.title}" to video.`;
      setTrackAddStates((prev) => ({
        ...prev,
        [track.id]: { status: 'failed', error: message },
      }));
      onError?.(message);
    } finally {
      if (inFlightClickRef.current === track.id) {
        inFlightClickRef.current = null;
      }
      if (latestAddTrackRef.current === track.id) {
        latestAddTrackRef.current = null;
      }
    }
  };

  const handleMainSongClick = async (track: BuiltInMusicTrack) => {
    if (!onUseAsMainSong) return;
    stopPreview();
    setBusyMainSongId(track.id);
    try {
      await onUseAsMainSong(track);
      setCachedTrackIds((prev) => {
        if (prev.has(track.id)) return prev;
        const next = new Set(prev);
        next.add(track.id);
        return next;
      });
    } finally {
      setBusyMainSongId(null);
    }
  };

  const visibleTracks = sortBuiltInTracks(
    filterBuiltInTracks(tracks, searchQuery),
    sortMode,
  );

  const activeAddedTrack = tracks.find((t) => t.id === addedTrackId) ?? null;
  const anyLoading = Object.values(trackAddStates).some((s) => s.status === 'loading');

  return (
    <div
      className={
        compact
          ? 'rounded-lg bg-[#080C17] border border-white/[0.08] p-2.5 sm:p-3 space-y-2.5'
          : 'rounded-xl bg-[#0D1322] border border-white/[0.08] p-4 sm:p-5 space-y-4'
      }
    >
      {/* Header */}
      <div className="flex flex-wrap items-start sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Library className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} text-amber-400 shrink-0`} />
            <span className={`${compact ? 'text-[11px]' : 'font-display text-base'} font-semibold text-white`}>
              {title}
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-200 border border-emerald-500/30 tabular-nums">
              {visibleTracks.length === tracks.length
                ? `${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}`
                : `${visibleTracks.length} / ${tracks.length}`}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Bundled studio MP3 library · Not counted in the 5-song Local Uploads limit.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[10px] sm:text-[11px] bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-40 text-slate-200 border border-white/[0.08] cursor-pointer shrink-0"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Search + Alphabetical Sort */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by track title or artist..."
            aria-label="Search built-in music library"
            className="w-full rounded-lg bg-[#0D1322] border border-white/[0.1] pl-8 pr-3 py-2 text-[11px] sm:text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
          />
        </div>
        <label className="relative flex items-center gap-1.5 rounded-lg bg-[#0D1322] border border-white/[0.1] px-2.5 py-1.5 text-[11px] text-slate-300 shrink-0">
          <ArrowUpDown className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          <span className="sr-only">Sort tracks</span>
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as BuiltInSortMode)}
            aria-label="Sort built-in music tracks"
            className="bg-transparent text-[11px] sm:text-xs text-slate-100 focus:outline-none cursor-pointer pr-1"
          >
            <option value="title-asc" className="bg-[#0D1322] text-slate-100">A–Z (Title)</option>
            <option value="title-desc" className="bg-[#0D1322] text-slate-100">Z–A (Title)</option>
            <option value="artist-asc" className="bg-[#0D1322] text-slate-100">Artist (A–Z)</option>
            <option value="duration-asc" className="bg-[#0D1322] text-slate-100">Shortest First</option>
            <option value="duration-desc" className="bg-[#0D1322] text-slate-100">Longest First</option>
          </select>
        </label>
      </div>

      {/* Live Loading Phase */}
      {anyLoading && statusMessage && (
        <div className="flex items-center gap-2 rounded-md bg-amber-500/10 border border-amber-500/30 px-2.5 py-1.5 text-[11px] text-amber-200">
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
          <span className="truncate">{statusMessage}</span>
        </div>
      )}

      {/* Currently Connected Notice */}
      {activeAddedTrack && activeBgConnected && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-1.5 text-[11px]">
          <span className="text-emerald-100 truncate inline-flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
            <span>
              Active in Video: <span className="font-semibold">{activeAddedTrack.title}</span>
              {activeAddedTrack.duration !== undefined
                ? ` · ${formatTime(activeAddedTrack.duration)}`
                : ''}
            </span>
          </span>
          <span className="text-[10px] font-mono text-emerald-300 shrink-0">Audio Engine Ready</span>
        </div>
      )}

      {activeAddedTrack && !activeBgConnected && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-amber-500/10 border border-amber-500/35 px-2.5 py-1.5 text-[11px]">
          <span className="text-amber-100 truncate inline-flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-300 shrink-0" />
            <span>
              {activeAddedTrack.title} is not connected to the Audio Engine — click Add to Video to reconnect.
            </span>
          </span>
        </div>
      )}

      {error && (
        <p className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-md px-2.5 py-1.5">
          {error}
        </p>
      )}

      {missingTracks.length > 0 && (
        <div className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-md px-2.5 py-1.5 space-y-1">
          <p className="font-semibold">
            Missing or inaccessible files ({missingTracks.length}) — hidden from playback:
          </p>
          <p className="font-mono text-[10px] text-amber-100/90 break-all">
            {missingTracks.map((m) => m.filePath).join(', ')}
          </p>
        </div>
      )}

      {/* Track List */}
      {loading ? (
        <p className="text-[11px] text-slate-400 py-3">Loading built-in music tracks...</p>
      ) : visibleTracks.length === 0 ? (
        <p className="text-[11px] text-slate-400 leading-relaxed rounded-md bg-[#080C17] border border-dashed border-white/[0.1] px-3 py-3">
          {tracks.length === 0
            ? 'No MP3/WAV/M4A files are currently listed in public/music/manifest.json.'
            : `No built-in tracks match "${searchQuery}".`}
        </p>
      ) : (
        <div
          className={
            compact
              ? 'max-h-[420px] overflow-y-auto overscroll-contain space-y-1.5 pr-1'
              : 'divide-y divide-white/[0.06] rounded-lg border border-white/[0.07] bg-[#080C17] max-h-[540px] overflow-y-auto overscroll-contain'
          }
        >
          {visibleTracks.map((track, idx) => {
            const trackState = trackAddStates[track.id];
            const isTrackLoading = trackState?.status === 'loading';
            const isTrackFailed = trackState?.status === 'failed';
            const isAdded = addedTrackId === track.id && activeBgConnected && !isTrackLoading;
            const isThisActive = activeTrackId === track.id;
            const isThisPlaying = isThisActive && isPreviewPlaying;
            const isMainBusy = busyMainSongId === track.id;

            const isTrackCached = cachedTrackIds.has(track.id);
            const scopedPhase =
              addProgressState && addProgressState.trackId === track.id
                ? addProgressState.phase
                : null;
            const isFirstTimeLoading =
              isTrackLoading &&
              (scopedPhase === 'loading-first-time' || (!scopedPhase && !isTrackCached));
            const isDecoding = isTrackLoading && scopedPhase === 'decoding';
            const loadingLabel = isFirstTimeLoading
              ? 'Loading first time'
              : isDecoding
                ? 'Decoding'
                : 'Connecting...';

            return (
              <div
                key={track.id}
                className={
                  compact
                    ? `rounded-lg border p-2.5 flex flex-col gap-2 transition-colors ${
                        isAdded
                          ? 'bg-emerald-500/10 border-emerald-400/60'
                          : isTrackFailed
                            ? 'bg-rose-500/10 border-rose-400/50'
                            : isThisPlaying
                              ? 'bg-amber-400/10 border-amber-400/50'
                              : 'bg-[#0D1322] border-white/[0.08]'
                      }`
                    : `p-3 sm:px-4 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors ${
                        isAdded
                          ? 'bg-emerald-500/[0.08]'
                          : isTrackFailed
                            ? 'bg-rose-500/[0.06]'
                            : isThisPlaying
                              ? 'bg-amber-400/[0.06]'
                              : ''
                      }`
                }
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`${compact ? 'text-xs' : 'text-sm'} font-semibold text-white min-w-0 break-words`}>
                      <span className="text-slate-500 font-mono text-[10px] mr-1.5 tabular-nums">
                        {idx + 1}.
                      </span>
                      {track.title}
                    </p>
                    {isAdded ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-emerald-300 shrink-0">
                        <Check className="h-3 w-3" />
                        Connected
                      </span>
                    ) : isTrackLoading ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-amber-300 shrink-0">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        {loadingLabel}
                      </span>
                    ) : !isTrackFailed ? (
                      <span
                        className={`text-[10px] font-mono shrink-0 ${
                          isTrackCached ? 'text-emerald-300/90' : 'text-slate-500'
                        }`}
                      >
                        {isTrackCached ? 'Ready · Cached' : 'Not cached'}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] sm:text-[11px] text-slate-400">
                    {track.artist && <span className="text-slate-300">{track.artist}</span>}
                    {track.duration !== undefined && (
                      <span className="font-mono text-amber-300/90 tabular-nums">
                        {formatTime(track.duration)}
                      </span>
                    )}
                    {track.license && <span>{track.license}</span>}
                  </div>
                  {track.attribution && (
                    <p className="text-[10px] text-slate-500 break-words">{track.attribution}</p>
                  )}
                  {isTrackFailed && trackState?.error && (
                    <p className="text-[10px] text-rose-300 break-words pt-0.5">
                      {trackState.error}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePlayTrack(track)}
                    disabled={isThisPlaying}
                    aria-label={`Play preview of ${track.title}`}
                    className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-md text-[11px] border cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-default ${
                      isThisPlaying
                        ? 'bg-amber-400 text-slate-950 border-amber-300 font-semibold'
                        : 'bg-[#080C17] text-slate-100 border-white/[0.12] hover:border-amber-400/50'
                    }`}
                  >
                    <Play className="h-3 w-3 shrink-0" />
                    Play
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePauseTrack(track)}
                    disabled={!isThisPlaying}
                    aria-label={`Pause preview of ${track.title}`}
                    className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-md text-[11px] border transition-colors ${
                      isThisPlaying
                        ? 'bg-amber-500/20 text-amber-100 border-amber-400/50 hover:bg-amber-500/30 cursor-pointer'
                        : 'bg-[#080C17] text-slate-500 border-white/[0.08] opacity-55 cursor-not-allowed'
                    }`}
                  >
                    <Pause className="h-3 w-3 shrink-0" />
                    Pause
                  </button>

                  {onAddToVideo && (
                    <button
                      type="button"
                      disabled={isTrackLoading || isAdded}
                      onClick={() => void handleAddClick(track)}
                      aria-live="polite"
                      className={`inline-flex items-center justify-center gap-1 px-3 py-1.5 min-h-[34px] rounded-md text-[11px] font-semibold border transition-colors ${
                        isAdded
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400 cursor-default'
                          : isTrackLoading
                            ? 'bg-amber-400/20 text-amber-200 border-amber-400/50 cursor-wait'
                            : isTrackFailed
                              ? 'bg-rose-500/20 text-rose-100 border-rose-400/60 hover:bg-rose-500/30 cursor-pointer'
                              : 'bg-[#080C17] text-emerald-200 border-emerald-500/45 hover:bg-emerald-500/15 cursor-pointer'
                      }`}
                    >
                      {isTrackLoading ? (
                        <>
                          <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                          {isFirstTimeLoading ? 'Loading first time' : isDecoding ? 'Decoding' : 'Adding...'}
                        </>
                      ) : isAdded ? (
                        <>
                          <Check className="h-3 w-3 shrink-0" />
                          Added ✓
                        </>
                      ) : isTrackFailed ? (
                        <>
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          Failed — Retry
                        </>
                      ) : (
                        addButtonLabel
                      )}
                    </button>
                  )}

                  {onUseAsMainSong && (
                    <button
                      type="button"
                      disabled={isMainBusy}
                      onClick={() => void handleMainSongClick(track)}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-md text-[11px] font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
                    >
                      <Film className="h-3 w-3 shrink-0" />
                      Main Song
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
