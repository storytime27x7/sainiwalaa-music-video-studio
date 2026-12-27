import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  Film,
  Library,
  Pause,
  Play,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  filterBuiltInTracks,
  sortBuiltInTracks,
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
  onRefresh: () => void;
  onAddToVideo?: (track: BuiltInMusicTrack) => Promise<void> | void;
  onUseAsMainSong?: (track: BuiltInMusicTrack) => Promise<void> | void;
  onError?: (message: string) => void;
  /** Signal counter incremented by parent when another audio source starts playing. */
  stopPreviewSignal?: number;
  compact?: boolean;
  title?: string;
}

export function BuiltInMusicLibraryPanel({
  tracks,
  missingTracks,
  loading,
  error,
  addedTrackId = null,
  onRefresh,
  onAddToVideo,
  onUseAsMainSong,
  onError,
  stopPreviewSignal = 0,
  compact = false,
  title = 'Built-in Music Library',
}: BuiltInMusicLibraryPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<BuiltInSortMode>('title-asc');
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [busyTrackId, setBusyTrackId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreview = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      audioRef.current = null;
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

  const handlePlayTrack = (track: BuiltInMusicTrack) => {
    // Resume if the same track is currently paused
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
    try {
      const audio = new Audio(track.filePath);
      audio.onended = () => {
        if (audioRef.current === audio) {
          audioRef.current = null;
          setActiveTrackId(null);
          setIsPreviewPlaying(false);
        }
      };
      audio.onerror = () => {
        if (audioRef.current === audio) {
          audioRef.current = null;
          setActiveTrackId(null);
          setIsPreviewPlaying(false);
        }
        onError?.(`Preview failed: "${track.filePath}" could not be played.`);
      };
      audioRef.current = audio;
      setActiveTrackId(track.id);
      setIsPreviewPlaying(true);
      void audio.play().catch(() => {
        if (audioRef.current === audio) {
          audioRef.current = null;
          setActiveTrackId(null);
          setIsPreviewPlaying(false);
        }
        onError?.(`Preview could not start for "${track.title}".`);
      });
    } catch {
      onError?.(`Preview could not start for "${track.title}".`);
    }
  };

  const handlePauseTrack = (track: BuiltInMusicTrack) => {
    if (activeTrackId !== track.id || !audioRef.current) return;
    audioRef.current.pause();
    setIsPreviewPlaying(false);
  };

  const handleAddClick = async (track: BuiltInMusicTrack) => {
    if (!onAddToVideo) return;
    stopPreview();
    setBusyTrackId(track.id);
    try {
      await onAddToVideo(track);
    } finally {
      setBusyTrackId(null);
    }
  };

  const handleMainSongClick = async (track: BuiltInMusicTrack) => {
    if (!onUseAsMainSong) return;
    stopPreview();
    setBusyTrackId(track.id);
    try {
      await onUseAsMainSong(track);
    } finally {
      setBusyTrackId(null);
    }
  };

  const visibleTracks = sortBuiltInTracks(
    filterBuiltInTracks(tracks, searchQuery),
    sortMode,
  );

  const activeAddedTrack = tracks.find((t) => t.id === addedTrackId) ?? null;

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

      {/* Currently Added Notice */}
      {activeAddedTrack && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1.5 text-[11px]">
          <span className="text-emerald-100 truncate">
            Active in Video: <span className="font-semibold">{activeAddedTrack.title}</span>
            {activeAddedTrack.duration !== undefined
              ? ` · ${formatTime(activeAddedTrack.duration)}`
              : ''}
          </span>
          <span className="text-[10px] font-mono text-emerald-300 shrink-0">Added to Mixer</span>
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
            const isAdded = addedTrackId === track.id;
            const isThisActive = activeTrackId === track.id;
            const isThisPlaying = isThisActive && isPreviewPlaying;
            const isBusy = busyTrackId === track.id;

            return (
              <div
                key={track.id}
                className={
                  compact
                    ? `rounded-lg border p-2.5 flex flex-col gap-2 transition-colors ${
                        isAdded
                          ? 'bg-emerald-500/10 border-emerald-400/50'
                          : isThisPlaying
                            ? 'bg-amber-400/10 border-amber-400/50'
                            : 'bg-[#0D1322] border-white/[0.08]'
                      }`
                    : `p-3 sm:px-4 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors ${
                        isAdded
                          ? 'bg-emerald-500/[0.07]'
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
                    {isAdded && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-emerald-300 shrink-0">
                        <Check className="h-3 w-3" />
                        Added
                      </span>
                    )}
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
                      disabled={isBusy}
                      onClick={() => void handleAddClick(track)}
                      className={`inline-flex items-center justify-center gap-1 px-3 py-1.5 min-h-[34px] rounded-md text-[11px] font-semibold disabled:opacity-50 cursor-pointer ${
                        isAdded
                          ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50 hover:bg-emerald-500/30'
                          : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                      }`}
                    >
                      {isAdded && <Check className="h-3 w-3 shrink-0" />}
                      {isBusy ? 'Adding...' : isAdded ? 'In Video' : 'Add to Video'}
                    </button>
                  )}

                  {onUseAsMainSong && (
                    <button
                      type="button"
                      disabled={isBusy}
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
