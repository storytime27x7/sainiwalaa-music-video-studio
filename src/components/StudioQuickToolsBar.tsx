import { useEffect, useRef, useState } from 'react';
import {
  Music,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import type {
  BgMusicConfig,
  CartoonDanceConfig,
  CartoonDancePlacementPreset,
  CartoonDanceStyleId,
  CartoonExpressionId,
  CartoonPromoMotionId,
  CartoonPromoOverlayId,
  LibrarySong,
  SfxConfig,
  StudioProject,
  VideoEffectIntensity,
  VideoEffectPresetId,
} from '../types/studio';
import {
  CARTOON_DANCE_STYLES,
  CARTOON_EXPRESSIONS,
  CARTOON_PLACEMENT_PRESETS,
  CARTOON_PROMO_MOTIONS,
  CARTOON_PROMO_OVERLAYS,
  createDefaultCartoonDanceConfig,
  renderCartoonDanceOverlay,
} from '../utils/cartoonDanceRenderer';
import {
  VIDEO_EFFECT_PRESETS,
  createDefaultVideoEffectPresetsConfig,
} from '../utils/videoEffectPresets';
import { formatTime } from '../utils/srt';
import {
  loadBuiltInMusicManifest,
  type BuiltInMusicTrack,
  type MissingBuiltInMusicTrack,
} from '../utils/builtInMusicLibrary';
import { BuiltInMusicLibraryPanel } from './BuiltInMusicLibraryPanel';
import {
  BGM_QUICK_VOLUME_PRESETS,
  RECOMMENDED_MIX_VOLUMES,
  getBgmStatusInfo,
} from '../utils/audioAnalysis';

export type QuickToolTab = 'none' | 'bg-music' | 'cartoon-dance' | 'video-effects';

interface MiniCartoonPreviewProps {
  styleId: CartoonDanceStyleId;
  active: boolean;
  motion?: CartoonPromoMotionId;
  expression?: CartoonExpressionId;
  promoOverlay?: CartoonPromoOverlayId;
  channelLabel?: string;
}

function MiniCartoonPreview({
  styleId,
  active,
  motion = 'dance',
  expression = 'happy',
  promoOverlay = 'none',
  channelLabel = 'SAINIWALAA',
}: MiniCartoonPreviewProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();
    const dummyFreq = new Uint8Array(32).fill(140);
    const dummyTd = new Uint8Array(32).fill(128);

    const draw = () => {
      const t = (performance.now() - start) / 1000;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const fakeCfg: CartoonDanceConfig = {
        enabled: true,
        style: styleId,
        size: 1.55,
        positionX: 50,
        positionY: 70,
        placement: 'center',
        opacity: 1,
        startTime: 0,
        endTime: null,
        beatSync: true,
        motion: active ? motion : 'dance',
        expression: active ? expression : 'happy',
        promoOverlay: active ? promoOverlay : 'none',
        channelLabel,
      };
      renderCartoonDanceOverlay(
        ctx,
        canvas.width,
        canvas.height,
        fakeCfg,
        active ? t : t * 0.65,
        0.35,
        {
          frequencyData: dummyFreq,
          timeDomainData: dummyTd,
          rms: 0.45,
          bass: 0.45 + Math.abs(Math.sin(t * 4)) * 0.45,
          mid: 0.35,
          treble: 0.3,
        },
      );
      rafId = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(rafId);
  }, [styleId, active, motion, expression, promoOverlay, channelLabel]);

  return (
    <canvas
      ref={ref}
      width={88}
      height={76}
      className="mx-auto block rounded-md bg-[#080C17]/70 border border-white/[0.06]"
    />
  );
}

interface StudioQuickToolsBarProps {
  project: StudioProject;
  librarySongs: LibrarySong[];
  hasAudioBuffer: boolean;
  hasBgMusicBuffer: boolean;
  hasSfxBuffer: boolean;
  isPlaying: boolean;
  trimmedDuration: number;
  canUndo: boolean;
  onUndo: () => void;
  onPlayPause: () => void;
  onPreviewCombinedAudio: () => void;
  onUploadBgMusic: (file: File) => Promise<void>;
  onSelectLibraryBgMusic: (song: LibrarySong) => Promise<void>;
  onSelectBuiltInBgMusic?: (track: BuiltInMusicTrack) => Promise<void>;
  onRemoveBgMusic: () => void;
  onUpdateBgMusicConfig: (patch: Partial<BgMusicConfig>) => void;
  onUploadSfx: (file: File) => Promise<void>;
  onRemoveSfx: () => void;
  onUpdateSfxConfig: (patch: Partial<SfxConfig>) => void;
  onUpdateMainAudioVolume: (volume: number) => void;
  onToggleMainAudioMute: () => void;
  onUpdateCartoonDance: (next: CartoonDanceConfig | undefined, recordUndo?: boolean) => void;
  onUpdateVideoEffectPresets: (
    next: { activePresets: VideoEffectPresetId[]; intensity: VideoEffectIntensity },
    recordUndo?: boolean,
  ) => void;
  bgmAddStatusMessage?: string | null;
  defaultOpenTab?: QuickToolTab;
}

export function StudioQuickToolsBar({
  project,
  librarySongs,
  hasAudioBuffer,
  hasBgMusicBuffer,
  hasSfxBuffer,
  isPlaying,
  trimmedDuration,
  canUndo,
  onUndo,
  onPlayPause,
  onPreviewCombinedAudio,
  onUploadBgMusic,
  onSelectLibraryBgMusic,
  onSelectBuiltInBgMusic,
  onRemoveBgMusic,
  onUpdateBgMusicConfig,
  onUploadSfx,
  onRemoveSfx,
  onUpdateSfxConfig,
  onUpdateMainAudioVolume,
  onToggleMainAudioMute,
  onUpdateCartoonDance,
  onUpdateVideoEffectPresets,
  bgmAddStatusMessage = null,
  defaultOpenTab = 'none',
}: StudioQuickToolsBarProps) {
  const [openTab, setOpenTab] = useState<QuickToolTab>(defaultOpenTab);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [builtInTracks, setBuiltInTracks] = useState<BuiltInMusicTrack[]>([]);
  const [missingBuiltInTracks, setMissingBuiltInTracks] = useState<MissingBuiltInMusicTrack[]>([]);
  const [builtInLoading, setBuiltInLoading] = useState(false);
  const [builtInError, setBuiltInError] = useState<string | null>(null);
  const [stopPreviewSignal, setStopPreviewSignal] = useState(0);
  const bgFileRef = useRef<HTMLInputElement | null>(null);
  const sfxFileRef = useRef<HTMLInputElement | null>(null);

  const stopBuiltInPreview = () => {
    setStopPreviewSignal((n) => n + 1);
  };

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

  useEffect(() => {
    void refreshBuiltInLibrary(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setBusyMsg(null);
    setErrorMsg(null);
  }, [project.id]);

  useEffect(() => {
    if (openTab === 'bg-music') {
      if (builtInTracks.length === 0 && !builtInLoading) {
        void refreshBuiltInLibrary(false);
      }
    } else {
      stopBuiltInPreview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openTab]);

  const bgCfg = project.bgMusicConfig ?? null;
  const sfxCfg = project.sfxConfig ?? null;
  const mainMuted = Boolean(project.mainAudioMuted);
  const mainVolume = project.audioMeta?.volume ?? 0.9;
  const danceCfg = project.cartoonDanceConfig ?? createDefaultCartoonDanceConfig(false);
  const fxCfg = project.videoEffectPresets ?? createDefaultVideoEffectPresetsConfig();

  const bgTrackOn = project.tracks.find((t) => t.id === 'bgMusic')?.enabled ?? true;
  const bgmStatus = getBgmStatusInfo(bgCfg, hasBgMusicBuffer, bgTrackOn);
  const activeBgCount = bgmStatus.includedInExport ? 1 : 0;
  const activeSfxCount = sfxCfg?.enabled && !sfxCfg.muted && hasSfxBuffer ? 1 : 0;
  const activeFxCount = fxCfg.activePresets.length;

  const handleApplyRecommendedMix = () => {
    setErrorMsg(null);
    if (hasAudioBuffer) {
      if (mainMuted) onToggleMainAudioMute();
      onUpdateMainAudioVolume(RECOMMENDED_MIX_VOLUMES.main);
    }
    if (bgCfg) {
      onUpdateBgMusicConfig({
        enabled: true,
        muted: false,
        volume: RECOMMENDED_MIX_VOLUMES.bgm,
      });
    }
    setBusyMsg(
      bgCfg
        ? `Recommended Mix applied: Original Song ${Math.round(RECOMMENDED_MIX_VOLUMES.main * 100)}%, BGM ${Math.round(RECOMMENDED_MIX_VOLUMES.bgm * 100)}%.`
        : `Original Song set to ${Math.round(RECOMMENDED_MIX_VOLUMES.main * 100)}%. Add a BGM track to balance both.`,
    );
    window.setTimeout(() => setBusyMsg(null), 2600);
  };

  const toggleTab = (tab: QuickToolTab) => {
    setErrorMsg(null);
    setOpenTab((cur) => (cur === tab ? 'none' : tab));
  };

  const handleBgFilePick = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setBusyMsg('Loading background music...');
    try {
      await onUploadBgMusic(file);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load background music file.');
    } finally {
      setBusyMsg(null);
      if (bgFileRef.current) bgFileRef.current.value = '';
    }
  };

  const handleLibraryPick = async (song: LibrarySong) => {
    stopBuiltInPreview();
    setErrorMsg(null);
    setBusyMsg(`Loading "${song.name}"...`);
    try {
      await onSelectLibraryBgMusic(song);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load song from Music Library.');
    } finally {
      setBusyMsg(null);
    }
  };

  const handleAddBuiltInToVideo = async (track: BuiltInMusicTrack) => {
    if (!onSelectBuiltInBgMusic) return;
    stopBuiltInPreview();
    setErrorMsg(null);
    setBusyMsg(null);
    try {
      await onSelectBuiltInBgMusic(track);
      setBusyMsg(`Added "${track.title}" & connected to Audio Engine ✓`);
      window.setTimeout(() => {
        setBusyMsg((cur) => (cur && cur.startsWith(`Added "${track.title}"`) ? null : cur));
      }, 2800);
    } catch (err) {
      const isAbort =
        (err instanceof DOMException && err.name === 'AbortError') ||
        (err instanceof Error && err.name === 'AbortError');
      if (!isAbort) {
        const message =
          err instanceof Error ? err.message : 'Could not load built-in background music.';
        setErrorMsg(message);
      }
      setBusyMsg(null);
      throw err;
    }
  };

  const handleSfxPick = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setBusyMsg('Loading sound effect...');
    try {
      await onUploadSfx(file);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load sound effect file.');
    } finally {
      setBusyMsg(null);
      if (sfxFileRef.current) sfxFileRef.current.value = '';
    }
  };

  const handleSelectDanceStyle = (styleId: CartoonDanceStyleId) => {
    onUpdateCartoonDance({ ...danceCfg, enabled: true, style: styleId }, true);
  };

  const handleSelectPlacement = (placement: CartoonDancePlacementPreset) => {
    onUpdateCartoonDance(
      { ...danceCfg, placement, positionX: CARTOON_PLACEMENT_PRESETS[placement] },
      true,
    );
  };

  const handleTogglePreset = (id: VideoEffectPresetId) => {
    const exists = fxCfg.activePresets.includes(id);
    const nextList = exists
      ? fxCfg.activePresets.filter((item) => item !== id)
      : [...fxCfg.activePresets, id];
    onUpdateVideoEffectPresets({ ...fxCfg, activePresets: nextList }, true);
  };

  return (
    <div className="rounded-xl bg-[#0D1322] border border-white/[0.08] p-3 sm:p-4 space-y-3">
      {/* Hidden File Inputs */}
      <input
        ref={bgFileRef}
        type="file"
        accept="audio/mpeg,audio/mp3,audio/wav,.mp3,.wav"
        className="hidden"
        onChange={(e) => void handleBgFilePick(e.target.files?.[0])}
      />
      <input
        ref={sfxFileRef}
        type="file"
        accept="audio/mpeg,audio/mp3,audio/wav,.mp3,.wav"
        className="hidden"
        onChange={(e) => void handleSfxPick(e.target.files?.[0])}
      />

      {/* Top Row: 3 Prominent Action Buttons + Play/Undo */}
      <div className="flex flex-col gap-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => toggleTab('bg-music')}
            className={`min-h-[46px] px-3.5 py-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
              openTab === 'bg-music'
                ? 'bg-amber-400 text-slate-950 border-amber-300 font-semibold'
                : activeBgCount || activeSfxCount
                  ? 'bg-emerald-500/15 text-emerald-100 border-emerald-500/35 hover:bg-emerald-500/20'
                  : 'bg-[#080C17] text-white border-white/[0.1] hover:border-amber-400/50'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Music className="h-4 w-4 shrink-0" />
              <span className="text-xs font-semibold truncate">Background Music</span>
            </span>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md shrink-0 ${
                openTab === 'bg-music'
                  ? 'bg-slate-950/15 text-slate-950'
                  : bgmStatus.status === 'active'
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : bgmStatus.status === 'muted'
                      ? 'bg-rose-500/20 text-rose-200'
                      : 'bg-white/[0.06] text-slate-400'
              }`}
            >
              {bgmStatus.status === 'active'
                ? `${bgmStatus.volumePercent}%${activeSfxCount ? ' + FX' : ''}`
                : bgmStatus.status === 'muted'
                  ? 'Muted'
                  : builtInTracks.length > 0
                    ? `${builtInTracks.length} Tracks`
                    : 'No BGM'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => toggleTab('cartoon-dance')}
            className={`min-h-[46px] px-3.5 py-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
              openTab === 'cartoon-dance'
                ? 'bg-amber-400 text-slate-950 border-amber-300 font-semibold'
                : danceCfg.enabled
                  ? 'bg-pink-500/15 text-pink-100 border-pink-500/35 hover:bg-pink-500/20'
                  : 'bg-[#080C17] text-white border-white/[0.1] hover:border-amber-400/50'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span className="text-xs font-semibold truncate">Cartoon Dance</span>
            </span>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md shrink-0 ${
                openTab === 'cartoon-dance'
                  ? 'bg-slate-950/15 text-slate-950'
                  : danceCfg.enabled
                    ? 'bg-pink-500/25 text-pink-200'
                    : 'bg-white/[0.06] text-slate-400'
              }`}
            >
              {danceCfg.enabled ? 'ON' : '8 Styles'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => toggleTab('video-effects')}
            className={`min-h-[46px] px-3.5 py-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
              openTab === 'video-effects'
                ? 'bg-amber-400 text-slate-950 border-amber-300 font-semibold'
                : activeFxCount > 0
                  ? 'bg-sky-500/15 text-sky-100 border-sky-500/35 hover:bg-sky-500/20'
                  : 'bg-[#080C17] text-white border-white/[0.1] hover:border-amber-400/50'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Wand2 className="h-4 w-4 shrink-0" />
              <span className="text-xs font-semibold truncate">Video Effects</span>
            </span>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md shrink-0 ${
                openTab === 'video-effects'
                  ? 'bg-slate-950/15 text-slate-950'
                  : activeFxCount > 0
                    ? 'bg-sky-500/25 text-sky-200'
                    : 'bg-white/[0.06] text-slate-400'
              }`}
            >
              {activeFxCount > 0 ? `${activeFxCount} ON` : '12 FX'}
            </span>
          </button>
        </div>

        {/* Simple Active Audio & Quick Control Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-slate-400">Active Audio:</span>
            <span
              className={`px-2 py-0.5 rounded-md border ${
                hasAudioBuffer && !mainMuted
                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-200'
                  : 'bg-white/[0.04] border-white/[0.08] text-slate-400'
              }`}
            >
              {hasAudioBuffer
                ? mainMuted
                  ? 'Original: Muted'
                  : `Original: ${Math.round(mainVolume * 100)}%`
                : 'No Main Song'}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md border truncate max-w-[260px] ${
                bgmStatus.status === 'active'
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200'
                  : bgmStatus.status === 'muted'
                    ? 'bg-rose-500/15 border-rose-500/30 text-rose-200'
                    : 'bg-white/[0.04] border-white/[0.08] text-slate-400'
              }`}
            >
              {bgmStatus.status === 'active'
                ? `BGM Active · ${bgmStatus.trackName} (${bgmStatus.volumePercent}%)`
                : bgmStatus.status === 'muted'
                  ? `BGM Muted · ${bgmStatus.trackName}`
                  : 'No BGM Added'}
            </span>
            {sfxCfg && (
              <span
                className={`px-2 py-0.5 rounded-md border truncate max-w-[140px] ${
                  sfxCfg.enabled && !sfxCfg.muted && hasSfxBuffer
                    ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-200'
                    : 'bg-white/[0.04] border-white/[0.08] text-slate-400'
                }`}
              >
                SFX: {sfxCfg.fileName}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onPlayPause}
              disabled={!hasAudioBuffer}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-40 text-slate-100 border border-white/[0.08] cursor-pointer"
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {isPlaying ? 'Pause' : 'Preview'}
            </button>
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo last quick edit"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-35 text-slate-200 border border-white/[0.08] cursor-pointer"
            >
              <Undo2 className="h-3 w-3" />
              Undo
            </button>
          </div>
        </div>
      </div>

      {busyMsg && (
        <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2">
          {busyMsg}
        </p>
      )}
      {errorMsg && (
        <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
          {errorMsg}
        </p>
      )}

      {/* BACKGROUND MUSIC DRAWER */}
      {openTab === 'bg-music' && (
        <div className="rounded-xl bg-[#080C17] border border-white/[0.08] p-3.5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Background Music & Audio Mix</h3>
              <p className="text-[11px] text-slate-400">
                Balance Original Song and Background Music independently. Preview and exported MP4 share these exact settings.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleApplyRecommendedMix}
                disabled={!hasAudioBuffer && !bgCfg}
                title="Sets Original Song to 100% and Background Music to 20% (unmutes both)"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 border border-amber-400/35 disabled:opacity-40 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Recommended Mix (100% / 20%)
              </button>
              <button
                type="button"
                onClick={() => setOpenTab('none')}
                aria-label="Close Background Music panel"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Independent Volume: Original Song */}
          <div className="rounded-lg bg-[#0D1322] border border-white/[0.07] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-300 truncate">
                1. Original Song Volume {project.audioMeta ? `· ${project.audioMeta.fileName}` : '(Not added yet)'}
              </span>
              <button
                type="button"
                onClick={onToggleMainAudioMute}
                disabled={!hasAudioBuffer}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border disabled:opacity-40 cursor-pointer shrink-0 ${
                  mainMuted
                    ? 'bg-rose-500/15 border-rose-500/35 text-rose-200'
                    : 'bg-white/[0.05] border-white/[0.08] text-slate-200'
                }`}
              >
                {mainMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                {mainMuted ? 'Muted' : 'Mute'}
              </button>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[11px] text-slate-400 w-16 shrink-0">Volume</span>
              <input
                type="range"
                aria-label="Original Song Volume"
                min={0}
                max={1}
                step={0.01}
                value={Math.min(1, Math.max(0, mainVolume))}
                disabled={!hasAudioBuffer}
                onChange={(e) => onUpdateMainAudioVolume(parseFloat(e.target.value))}
                className="flex-1 accent-amber-400"
              />
              <span className="text-[11px] font-mono text-slate-200 w-11 text-right tabular-nums">
                {mainMuted ? '0%' : `${Math.round(mainVolume * 100)}%`}
              </span>
            </div>
          </div>

          {/* Background Music Track */}
          <div className="rounded-lg bg-[#0D1322] border border-white/[0.07] p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-emerald-300">
                  2. Background Music Volume (MP3 / WAV)
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono border ${
                    bgmStatus.status === 'active'
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                      : bgmStatus.status === 'muted'
                        ? 'bg-rose-500/15 border-rose-500/35 text-rose-200'
                        : 'bg-white/[0.05] border-white/[0.1] text-slate-400'
                  }`}
                >
                  {bgmStatus.label}
                  {bgmStatus.status === 'active' ? ` · ${bgmStatus.volumePercent}%` : ''}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {bgCfg && (
                  <button
                    type="button"
                    onClick={onRemoveBgMusic}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] bg-rose-500/15 text-rose-200 border border-rose-500/30 hover:bg-rose-500/25 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>

            {/* Built-in Music Library (verified from public/music/manifest.json) */}
            <BuiltInMusicLibraryPanel
              tracks={builtInTracks}
              missingTracks={missingBuiltInTracks}
              loading={builtInLoading}
              error={builtInError}
              addedTrackId={bgCfg?.source === 'builtin' ? (bgCfg?.builtInTrackId ?? null) : null}
              activeBgConnected={hasBgMusicBuffer}
              statusMessage={bgmAddStatusMessage ?? busyMsg}
              onRefresh={() => void refreshBuiltInLibrary(true)}
              onAddToVideo={onSelectBuiltInBgMusic ? handleAddBuiltInToVideo : undefined}
              onError={setErrorMsg}
              stopPreviewSignal={stopPreviewSignal}
              compact
            />

            {/* Local Uploads & Browser-Local Music Library (separate from Built-in Library) */}
            <div className="rounded-lg bg-[#080C17] border border-white/[0.08] p-2.5 sm:p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Upload className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span className="text-[11px] font-semibold text-white">Local Uploads</span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Upload your own MP3/WAV file or pick from your saved 5-song browser library.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    stopBuiltInPreview();
                    bgFileRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {bgCfg ? 'Replace Music' : 'Upload MP3 / WAV'}
                </button>
              </div>

              {librarySongs.length > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-white/[0.06]">
                  <p className="text-[10px] text-slate-400">
                    Your browser-local Music Library uploads:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {librarySongs.map((song) => {
                      const selected = bgCfg?.source === 'library' && bgCfg?.librarySongId === song.id;
                      return (
                        <button
                          key={song.id}
                          type="button"
                          onClick={() => void handleLibraryPick(song)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] border transition-colors cursor-pointer ${
                            selected
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                              : 'bg-[#0D1322] border-white/[0.08] text-slate-300 hover:border-amber-400/45'
                          }`}
                        >
                          {song.name} · {formatTime(song.duration)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {bgCfg && (
              <div className="space-y-3 pt-1 border-t border-white/[0.06]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-200 truncate max-w-[260px]">
                    {bgCfg.fileName} ({formatTime(bgCfg.duration)})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUpdateBgMusicConfig({ loop: !bgCfg.loop })}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border cursor-pointer ${
                        bgCfg.loop
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                          : 'bg-[#080C17] border-white/[0.08] text-slate-400'
                      }`}
                    >
                      <Repeat className="h-3 w-3" />
                      Loop {bgCfg.loop ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateBgMusicConfig({ muted: !bgCfg.muted })}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border cursor-pointer ${
                        bgCfg.muted
                          ? 'bg-rose-500/15 border-rose-500/35 text-rose-200'
                          : 'bg-[#080C17] border-white/[0.08] text-slate-200'
                      }`}
                    >
                      {bgCfg.muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                      {bgCfg.muted ? 'Muted' : 'Active'}
                    </button>
                  </div>
                </div>

                {trimmedDuration > 0 && (() => {
                  const clipSpan = Math.max(0.5, bgCfg.trimEnd - bgCfg.trimStart);
                  const needsLoop = clipSpan < trimmedDuration - 0.05;
                  return (
                    <p className="text-[10px] text-slate-400 rounded-md bg-[#080C17] border border-white/[0.06] px-2.5 py-1.5">
                      {bgCfg.loop
                        ? needsLoop
                          ? `Auto-Fit: Loops smoothly (25ms crossfade) and trims final repeat at ${formatTime(trimmedDuration)}.`
                          : `Auto-Fit: Trims automatically to video length (${formatTime(trimmedDuration)}) with fade-out.`
                        : needsLoop
                          ? `Loop OFF: Plays once (${formatTime(clipSpan)}) inside ${formatTime(trimmedDuration)} video.`
                          : `Loop OFF: Plays once and trims at video length (${formatTime(trimmedDuration)}).`}
                    </p>
                  );
                })()}

                {/* BG Volume (0% - 100%) + Quick Presets */}
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] text-slate-400 w-24 shrink-0">BGM Volume</span>
                    <input
                      type="range"
                      aria-label="Background Music Volume"
                      min={0}
                      max={1}
                      step={0.01}
                      value={Math.min(1, Math.max(0, bgCfg.volume))}
                      onChange={(e) => {
                        const nextVol = parseFloat(e.target.value);
                        onUpdateBgMusicConfig({
                          volume: nextVol,
                          muted: nextVol === 0 ? bgCfg.muted : false,
                        });
                      }}
                      className="flex-1 accent-emerald-400"
                    />
                    <span className="text-[11px] font-mono text-slate-200 w-11 text-right tabular-nums">
                      {bgCfg.muted ? '0%' : `${Math.round(bgCfg.volume * 100)}%`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-slate-400 mr-1">Quick:</span>
                    {BGM_QUICK_VOLUME_PRESETS.map((preset) => {
                      const pct = Math.round(preset * 100);
                      const isSelected = !bgCfg.muted && Math.round(bgCfg.volume * 100) === pct;
                      return (
                        <button
                          key={pct}
                          type="button"
                          onClick={() =>
                            onUpdateBgMusicConfig({
                              volume: preset,
                              muted: preset === 0 ? true : false,
                            })
                          }
                          className={`px-2 py-0.5 rounded-md text-[10px] font-mono border transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-400 text-slate-950 border-emerald-300 font-semibold'
                              : 'bg-[#080C17] text-slate-300 border-white/[0.1] hover:border-emerald-400/50'
                          }`}
                        >
                          {pct}%
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Trim Start / End */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-400 flex justify-between">
                      <span>BG Trim Start</span>
                      <span className="font-mono text-slate-200">{bgCfg.trimStart.toFixed(1)}s</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0.5, bgCfg.trimEnd - 0.5)}
                      step={0.5}
                      value={bgCfg.trimStart}
                      onChange={(e) => onUpdateBgMusicConfig({ trimStart: parseFloat(e.target.value) })}
                      className="w-full accent-amber-400"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-400 flex justify-between">
                      <span>BG Trim End</span>
                      <span className="font-mono text-slate-200">{bgCfg.trimEnd.toFixed(1)}s</span>
                    </span>
                    <input
                      type="range"
                      min={Math.min(bgCfg.duration, bgCfg.trimStart + 0.5)}
                      max={Math.max(0.5, bgCfg.duration)}
                      step={0.5}
                      value={bgCfg.trimEnd}
                      onChange={(e) => onUpdateBgMusicConfig({ trimEnd: parseFloat(e.target.value) })}
                      className="w-full accent-amber-400"
                    />
                  </label>
                </div>

                {/* Fade In / Fade Out */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-400 flex justify-between">
                      <span>Fade In</span>
                      <span className="font-mono text-slate-200">{bgCfg.fadeIn.toFixed(1)}s</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={8}
                      step={0.5}
                      value={bgCfg.fadeIn}
                      onChange={(e) => onUpdateBgMusicConfig({ fadeIn: parseFloat(e.target.value) })}
                      className="w-full accent-amber-400"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-400 flex justify-between">
                      <span>Fade Out</span>
                      <span className="font-mono text-slate-200">{bgCfg.fadeOut.toFixed(1)}s</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={8}
                      step={0.5}
                      value={bgCfg.fadeOut}
                      onChange={(e) => onUpdateBgMusicConfig({ fadeOut: parseFloat(e.target.value) })}
                      className="w-full accent-amber-400"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Optional Sound Effects (SFX) Track */}
          <div className="rounded-lg bg-[#0D1322] border border-white/[0.07] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-cyan-300">
                3. Sound Effect (Optional)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => sfxFileRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] bg-white/[0.06] hover:bg-white/[0.1] text-slate-100 border border-white/[0.08] cursor-pointer"
                >
                  <Upload className="h-3 w-3" />
                  {sfxCfg ? 'Replace SFX' : 'Add SFX'}
                </button>
                {sfxCfg && (
                  <button
                    type="button"
                    onClick={onRemoveSfx}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] bg-rose-500/15 text-rose-200 border border-rose-500/30 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
            {sfxCfg && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400 flex justify-between">
                    <span>SFX Volume</span>
                    <span className="font-mono text-slate-200">{Math.round(sfxCfg.volume * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1.25}
                    step={0.01}
                    value={sfxCfg.volume}
                    onChange={(e) => onUpdateSfxConfig({ volume: parseFloat(e.target.value) })}
                    className="w-full accent-cyan-400"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400 flex justify-between">
                    <span>Start Time</span>
                    <span className="font-mono text-slate-200">{sfxCfg.startTime.toFixed(1)}s</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, trimmedDuration - 0.5)}
                    step={0.5}
                    value={sfxCfg.startTime}
                    onChange={(e) => onUpdateSfxConfig({ startTime: parseFloat(e.target.value) })}
                    className="w-full accent-cyan-400"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400">
              Soft limiter enabled automatically to prevent audio clipping during export.
            </span>
            <button
              type="button"
              onClick={onPreviewCombinedAudio}
              disabled={!hasAudioBuffer}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-40 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              Preview Combined Audio
            </button>
          </div>
        </div>
      )}

      {/* CARTOON DANCE DRAWER */}
      {openTab === 'cartoon-dance' && (
        <div className="rounded-xl bg-[#080C17] border border-white/[0.08] p-3.5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Cartoon Dance Animations (8 Original Styles)</h3>
              <p className="text-[11px] text-slate-400">
                100% original transparent vector characters — animated live in preview and rendered into MP4.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {danceCfg.enabled && (
                <button
                  type="button"
                  onClick={() => onUpdateCartoonDance(undefined, true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] bg-rose-500/15 text-rose-200 border border-rose-500/30 hover:bg-rose-500/25 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpenTab('none')}
                aria-label="Close Cartoon Dance panel"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CARTOON_DANCE_STYLES.map((st) => {
              const selected = danceCfg.enabled && danceCfg.style === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleSelectDanceStyle(st.id)}
                  className={`p-2 rounded-xl border text-left transition-colors space-y-1.5 cursor-pointer ${
                    selected
                      ? 'bg-pink-500/15 border-pink-400 text-white'
                      : 'bg-[#0D1322] border-white/[0.08] text-slate-300 hover:border-amber-400/50'
                  }`}
                >
                  <MiniCartoonPreview
                    styleId={st.id}
                    active={selected}
                    motion={danceCfg.motion}
                    expression={danceCfg.expression}
                    promoOverlay={danceCfg.promoOverlay}
                    channelLabel={danceCfg.channelLabel}
                  />
                  <div>
                    <p className="text-[11px] font-semibold truncate">{st.name}</p>
                    <p className="text-[10px] text-slate-400 truncate">{st.hindiLabel}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {danceCfg.enabled && (
            <div className="rounded-lg bg-[#0D1322] border border-white/[0.07] p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400 mr-1">Position:</span>
                  {(['left', 'center', 'right'] as CartoonDancePlacementPreset[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleSelectPlacement(p)}
                      className={`px-2.5 py-1 rounded-md text-[11px] capitalize border cursor-pointer ${
                        danceCfg.placement === p
                          ? 'bg-amber-400 text-slate-950 border-amber-300 font-semibold'
                          : 'bg-[#080C17] text-slate-300 border-white/[0.08]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateCartoonDance({ ...danceCfg, beatSync: !danceCfg.beatSync }, true)}
                  className={`px-2.5 py-1 rounded-md text-[11px] border cursor-pointer ${
                    danceCfg.beatSync
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                      : 'bg-[#080C17] border-white/[0.08] text-slate-400'
                  }`}
                >
                  Beat Sync {danceCfg.beatSync ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Promo Motion, Expression & Canvas Overlay Controls (100% included in MP4) */}
              <div className="space-y-2.5 pt-1 border-t border-white/[0.06]">
                <div className="space-y-1">
                  <span className="text-[11px] text-slate-300 font-medium block">Promo Motion</span>
                  <div className="flex flex-wrap gap-1.5">
                    {CARTOON_PROMO_MOTIONS.map((m) => {
                      const activeMotion = (danceCfg.motion ?? 'dance') === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          title={m.shortDesc}
                          onClick={() => onUpdateCartoonDance({ ...danceCfg, motion: m.id }, true)}
                          className={`px-2.5 py-1 rounded-md text-[11px] border cursor-pointer transition-colors ${
                            activeMotion
                              ? 'bg-amber-400 text-slate-950 border-amber-300 font-semibold'
                              : 'bg-[#080C17] text-slate-300 border-white/[0.08] hover:border-amber-400/40'
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <span className="text-[11px] text-slate-300 font-medium block">
                      Animated Promo Overlay (Exported in MP4)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {CARTOON_PROMO_OVERLAYS.map((ov) => {
                        const activeOv = (danceCfg.promoOverlay ?? 'none') === ov.id;
                        return (
                          <button
                            key={ov.id}
                            type="button"
                            onClick={() => onUpdateCartoonDance({ ...danceCfg, promoOverlay: ov.id }, true)}
                            className={`px-2 py-1 rounded-md text-[11px] border cursor-pointer transition-colors ${
                              activeOv
                                ? 'bg-pink-500/25 text-pink-100 border-pink-400 font-semibold'
                                : 'bg-[#080C17] text-slate-300 border-white/[0.08] hover:border-pink-400/40'
                            }`}
                          >
                            {ov.label}
                          </button>
                        );
                      })}
                    </div>
                    {(danceCfg.promoOverlay ?? 'none') === 'channel-badge' && (
                      <input
                        type="text"
                        maxLength={18}
                        value={danceCfg.channelLabel ?? 'SAINIWALAA'}
                        onChange={(e) =>
                          onUpdateCartoonDance({ ...danceCfg, channelLabel: e.target.value })
                        }
                        placeholder="SAINIWALAA"
                        className="mt-1.5 w-full px-2.5 py-1.5 rounded-md bg-[#080C17] border border-white/[0.1] text-white text-[11px]"
                      />
                    )}
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] text-slate-300 font-medium block">Expression</span>
                    <div className="flex flex-wrap gap-1.5">
                      {CARTOON_EXPRESSIONS.map((ex) => {
                        const activeEx = (danceCfg.expression ?? 'happy') === ex.id;
                        return (
                          <button
                            key={ex.id}
                            type="button"
                            onClick={() => onUpdateCartoonDance({ ...danceCfg, expression: ex.id }, true)}
                            className={`px-2.5 py-1 rounded-md text-[11px] border cursor-pointer transition-colors ${
                              activeEx
                                ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400 font-semibold'
                                : 'bg-[#080C17] text-slate-300 border-white/[0.08] hover:border-emerald-400/40'
                            }`}
                          >
                            {ex.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400 flex justify-between">
                    <span>Size</span>
                    <span className="font-mono text-slate-200">{Math.round(danceCfg.size * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0.4}
                    max={1.8}
                    step={0.05}
                    value={danceCfg.size}
                    onChange={(e) => onUpdateCartoonDance({ ...danceCfg, size: parseFloat(e.target.value) })}
                    className="w-full accent-pink-400"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400 flex justify-between">
                    <span>Opacity</span>
                    <span className="font-mono text-slate-200">{Math.round(danceCfg.opacity * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={danceCfg.opacity}
                    onChange={(e) => onUpdateCartoonDance({ ...danceCfg, opacity: parseFloat(e.target.value) })}
                    className="w-full accent-pink-400"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400 flex justify-between">
                    <span>Horizontal (X)</span>
                    <span className="font-mono text-slate-200">{Math.round(danceCfg.positionX)}%</span>
                  </span>
                  <input
                    type="range"
                    min={12}
                    max={88}
                    step={1}
                    value={danceCfg.positionX}
                    onChange={(e) => onUpdateCartoonDance({ ...danceCfg, positionX: parseInt(e.target.value, 10) })}
                    className="w-full accent-amber-400"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400 flex justify-between">
                    <span>Vertical (Y)</span>
                    <span className="font-mono text-slate-200">{Math.round(danceCfg.positionY)}%</span>
                  </span>
                  <input
                    type="range"
                    min={22}
                    max={88}
                    step={1}
                    value={danceCfg.positionY}
                    onChange={(e) => onUpdateCartoonDance({ ...danceCfg, positionY: parseInt(e.target.value, 10) })}
                    className="w-full accent-amber-400"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400 flex justify-between">
                    <span>Start Time</span>
                    <span className="font-mono text-slate-200">{danceCfg.startTime.toFixed(1)}s</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, trimmedDuration - 0.5)}
                    step={0.5}
                    value={danceCfg.startTime}
                    onChange={(e) => onUpdateCartoonDance({ ...danceCfg, startTime: parseFloat(e.target.value) })}
                    className="w-full accent-amber-400"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400 flex justify-between">
                    <span>End Time</span>
                    <span className="font-mono text-slate-200">
                      {danceCfg.endTime ? `${danceCfg.endTime.toFixed(1)}s` : 'Full Video'}
                    </span>
                  </span>
                  <input
                    type="range"
                    min={Math.min(trimmedDuration, danceCfg.startTime + 0.5)}
                    max={Math.max(1, trimmedDuration)}
                    step={0.5}
                    value={danceCfg.endTime ?? trimmedDuration}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      onUpdateCartoonDance({
                        ...danceCfg,
                        endTime: v >= trimmedDuration - 0.25 ? null : v,
                      });
                    }}
                    className="w-full accent-amber-400"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIDEO EFFECTS DRAWER */}
      {openTab === 'video-effects' && (
        <div className="rounded-xl bg-[#080C17] border border-white/[0.08] p-3.5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Screen / Video Effects (12 Presets)</h3>
              <p className="text-[11px] text-slate-400">
                Mix and match tasteful overlays visible in both preview and MP4 export.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex p-0.5 rounded-lg bg-[#0D1322] border border-white/[0.08]">
                {(['low', 'medium', 'high'] as VideoEffectIntensity[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onUpdateVideoEffectPresets({ ...fxCfg, intensity: lvl }, true)}
                    className={`px-2.5 py-1 rounded-md text-[11px] capitalize cursor-pointer ${
                      fxCfg.intensity === lvl
                        ? 'bg-amber-400 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
              {activeFxCount > 0 && (
                <button
                  type="button"
                  onClick={() => onUpdateVideoEffectPresets({ ...fxCfg, activePresets: [] }, true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] bg-white/[0.05] text-slate-300 border border-white/[0.08] hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpenTab('none')}
                aria-label="Close Video Effects panel"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {VIDEO_EFFECT_PRESETS.map((preset) => {
              const active = fxCfg.activePresets.includes(preset.id);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleTogglePreset(preset.id)}
                  className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/15 border-sky-400 text-white'
                      : 'bg-[#0D1322] border-white/[0.08] text-slate-300 hover:border-amber-400/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: preset.accentColor }}
                    />
                    <span className="text-[10px] font-mono uppercase text-slate-400">
                      {active ? 'ON' : preset.category}
                    </span>
                  </div>
                  <p className="text-xs font-semibold mt-1.5 truncate">{preset.name}</p>
                  <p className="text-[10px] text-slate-400 line-clamp-2 mt-0.5">{preset.shortDesc}</p>
                </button>
              );
            })}
          </div>
          {fxCfg.activePresets.includes('slow-motion') && (
            <p className="text-[11px] text-violet-200 bg-violet-500/10 border border-violet-500/25 rounded-lg px-3 py-2">
              Note: Slow Motion applies a smooth visual motion drift so your audio stays 100% in sync with the video duration.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
