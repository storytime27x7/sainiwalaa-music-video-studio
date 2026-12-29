import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Database,
  Edit3,
  Film,
  Library,
  Loader2,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  MAX_LIBRARY_SONGS,
  SONG_CATEGORIES,
  type LibrarySong,
  type SongCategory,
} from '../types/studio';
import {
  addSongToLibraryList,
  canAddSongToLibrary,
  LIBRARY_LIMIT_ERROR_MSG,
  removeSongFromLibraryList,
  updateSongInLibraryList,
} from '../utils/libraryStorage';
import {
  computeQuickFileFingerprint,
  deleteCategorizedMedia,
  getBrowserStorageEstimate,
  loadCategorizedMedia,
  moveCategorizedMediaToTemp,
  saveCategorizedMedia,
} from '../utils/mediaStorage';
import { formatBytes, sanitizeText, validateAudioFile } from '../utils/security';
import { formatTime } from '../utils/srt';
import {
  fetchBuiltInTrackAsFile,
  loadBuiltInMusicManifest,
  type BuiltInAddProgressState,
  type BuiltInMusicTrack,
  type MissingBuiltInMusicTrack,
} from '../utils/builtInMusicLibrary';
import { BuiltInMusicLibraryPanel } from './BuiltInMusicLibraryPanel';

interface MusicLibraryPageProps {
  songs: LibrarySong[];
  onChangeSongs: (next: LibrarySong[]) => void;
  onLoadSongInStudio: (file: File, meta: { name: string; singer: string }) => Promise<void>;
  onAddBuiltInAsBgMusic?: (track: BuiltInMusicTrack) => Promise<void>;
  activeBgBuiltInTrackId?: string | null;
  isBgConnected?: boolean;
  bgmAddStatusMessage?: string | null;
  bgmAddProgressState?: BuiltInAddProgressState | null;
}

async function measureAudioDuration(file: File): Promise<number> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const arr = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr);
    return decoded.duration;
  } finally {
    void ctx.close();
  }
}

export function MusicLibraryPage({
  songs,
  onChangeSongs,
  onLoadSongInStudio,
  onAddBuiltInAsBgMusic,
  activeBgBuiltInTrackId = null,
  isBgConnected = false,
  bgmAddStatusMessage = null,
  bgmAddProgressState = null,
}: MusicLibraryPageProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [uploadName, setUploadName] = useState('');
  const [uploadSinger, setUploadSinger] = useState('');
  const [uploadCategory, setUploadCategory] = useState<SongCategory>('Desh Bhakti');
  const [filterCategory, setFilterCategory] = useState<SongCategory | 'All'>('All');
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [playingId, setPlayingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editSinger, setEditSinger] = useState('');
  const [editCategory, setEditCategory] = useState<SongCategory>('Desh Bhakti');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [quotaInfo, setQuotaInfo] = useState<{ usageBytes: number; quotaBytes: number } | null>(null);
  const [builtInTracks, setBuiltInTracks] = useState<BuiltInMusicTrack[]>([]);
  const [missingBuiltInTracks, setMissingBuiltInTracks] = useState<MissingBuiltInMusicTrack[]>([]);
  const [builtInLoading, setBuiltInLoading] = useState(false);
  const [builtInError, setBuiltInError] = useState<string | null>(null);
  const [stopBuiltInPreviewSignal, setStopBuiltInPreviewSignal] = useState(0);

  const refreshBuiltInLibrary = async (forceRefresh = false) => {
    setBuiltInLoading(true);
    setBuiltInError(null);
    const result = await loadBuiltInMusicManifest(fetch, undefined, {
      skipHeadProbes: true,
      forceRefresh,
    });
    setBuiltInTracks(result.playable);
    setMissingBuiltInTracks(result.missing);
    setBuiltInError(result.error ?? null);
    setBuiltInLoading(false);
  };

  const refreshQuota = () => {
    void getBrowserStorageEstimate().then(setQuotaInfo);
  };

  useEffect(() => {
    refreshQuota();
  }, [songs.length]);

  useEffect(() => {
    void refreshBuiltInLibrary(false);
  }, []);

  const stopPreview = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.src = '';
      audioPlayerRef.current = null;
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPlayingId(null);
  };

  useEffect(() => {
    return () => {
      stopPreview();
    };
  }, []);

  const totalLibraryBytes = songs.reduce((sum, s) => sum + s.fileSize, 0);
  const filteredSongs =
    filterCategory === 'All' ? songs : songs.filter((s) => s.category === filterCategory);

  const handleFilePicked = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);

    const validation = validateAudioFile(file);
    if (!validation.valid) {
      setErrorMsg(validation.error || 'Unsupported audio file.');
      return;
    }

    const fingerprint = computeQuickFileFingerprint(file);
    const guard = canAddSongToLibrary(songs, fingerprint);
    if (!guard.allowed) {
      setErrorMsg(guard.reason || LIBRARY_LIMIT_ERROR_MSG);
      return;
    }

    try {
      setUploading(true);
      const duration = await measureAudioDuration(file);
      const songId = `song_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const mediaKey = await saveCategorizedMedia('library', songId, file, file.name, fingerprint);
      if (!mediaKey) {
        setErrorMsg('Browser IndexedDB storage could not save this song.');
        return;
      }

      const defaultTitle = file.name.replace(/\.[^/.]+$/, '');
      const result = addSongToLibraryList(songs, {
        id: songId,
        name: sanitizeText(uploadName, 100) || defaultTitle,
        singer: sanitizeText(uploadSinger, 80) || 'Independent Artist',
        category: uploadCategory,
        duration,
        fileSize: file.size,
        fileName: file.name,
        mimeType: file.type || 'audio/mpeg',
        fingerprint,
        uploadedAt: new Date().toISOString(),
        mediaKey,
      });

      if (result.error) {
        await deleteCategorizedMedia(mediaKey);
        setErrorMsg(result.error);
        return;
      }

      onChangeSongs(result.songs);
      setUploadName('');
      setUploadSinger('');
      setStatusMsg(`"${result.songs[0].name}" saved to Music Library (${result.songs.length}/${MAX_LIBRARY_SONGS}).`);
      refreshQuota();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to decode and save audio file.');
    } finally {
      setUploading(false);
    }
  };

  const handlePlayPreview = async (song: LibrarySong) => {
    setErrorMsg(null);
    setStopBuiltInPreviewSignal((n) => n + 1);
    if (playingId === song.id) {
      stopPreview();
      return;
    }
    stopPreview();

    const record = await loadCategorizedMedia(song.mediaKey);
    if (!record) {
      setErrorMsg(`Saved media for "${song.name}" is missing from browser storage.`);
      return;
    }
    const url = URL.createObjectURL(record.blob);
    previewUrlRef.current = url;
    const audio = new Audio(url);
    audioPlayerRef.current = audio;
    audio.onended = () => stopPreview();
    audio.onerror = () => {
      stopPreview();
      setErrorMsg(`Could not play "${song.name}".`);
    };
    await audio.play();
    setPlayingId(song.id);
  };

  const handleRemoveFromLibrary = async (song: LibrarySong) => {
    if (playingId === song.id) stopPreview();
    // Remove unlinks from the 5-song Library catalog and moves the media blob to Temp until cleaned in Storage Manager
    await moveCategorizedMediaToTemp(song.mediaKey);
    const { songs: next } = removeSongFromLibraryList(songs, song.id);
    onChangeSongs(next);
    setStatusMsg(
      `"${song.name}" removed from Music Library. Media moved to Temporary Storage (can be cleaned in Storage Manager).`,
    );
    refreshQuota();
  };

  const handleConfirmDelete = async (song: LibrarySong) => {
    if (playingId === song.id) stopPreview();
    await deleteCategorizedMedia(song.mediaKey);
    const { songs: next } = removeSongFromLibraryList(songs, song.id);
    onChangeSongs(next);
    setConfirmDeleteId(null);
    setStatusMsg(`"${song.name}" and its saved audio file were permanently deleted.`);
    refreshQuota();
  };

  const handleSendToStudio = async (song: LibrarySong) => {
    setErrorMsg(null);
    const record = await loadCategorizedMedia(song.mediaKey);
    if (!record) {
      setErrorMsg(`Audio blob for "${song.name}" not found in IndexedDB.`);
      return;
    }
    const file = new File([record.blob], song.fileName, {
      type: song.mimeType || 'audio/mpeg',
    });
    await onLoadSongInStudio(file, { name: song.name, singer: song.singer });
  };

  return (
    <div className="p-4 sm:p-8 max-w-[1280px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(1.25rem,2.6vw,1.5rem)] font-bold text-white flex items-center gap-2.5">
            <Library className="h-6 w-6 text-amber-400" />
            Music Library
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Browse all bundled studio tracks below (unlimited), or save up to <strong>{MAX_LIBRARY_SONGS} local uploads</strong> in browser IndexedDB for reuse.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
          <div className="px-3.5 py-2 rounded-lg bg-[#0D1322] border border-white/[0.08]">
            <span className="text-slate-400">Built-in Tracks: </span>
            <strong className="text-emerald-300">{builtInTracks.length}</strong>
          </div>
          <div className="px-3.5 py-2 rounded-lg bg-[#0D1322] border border-white/[0.08]">
            <span className="text-slate-400">Local Uploads: </span>
            <strong className={songs.length >= MAX_LIBRARY_SONGS ? 'text-rose-300' : 'text-amber-300'}>
              {songs.length} / {MAX_LIBRARY_SONGS}
            </strong>
          </div>
          <div className="px-3.5 py-2 rounded-lg bg-[#0D1322] border border-white/[0.08]">
            <span className="text-slate-400">Library Size: </span>
            <strong className="text-white">{formatBytes(totalLibraryBytes)}</strong>
          </div>
          {quotaInfo && quotaInfo.quotaBytes > 0 && (
            <div className="px-3.5 py-2 rounded-lg bg-[#0D1322] border border-white/[0.08]">
              <span className="text-slate-400">Available Browser Storage: </span>
              <strong className="text-emerald-300">
                {formatBytes(Math.max(0, quotaInfo.quotaBytes - quotaInfo.usageBytes))}
              </strong>
            </div>
          )}
        </div>
      </div>

      {/* Built-in Music Library (separate from 0/5 browser-local uploads limit) */}
      <BuiltInMusicLibraryPanel
        tracks={builtInTracks}
        missingTracks={missingBuiltInTracks}
        loading={builtInLoading}
        error={builtInError}
        addedTrackId={activeBgBuiltInTrackId}
        activeBgConnected={isBgConnected}
        statusMessage={bgmAddStatusMessage}
        addProgressState={bgmAddProgressState}
        onRefresh={() => void refreshBuiltInLibrary(true)}
        onAddToVideo={
          onAddBuiltInAsBgMusic
            ? async (track) => {
                setErrorMsg(null);
                try {
                  await onAddBuiltInAsBgMusic(track);
                } catch (err) {
                  const isAbort =
                    (err instanceof DOMException && err.name === 'AbortError') ||
                    (err instanceof Error && err.name === 'AbortError');
                  if (!isAbort) {
                    setErrorMsg(
                      err instanceof Error
                        ? err.message
                        : 'Could not add built-in track as background music.',
                    );
                  }
                  throw err;
                }
              }
            : undefined
        }
        onUseAsMainSong={async (track) => {
          setErrorMsg(null);
          try {
            const file = await fetchBuiltInTrackAsFile(track);
            await onLoadSongInStudio(file, {
              name: track.title,
              singer: track.artist || 'SAINIWALAA Studio',
            });
          } catch (err) {
            setErrorMsg(
              err instanceof Error ? err.message : 'Could not load built-in track into Video Studio.',
            );
          }
        }}
        onError={(msg) => setErrorMsg(msg)}
        stopPreviewSignal={stopBuiltInPreviewSignal}
      />

      {/* Local Uploads Form (Browser-Local 5-song limit) */}
      <section className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Local Uploads ({songs.length}/{MAX_LIBRARY_SONGS})
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Duplicate uploads of the same file are automatically blocked.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400 block">Song Name</span>
            <input
              type="text"
              value={uploadName}
              onChange={(e) => setUploadName(e.target.value)}
              placeholder="e.g. Vande Mataram Acoustic"
              className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 block">Singer / Artist</span>
            <input
              type="text"
              value={uploadSinger}
              onChange={(e) => setUploadSinger(e.target.value)}
              placeholder="e.g. SAINIWALAA"
              className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 block">Category</span>
            <select
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as SongCategory)}
              className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100"
            >
              {SONG_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".mp3,.wav,audio/mpeg,audio/wav"
          className="hidden"
          onChange={(e) => {
            void handleFilePicked(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={uploading}
            onClick={() => {
              if (songs.length >= MAX_LIBRARY_SONGS) {
                setErrorMsg(LIBRARY_LIMIT_ERROR_MSG);
                return;
              }
              fileInputRef.current?.click();
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-50"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? 'Saving to IndexedDB...' : 'Upload MP3 / WAV to Library'}
          </button>

          <span className="text-xs text-slate-400">
            <strong>Remove</strong> = Remove from Library list · <strong>Delete</strong> = Permanent deletion after confirmation
          </span>
        </div>

        {songs.length >= MAX_LIBRARY_SONGS && (
          <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{LIBRARY_LIMIT_ERROR_MSG}</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2"
          >
            <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && (
          <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
            {statusMsg}
          </div>
        )}
      </section>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(['All', ...SONG_CATEGORIES] as const).map((cat) => {
          const count =
            cat === 'All' ? songs.length : songs.filter((s) => s.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                filterCategory === cat
                  ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                  : 'bg-[#0D1322] text-slate-300 border-white/[0.08] hover:border-white/20'
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* Saved Songs List */}
      <section className="rounded-xl bg-[#0D1322] border border-white/[0.08] divide-y divide-white/[0.06]">
        {filteredSongs.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Music2 className="h-8 w-8 text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-200">
              {songs.length === 0
                ? 'Your Music Library is empty'
                : `No songs in "${filterCategory}" category`}
            </p>
            <p className="text-xs text-slate-400">
              Upload up to {MAX_LIBRARY_SONGS} MP3 or WAV tracks to keep them ready across refreshes.
            </p>
          </div>
        ) : (
          filteredSongs.map((song) => {
            const isPlayingThis = playingId === song.id;
            const isEditing = editingId === song.id;
            const isConfirmingDelete = confirmDeleteId === song.id;

            return (
              <div
                key={song.id}
                className="p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  {isEditing ? (
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="px-2.5 py-1.5 rounded bg-[#080C17] border border-amber-400 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={editSinger}
                        onChange={(e) => setEditSinger(e.target.value)}
                        className="px-2.5 py-1.5 rounded bg-[#080C17] border border-white/15 text-xs text-white"
                      />
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as SongCategory)}
                        className="px-2.5 py-1.5 rounded bg-[#080C17] border border-white/15 text-xs text-white"
                      >
                        {SONG_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onChangeSongs(
                              updateSongInLibraryList(songs, song.id, {
                                name: editName,
                                singer: editSinger,
                                category: editCategory,
                              }),
                            );
                            setEditingId(null);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-amber-400 text-slate-950 text-xs font-semibold"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="p-1.5 rounded text-slate-400 hover:text-white"
                          aria-label="Cancel edit"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-semibold text-white truncate">
                          {song.name}
                        </h3>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-amber-400/15 text-amber-300 border border-amber-400/30">
                          {song.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 font-mono tabular-nums">
                        Singer: <span className="text-slate-200">{song.singer}</span> · Duration: {formatTime(song.duration, true)} · Size: {formatBytes(song.fileSize)} · Uploaded: {new Date(song.uploadedAt).toLocaleDateString()}
                      </p>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handlePlayPreview(song)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold border transition-colors ${
                      isPlayingThis
                        ? 'bg-amber-400 text-slate-950 border-amber-400'
                        : 'bg-white/[0.05] hover:bg-white/[0.1] text-slate-100 border-white/[0.08]'
                    }`}
                  >
                    {isPlayingThis ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {isPlayingThis ? 'Stop' : 'Preview'}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleSendToStudio(song)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300"
                  >
                    <Film className="h-3.5 w-3.5" />
                    Use in Video Studio
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(song.id);
                      setEditName(song.name);
                      setEditSinger(song.singer);
                      setEditCategory(song.category);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-2 min-h-[38px] rounded-lg text-xs bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 border border-white/[0.08]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleRemoveFromLibrary(song)}
                    title="Remove from Music Library list (keeps unlinked media in Temporary Storage)"
                    className="inline-flex items-center gap-1 px-2.5 py-2 min-h-[38px] rounded-lg text-xs bg-white/[0.05] hover:bg-amber-500/15 text-amber-200 border border-white/[0.08]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Remove
                  </button>

                  {isConfirmingDelete ? (
                    <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40">
                      <span className="text-[11px] text-rose-200">Confirm permanent delete?</span>
                      <button
                        type="button"
                        onClick={() => void handleConfirmDelete(song)}
                        className="px-2.5 py-1 rounded bg-rose-500 text-white text-[11px] font-semibold"
                      >
                        Yes, Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 text-[11px] text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(song.id)}
                      title="Permanently delete song and its saved media from IndexedDB"
                      className="inline-flex items-center gap-1 px-2.5 py-2 min-h-[38px] rounded-lg text-xs text-rose-300 hover:bg-rose-500/10 border border-white/[0.08]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </section>

      <div className="p-4 rounded-xl bg-[#080C17] border border-white/[0.08] flex items-start gap-2.5 text-xs text-slate-400">
        <Database className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Music Library stores up to <strong>{MAX_LIBRARY_SONGS} songs</strong> in browser IndexedDB so they survive page refreshes without filling <code className="text-slate-300">localStorage</code>. Use <strong>Remove</strong> to unlink a song from your 5-song catalog, or <strong>Delete</strong> to permanently remove both the entry and saved audio binary.
        </p>
      </div>
    </div>
  );
}
