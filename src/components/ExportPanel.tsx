import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Cpu,
  Download,
  FileText,
  Film,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
  Terminal,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import {
  FORMAT_SPECS,
  type AspectFormat,
  type ExportLifecycleStatus,
  type ExportPresetId,
  type ExportQuality,
  type ExportResolution,
  type ExportSegmentResult,
  type ExportStage,
  type ExportedVideoResult,
  type ExportProgress,
  type ShortFormDurationPreset,
  type StudioProject,
} from '../types/studio';
import { validateShortFormExport } from '../utils/instagramValidator';
import { resolveShortFormDuration } from '../utils/shortFormDuration';
import { ShortFormDurationBar } from './ShortFormDurationBar';
import { formatBytes } from '../utils/security';
import {
  buildDesktopMergeHelpers,
  clearSavedRenderSegments,
  hydrateSavedRenderSegments,
  saveRenderSegmentBlob,
} from '../utils/segmentStorage';
import { formatTime } from '../utils/srt';
import { getBgmStatusInfo } from '../utils/audioAnalysis';
import {
  LONG_VIDEO_EXPORT_PRESETS,
  SegmentRenderError,
  buildExportPlan,
  classifyExportError,
  exportProjectToMp4,
  getExportCapabilities,
  getExportPresetById,
  isFfmpegCached,
  normalizeExportQuality,
  revokeObjectUrlSafely,
  triggerMp4Download,
  type FfmpegSpeedPreset,
} from '../utils/videoExporter';

interface ExportPanelProps {
  project: StudioProject;
  audioBuffer: AudioBuffer | null;
  bgMusicBuffer?: AudioBuffer | null;
  sfxBuffer?: AudioBuffer | null;
  defaultLowMemory: boolean;
  onChangeFormat?: (format: AspectFormat) => void;
  onChangeFps?: (fps: 24 | 30) => void;
  onChangeShortFormDuration?: (preset: ShortFormDurationPreset) => void;
  onExportComplete: (result: ExportedVideoResult) => void;
  onExportLifecycleChange?: (status: ExportLifecycleStatus, message?: string) => void;
  onSendToYouTube: (result: ExportedVideoResult) => void;
  onCloseModal?: () => void;
  onBackToPreview?: () => void;
  compact?: boolean;
}

const EXPORT_STAGES: Array<{ id: ExportStage; label: string }> = [
  { id: 'preparing-audio', label: 'Preparing audio' },
  { id: 'preparing-visuals', label: 'Preparing visuals' },
  { id: 'rendering-video', label: 'Rendering segments' },
  { id: 'encoding-mp4', label: 'Encoding MP4' },
  { id: 'merging-segments', label: 'Combining / Finalizing' },
  { id: 'ready', label: 'Download ready' },
];

const STAGE_ORDER: Record<ExportStage, number> = {
  idle: -1,
  'preparing-audio': 0,
  'preparing-visuals': 1,
  'rendering-video': 2,
  'encoding-mp4': 3,
  'merging-segments': 4,
  finalizing: 4,
  ready: 5,
  error: -1,
  cancelled: -1,
};

function formatEtaLabel(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m < 60) return `${m}m ${String(rem).padStart(2, '0')}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${String(m % 60).padStart(2, '0')}m`;
}

function triggerTextFileDownload(content: string, fileName: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function ExportPanel({
  project,
  audioBuffer,
  bgMusicBuffer = null,
  sfxBuffer = null,
  defaultLowMemory,
  onChangeFormat,
  onChangeFps,
  onChangeShortFormDuration,
  onExportComplete,
  onExportLifecycleChange,
  onSendToYouTube,
  onCloseModal,
  onBackToPreview,
  compact = false,
}: ExportPanelProps) {
  const [format, setFormat] = useState<AspectFormat>(project.format);
  const [resolution, setResolution] = useState<ExportResolution>(
    project.exportSettings?.resolution ?? (defaultLowMemory ? '720p' : '1080p'),
  );
  const [fps, setFps] = useState<24 | 30>(project.fps);
  const [quality, setQuality] = useState<ExportQuality>(
    project.exportSettings?.quality ?? 'balanced',
  );
  const [customBitrateEnabled, setCustomBitrateEnabled] = useState(
    Boolean(project.exportSettings?.targetVideoKbps),
  );
  const [targetVideoKbps, setTargetVideoKbps] = useState<number>(
    project.exportSettings?.targetVideoKbps ?? 2300,
  );
  const [targetAudioKbps, setTargetAudioKbps] = useState<number | undefined>(undefined);
  const [activePresetId, setActivePresetId] = useState<ExportPresetId | null>(
    project.exportSettings?.presetId ?? null,
  );
  const [ffmpegPreset, setFfmpegPreset] = useState<FfmpegSpeedPreset>(
    project.exportSettings?.ffmpegPreset ?? 'ultrafast',
  );
  const [autoDownload, setAutoDownload] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [progress, setProgress] = useState<ExportProgress>({
    phase: 'idle',
    percent: 0,
    message: 'Ready to render MP4 in browser.',
    elapsedSeconds: 0,
  });
  const [liveElapsed, setLiveElapsed] = useState(0);
  const [result, setResult] = useState<ExportedVideoResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorSuggestion, setErrorSuggestion] = useState<string | null>(null);
  const [savedSegmentCount, setSavedSegmentCount] = useState(0);
  const [savedSegmentTotal, setSavedSegmentTotal] = useState(0);
  const [failedSegmentIndex, setFailedSegmentIndex] = useState<number | null>(null);
  const [recoveredFromDb, setRecoveredFromDb] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [downloadState, setDownloadState] = useState<'idle' | 'auto-started' | 'manual'>('idle');

  const abortRef = useRef<AbortController | null>(null);
  const exportStartedAtRef = useRef<number | null>(null);
  const savedSegmentsRef = useRef<ExportSegmentResult[]>([]);
  const savedConfigKeyRef = useRef<string>('');

  const clearSavedSegments = (alsoClearStorage = false) => {
    const keyToClear = savedConfigKeyRef.current;
    for (const seg of savedSegmentsRef.current) {
      revokeObjectUrlSafely(seg.url);
    }
    savedSegmentsRef.current = [];
    savedConfigKeyRef.current = '';
    setSavedSegmentCount(0);
    setSavedSegmentTotal(0);
    setFailedSegmentIndex(null);
    setRecoveredFromDb(false);
    if (alsoClearStorage && keyToClear) {
      void clearSavedRenderSegments(keyToClear);
    }
  };

  useEffect(() => {
    setFormat(project.format);
  }, [project.format]);

  useEffect(() => {
    setFps(project.fps);
  }, [project.fps]);

  useEffect(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    clearSavedSegments(false);
    setResult(null);
    setErrorMsg(null);
    setErrorSuggestion(null);
    setDownloadState('idle');
    setLiveElapsed(0);
    setProgress({
      phase: 'idle',
      percent: 0,
      message: 'Ready to render MP4 in browser.',
      elapsedSeconds: 0,
    });
  }, [project.id]);

  const isRunning =
    progress.phase === 'preparing-audio' ||
    progress.phase === 'preparing-visuals' ||
    progress.phase === 'rendering-video' ||
    progress.phase === 'encoding-mp4' ||
    progress.phase === 'merging-segments' ||
    progress.phase === 'finalizing';

  useEffect(() => {
    if (!isRunning) {
      exportStartedAtRef.current = null;
      return;
    }
    if (!exportStartedAtRef.current) {
      exportStartedAtRef.current = Date.now();
    }
    const timer = window.setInterval(() => {
      if (exportStartedAtRef.current) {
        setLiveElapsed(Math.max(0, Math.floor((Date.now() - exportStartedAtRef.current) / 1000)));
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  const sourceDuration = audioBuffer?.duration ?? project.audioMeta?.duration ?? 0;
  const resolvedDuration = resolveShortFormDuration(project, sourceDuration, format);
  const duration = resolvedDuration.effectiveDurationSec;
  const normalizedQuality = normalizeExportQuality(quality);
  const plan = buildExportPlan(format, fps, duration, resolution, normalizedQuality, {
    targetVideoKbps: customBitrateEnabled ? targetVideoKbps : undefined,
    targetAudioKbps,
    preferredSplitPointsSec: resolvedDuration.isShortForm ? undefined : project.audioMeta?.songBoundaries,
    ffmpegPreset,
  });
  const spec = FORMAT_SPECS[format];
  const capabilities = getExportCapabilities();
  const bgTrackOnExport = project.tracks.find((t) => t.id === 'bgMusic')?.enabled ?? true;
  const bgmExportStatus = getBgmStatusInfo(project.bgMusicConfig, Boolean(bgMusicBuffer), bgTrackOnExport);
  const mainExportVolPct = project.mainAudioMuted
    ? 0
    : Math.round((project.audioMeta?.volume ?? 0.9) * 100);
  const bgmNameSig = (project.bgMusicConfig?.fileName || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);
  const mixSig = `${project.mainAudioMuted ? 'm1' : 'm0'}_mv${mainExportVolPct}_bg${bgmExportStatus.includedInExport ? bgmExportStatus.volumePercent : 0}_${bgmNameSig}_sfx${project.sfxConfig?.enabled && !project.sfxConfig.muted ? Math.round(project.sfxConfig.volume * 100) : 0}_cd${project.cartoonDanceConfig?.enabled ? project.cartoonDanceConfig.style : 'none'}_fx${project.videoEffectPresets?.activePresets?.length ?? 0}`;
  const configKey = `${project.id}_${format}_${resolution}_${fps}_${normalizedQuality}_${plan.estimatedVideoKbps}_${plan.audioKbps}_${plan.totalSegments}_${Math.round(duration)}_${mixSig}`;
  const canResume =
    savedSegmentCount > 0 &&
    savedSegmentCount < savedSegmentTotal &&
    savedConfigKeyRef.current === configKey;
  const shortFormValidation =
    resolvedDuration.isShortForm && result
      ? validateShortFormExport(result, resolvedDuration.effectiveDurationSec)
      : null;

  // Hydrate previously completed segments from IndexedDB so refresh/crash recovery skips completed parts
  useEffect(() => {
    if (isRunning || plan.totalSegments <= 1 || duration < 0.5) return;
    let cancelled = false;
    void hydrateSavedRenderSegments(configKey).then((hydrated) => {
      if (cancelled || hydrated.length === 0) return;
      const valid = hydrated.filter((s) => s.total === plan.totalSegments);
      if (valid.length === 0 || valid.length >= plan.totalSegments) {
        for (const s of hydrated) revokeObjectUrlSafely(s.url);
        return;
      }
      // Replace only if we don't already have newer in-memory segments for this config
      if (savedConfigKeyRef.current !== configKey || savedSegmentsRef.current.length === 0) {
        savedSegmentsRef.current = valid;
        savedConfigKeyRef.current = configKey;
        setSavedSegmentCount(valid.length);
        setSavedSegmentTotal(plan.totalSegments);
        setRecoveredFromDb(true);
      } else {
        for (const s of hydrated) revokeObjectUrlSafely(s.url);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [configKey, duration, isRunning, plan.totalSegments]);

  const applyExportPreset = (presetId: ExportPresetId) => {
    const preset = getExportPresetById(presetId);
    setActivePresetId(preset.id);
    setResolution(preset.resolution);
    setFps(preset.fps);
    onChangeFps?.(preset.fps);
    setQuality(preset.quality);
    setCustomBitrateEnabled(true);
    setTargetVideoKbps(preset.targetVideoKbps);
    setTargetAudioKbps(preset.audioKbps);
  };

  const handleStartExport = async (resumeFromCache = false) => {
    if (!audioBuffer || duration < 0.5) {
      setErrorMsg('Please load an MP3 or WAV audio file (at least 0.5s trimmed duration) in Step 1 before exporting.');
      setErrorSuggestion(null);
      return;
    }

    if (!resumeFromCache || savedConfigKeyRef.current !== configKey) {
      clearSavedSegments(true);
      savedConfigKeyRef.current = configKey;
    }

    setErrorMsg(null);
    setErrorSuggestion(null);
    setFailedSegmentIndex(null);
    setCopiedCmd(false);
    setDownloadState('idle');
    setLiveElapsed(0);
    setResult(null);

    const controller = new AbortController();
    abortRef.current = controller;
    exportStartedAtRef.current = Date.now();
    onExportLifecycleChange?.(
      'exporting',
      `Exporting ${project.name || 'video'} (${Math.round(duration)}s) — keep this tab open.`,
    );

    try {
      const exported = await exportProjectToMp4({
        project,
        audioBuffer,
        bgMusicBuffer,
        sfxBuffer,
        format,
        resolution,
        fps,
        quality: normalizedQuality,
        targetVideoKbps: customBitrateEnabled ? targetVideoKbps : undefined,
        targetAudioKbps,
        preferredSplitPointsSec: resolvedDuration.isShortForm ? undefined : project.audioMeta?.songBoundaries,
        ffmpegPreset,
        resumeSegments: resumeFromCache ? savedSegmentsRef.current : [],
        onSegmentComplete: (seg) => {
          const idx = savedSegmentsRef.current.findIndex((s) => s.index === seg.index);
          if (idx >= 0) {
            savedSegmentsRef.current[idx] = seg;
          } else {
            savedSegmentsRef.current.push(seg);
          }
          savedConfigKeyRef.current = configKey;
          setSavedSegmentCount(savedSegmentsRef.current.length);
          setSavedSegmentTotal(seg.total);
          setRecoveredFromDb(false);
          // Persist segment Blob safely in IndexedDB so a crash/refresh only retries missing segments
          if (seg.total > 1) {
            void saveRenderSegmentBlob(configKey, project.id, seg);
          }
        },
        signal: controller.signal,
        onProgress: (p) => {
          setProgress(p);
          setLiveElapsed(p.elapsedSeconds);
        },
      });
      // Once merged or finished, clear temp IndexedDB segment cache (keep live URLs inside result)
      void clearSavedRenderSegments(configKey);
      savedSegmentsRef.current = [];
      setSavedSegmentCount(0);
      setSavedSegmentTotal(0);
      setFailedSegmentIndex(null);
      setRecoveredFromDb(false);
      setResult(exported);
      onExportComplete(exported);
      if (autoDownload && exported.mergedSingleFile !== false) {
        triggerMp4Download(exported.url, exported.fileName);
        setDownloadState('auto-started');
        onExportLifecycleChange?.('download-started', `Download started: ${exported.fileName}`);
      } else {
        onExportLifecycleChange?.('ready', `${exported.fileName} is ready to download.`);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setProgress({
          phase: 'cancelled',
          percent: 0,
          message:
            savedSegmentsRef.current.length > 0
              ? `Export paused/cancelled. ${savedSegmentsRef.current.length}/${plan.totalSegments} completed segment(s) saved for resume.`
              : 'Export cancelled. Temporary render memory released.',
          elapsedSeconds: liveElapsed,
        });
        onExportLifecycleChange?.('idle');
      } else {
        const classified = classifyExportError(err);
        const segErrIdx = err instanceof SegmentRenderError ? err.failedSegmentIndex : null;
        if (segErrIdx !== null) {
          setFailedSegmentIndex(segErrIdx);
        }
        const errTitle =
          segErrIdx !== null
            ? `Segment ${segErrIdx + 1}/${plan.totalSegments} failed: ${classified.userMessage}`
            : classified.userMessage;
        setErrorMsg(errTitle);
        setErrorSuggestion(
          segErrIdx !== null
            ? `Completed segments (${savedSegmentsRef.current.length}) are safely saved. Click "Retry Segment ${segErrIdx + 1}" to resume without re-rendering finished parts.`
            : classified.suggestion,
        );
        setProgress({
          phase: 'error',
          percent: 0,
          message:
            segErrIdx !== null
              ? `Segment ${segErrIdx + 1}/${plan.totalSegments} failed — ready to retry.`
              : classified.userMessage,
          errorKind: classified.kind,
          failedSegmentIndex: segErrIdx ?? undefined,
          segmentStartSec: err instanceof SegmentRenderError ? err.segmentStartSec : undefined,
          segmentEndSec: err instanceof SegmentRenderError ? err.segmentEndSec : undefined,
          elapsedSeconds: liveElapsed,
        });
        onExportLifecycleChange?.('failed', errTitle);
      }
    } finally {
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleDownload = () => {
    if (!result) return;
    triggerMp4Download(result.url, result.fileName);
    setDownloadState('manual');
    onExportLifecycleChange?.('download-started', `Download started: ${result.fileName}`);
  };

  const handleDownloadAllSegments = () => {
    if (!result?.segments) return;
    result.segments.forEach((seg, idx) => {
      window.setTimeout(() => {
        triggerMp4Download(seg.url, seg.fileName);
      }, idx * 400);
    });
    setDownloadState('manual');
    onExportLifecycleChange?.('download-started', `Downloading ${result.segments.length} MP4 parts.`);
  };

  const applyLowMemoryPreset = () => {
    applyExportPreset('low-mem-480p');
  };

  const activeStageIndex = STAGE_ORDER[progress.phase];
  const displayElapsed = isRunning ? Math.max(liveElapsed, progress.elapsedSeconds) : progress.elapsedSeconds;

  return (
    <div className="space-y-4">
      {!audioBuffer && (
        <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            No song loaded yet. Go to <strong>Step 1 — Add Song</strong> to upload an MP3 or WAV file before exporting.
          </span>
        </div>
      )}

      {resolvedDuration.isShortForm && onChangeShortFormDuration && (
        <ShortFormDurationBar
          project={project}
          sourceAudioDurationSec={sourceDuration}
          onSelectDuration={onChangeShortFormDuration}
          compact
          label="Short-Form Export Duration"
        />
      )}

      {/* 4 Long-Video / Standard Export Presets */}
      <div className="p-3.5 rounded-xl bg-[#080C17] border border-white/[0.08] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-200">
            Quick Export Presets {duration > 600 ? '(Smart Long Video · 5–8 Min Chunks)' : ''}
          </span>
          {activePresetId !== plan.recommendedPresetId && (
            <button
              type="button"
              disabled={isRunning}
              onClick={() => applyExportPreset(plan.recommendedPresetId)}
              className="text-[11px] font-medium text-amber-300 hover:text-amber-200 underline underline-offset-2 disabled:opacity-40"
            >
              Apply Recommended: {getExportPresetById(plan.recommendedPresetId).label}
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {LONG_VIDEO_EXPORT_PRESETS.map((preset) => {
            const isSelected =
              activePresetId === preset.id ||
              (!activePresetId &&
                resolution === preset.resolution &&
                fps === preset.fps &&
                normalizedQuality === preset.quality);
            const isRecommended = plan.recommendedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={isRunning}
                onClick={() => applyExportPreset(preset.id)}
                className={`p-2.5 rounded-lg text-left border transition-colors min-w-0 ${
                  isSelected
                    ? 'bg-amber-400 text-slate-950 border-amber-400'
                    : 'bg-[#0D1322] text-slate-200 border-white/[0.08] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold truncate">{preset.label}</span>
                  {isRecommended && (
                    <span
                      className={`text-[9px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded shrink-0 ${
                        isSelected ? 'bg-slate-950 text-amber-300' : 'bg-amber-400/20 text-amber-300'
                      }`}
                    >
                      Rec
                    </span>
                  )}
                </div>
                <span
                  className={`block text-[10px] font-mono mt-0.5 truncate ${
                    isSelected ? 'text-slate-900' : 'text-slate-400'
                  }`}
                >
                  {preset.fps} FPS · {preset.targetVideoKbps}k · AAC {preset.audioKbps}k
                </span>
                <span
                  className={`block text-[10px] mt-0.5 truncate ${
                    isSelected ? 'text-slate-800' : 'text-slate-500'
                  }`}
                >
                  {preset.bestFor}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Resolution, FPS, Format & 3 Quality Presets */}
      <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-2' : 'lg:grid-cols-12'} gap-3`}>
        {/* Resolution (480p / 720p / 1080p) */}
        <div className={`${compact ? '' : 'lg:col-span-4'} p-3.5 rounded-xl bg-[#080C17] border border-white/[0.08] space-y-2`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">Resolution</span>
            <span className="text-[11px] font-mono text-amber-300">
              {plan.width}×{plan.height}
            </span>
          </div>
          <div className="grid grid-cols-1 xs:grid-cols-3 gap-1.5">
            {(
              [
                { id: '480p', label: '480p', sub: `${spec.sdWidth}×${spec.sdHeight}` },
                { id: '720p', label: '720p', sub: `${spec.lowMemWidth}×${spec.lowMemHeight}` },
                { id: '1080p', label: '1080p', sub: `${spec.width}×${spec.height}` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={isRunning}
                onClick={() => setResolution(opt.id)}
                className={`py-2 px-2 rounded-lg text-left border transition-colors ${
                  resolution === opt.id
                    ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                    : 'bg-[#0D1322] text-slate-300 border-white/[0.08] hover:border-white/20'
                }`}
              >
                <span className="block text-xs">{opt.label}</span>
                <span className={`block text-[10px] font-mono truncate ${resolution === opt.id ? 'text-slate-900' : 'text-slate-400'}`}>
                  {opt.sub}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* 3 Quality Presets: Small Size / Balanced / High Quality */}
        <div className={`${compact ? '' : 'lg:col-span-5'} p-3.5 rounded-xl bg-[#080C17] border border-white/[0.08] space-y-2`}>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-xs font-medium text-slate-300">Bitrate & Quality Preset</span>
            <span className="text-[11px] font-mono text-slate-400">
              AAC {plan.audioKbps}k · CRF {plan.crfValue}
            </span>
          </div>
          <div className="grid grid-cols-1 xs:grid-cols-3 gap-1.5">
            {(
              [
                { id: 'small', label: 'Small Size', sub: 'कम MB · Clean audio' },
                { id: 'balanced', label: 'Balanced', sub: 'सामान्य उपयोग' },
                { id: 'high', label: 'High Quality', sub: 'YouTube HD' },
              ] as const
            ).map((q) => (
              <button
                key={q.id}
                type="button"
                disabled={isRunning}
                onClick={() => setQuality(q.id)}
                className={`py-2 px-2 rounded-lg text-left border transition-colors min-w-0 ${
                  normalizedQuality === q.id
                    ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                    : 'bg-[#0D1322] text-slate-300 border-white/[0.08] hover:border-white/20'
                }`}
              >
                <span className="block text-xs truncate">{q.label}</span>
                <span className={`block text-[10px] truncate ${normalizedQuality === q.id ? 'text-slate-900' : 'text-slate-400'}`}>
                  {q.sub}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Frame Rate */}
        <div className={`${compact ? '' : 'lg:col-span-3'} p-3.5 rounded-xl bg-[#080C17] border border-white/[0.08] space-y-2`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">Frame Rate</span>
            <span className="text-[11px] font-mono text-amber-400">{spec.ratioLabel}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {([24, 30] as const).map((val) => (
              <button
                key={val}
                type="button"
                disabled={isRunning}
                onClick={() => {
                  setFps(val);
                  onChangeFps?.(val);
                }}
                className={`py-2 px-2 rounded-lg text-left border transition-colors ${
                  fps === val
                    ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                    : 'bg-[#0D1322] text-slate-300 border-white/[0.08] hover:border-white/20'
                }`}
              >
                <span className="block text-xs font-mono tabular-nums">{val} FPS</span>
                <span className={`block text-[10px] ${fps === val ? 'text-slate-900' : 'text-slate-400'}`}>
                  {val === 24 ? 'Faster' : 'Smooth'}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Pre-Export Estimate Bar */}
      <div className="p-3.5 rounded-xl bg-[#080C17] border border-white/[0.08] space-y-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono tabular-nums text-slate-300">
            <span>
              Est. MP4 Size:{' '}
              <strong className="text-amber-300">
                {duration > 0 ? `~${formatBytes(plan.estimatedOutputBytes)}` : '—'}
              </strong>
            </span>
            <span>
              Est. Peak RAM:{' '}
              <strong className="text-emerald-300">
                ~{formatBytes(plan.estimatedMemoryBytes)}
              </strong>
            </span>
            <span>
              Segments:{' '}
              <strong className="text-white">
                {plan.totalSegments}
                {plan.totalSegments > 1 ? ` (~${Math.round(plan.segmentDurationSec / 60)}m each)` : ''}
              </strong>
            </span>
            <span>
              Duration: <strong className="text-white">{formatTime(duration, true)}</strong>
            </span>
            <span>
              Codec: <strong className="text-slate-200">H.264 + AAC ({plan.audioKbps} kbps)</strong>
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <Cpu className="h-3.5 w-3.5 text-amber-400" />
            <span>
              {capabilities.webCodecsVideo && capabilities.webCodecsAudio
                ? 'WebCodecs Hardware + Segmented FFmpeg Merge'
                : capabilities.offscreenCanvas
                  ? 'OffscreenCanvas + FFmpeg.wasm'
                  : 'Standard 2D Canvas'}
            </span>
          </div>
        </div>
        {/* Audio Mix Parity Readout */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06] text-[11px]">
          <span className="text-slate-400">Export Audio Mix:</span>
          <span
            className={`px-2 py-0.5 rounded-md font-mono border ${
              !project.mainAudioMuted && mainExportVolPct > 0
                ? 'bg-amber-500/15 border-amber-500/30 text-amber-200'
                : 'bg-white/[0.04] border-white/[0.08] text-slate-400'
            }`}
          >
            Original: {project.mainAudioMuted ? 'Muted (0%)' : `${mainExportVolPct}%`}
          </span>
          <span
            className={`px-2 py-0.5 rounded-md font-mono border truncate max-w-[320px] ${
              bgmExportStatus.status === 'active'
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200'
                : bgmExportStatus.status === 'muted'
                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-200'
                  : 'bg-white/[0.04] border-white/[0.08] text-slate-400'
            }`}
          >
            {bgmExportStatus.status === 'active'
              ? `${bgmExportStatus.label} · ${bgmExportStatus.trackName} (${bgmExportStatus.volumePercent}%)`
              : bgmExportStatus.status === 'muted'
                ? `${bgmExportStatus.label} · ${bgmExportStatus.trackName}`
                : bgmExportStatus.label}
          </span>
        </div>
        <p className="text-[10px] text-slate-500">
          {plan.ramEstimateNote}
          {plan.totalSegments > 1 && plan.canAutoMergeInBrowser
            ? ' Completed segments are automatically merged into one MP4 via lossless stream copy.'
            : ''}
        </p>
      </div>

      {/* Collapsible Advanced Settings */}
      <div className="rounded-xl bg-[#080C17] border border-white/[0.08] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-xs text-left font-medium text-slate-300 hover:text-white hover:bg-white/[0.02]"
        >
          <span className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="truncate">Advanced Settings (Aspect Ratio, Low-Memory Preset, RAM Estimate)</span>
          </span>
          {showAdvanced ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
        </button>

        {showAdvanced && (
          <div className="px-4 pb-4 pt-2 border-t border-white/[0.06] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(['landscape', 'shorts', 'square'] as AspectFormat[]).map((fmt) => {
                const s = FORMAT_SPECS[fmt];
                const w =
                  resolution === '480p'
                    ? s.sdWidth
                    : resolution === '720p'
                      ? s.lowMemWidth
                      : s.width;
                const h =
                  resolution === '480p'
                    ? s.sdHeight
                    : resolution === '720p'
                      ? s.lowMemHeight
                      : s.height;
                return (
                  <button
                    key={fmt}
                    type="button"
                    disabled={isRunning}
                    onClick={() => {
                      setFormat(fmt);
                      onChangeFormat?.(fmt);
                    }}
                    className={`p-2.5 rounded-lg text-left border transition-colors ${
                      format === fmt
                        ? 'bg-amber-400/15 border-amber-400 text-white'
                        : 'bg-[#0D1322] border-white/[0.08] text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <p className="text-xs font-semibold">{s.label}</p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-400">
                      {w}×{h} ({s.ratioLabel})
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Target Bitrate & FFmpeg Compression Speed Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/[0.06]">
              <div className="p-3 rounded-lg bg-[#0D1322] border border-white/[0.06] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customBitrateEnabled}
                      onChange={(e) => setCustomBitrateEnabled(e.target.checked)}
                      disabled={isRunning}
                      className="accent-amber-400"
                    />
                    Target Video Bitrate
                  </label>
                  <span className="text-[11px] font-mono tabular-nums text-amber-300">
                    {plan.estimatedVideoKbps} kbps
                  </span>
                </div>
                <input
                  type="range"
                  min={400}
                  max={8000}
                  step={100}
                  disabled={isRunning || !customBitrateEnabled}
                  value={customBitrateEnabled ? targetVideoKbps : plan.estimatedVideoKbps}
                  onChange={(e) => {
                    setCustomBitrateEnabled(true);
                    setTargetVideoKbps(Number(e.target.value));
                  }}
                  className="w-full accent-amber-400 disabled:opacity-40"
                />
                <p className="text-[10px] text-slate-400">
                  Lower bitrate = smaller file size for WhatsApp/Reels. Higher bitrate = sharper glow & fast motion.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-[#0D1322] border border-white/[0.06] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-200">FFmpeg Fallback Speed</span>
                  <span className="text-[11px] font-mono text-amber-300">{ffmpegPreset}</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['ultrafast', 'superfast', 'veryfast'] as FfmpegSpeedPreset[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      disabled={isRunning}
                      onClick={() => setFfmpegPreset(p)}
                      className={`py-1.5 px-2 rounded text-[11px] border transition-colors ${
                        ffmpegPreset === p
                          ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                          : 'bg-[#080C17] text-slate-300 border-white/[0.08] hover:border-white/20'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-slate-400">
                  <strong>ultrafast</strong> renders fastest (larger file). <strong>veryfast</strong> compresses smaller (slower in WASM).
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
              <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-slate-300">
                <span>Frames: {plan.totalFrames}</span>
                <span>Est. RAM: {formatBytes(plan.estimatedMemoryBytes)}</span>
                <span>Video: {plan.estimatedVideoKbps} kbps</span>
                <span>
                  Engine:{' '}
                  {capabilities.webCodecsVideo && capabilities.webCodecsAudio
                    ? 'WebCodecs H.264 (Hardware)'
                    : isFfmpegCached()
                      ? 'FFmpeg Cached'
                      : 'FFmpeg (~31MB once)'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoDownload}
                    onChange={(e) => setAutoDownload(e.target.checked)}
                    disabled={isRunning}
                    className="accent-amber-400"
                  />
                  Auto-download when done
                </label>

                <button
                  type="button"
                  disabled={isRunning}
                  onClick={applyLowMemoryPreset}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] text-amber-300 border border-white/[0.08]"
                >
                  Apply Compact Preset (480p · Small Size · 24 FPS)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {plan.memoryWarning && (
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{plan.memoryWarning}</span>
        </div>
      )}

      {canResume && !isRunning && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex flex-wrap items-center justify-between gap-2">
          <span>
            {recoveredFromDb ? 'Recovered ' : 'Saved '}
            <strong>
              {savedSegmentCount} of {savedSegmentTotal}
            </strong>{' '}
            completed segment(s) in browser storage. Resume will skip finished parts and render only missing/failed segments.
          </span>
          <button
            type="button"
            onClick={() => clearSavedSegments(true)}
            className="text-[11px] underline underline-offset-2 text-emerald-300 hover:text-white"
          >
            Discard saved parts
          </button>
        </div>
      )}

      {/* Primary Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {onBackToPreview && !isRunning && (
            <button
              type="button"
              onClick={onBackToPreview}
              className="px-4 py-2.5 min-h-[42px] rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 border border-white/[0.08]"
            >
              Back to Preview
            </button>
          )}
          {onCloseModal && !isRunning && (
            <button
              type="button"
              onClick={onCloseModal}
              className="px-4 py-2.5 min-h-[42px] rounded-lg text-xs font-medium text-slate-300 hover:text-white"
            >
              Close
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full xs:w-auto xs:ml-auto">
          {isRunning ? (
            <button
              type="button"
              onClick={handleCancel}
              className="w-full xs:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg text-xs font-semibold bg-rose-500/20 text-rose-200 border border-rose-500/40 hover:bg-rose-500/30"
            >
              <XCircle className="h-4 w-4" />
              Cancel Export
            </button>
          ) : (
            <>
              {canResume && (
                <button
                  type="button"
                  disabled={!audioBuffer}
                  onClick={() => void handleStartExport(true)}
                  className="w-full xs:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg text-xs font-semibold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-40 transition-colors"
                >
                  <RotateCcw className="h-4 w-4" />
                  {failedSegmentIndex !== null
                    ? `Retry Segment ${failedSegmentIndex + 1}/${savedSegmentTotal}`
                    : `Resume Remaining (${savedSegmentTotal - savedSegmentCount} left)`}
                </button>
              )}
              <button
                type="button"
                disabled={!audioBuffer}
                onClick={() => void handleStartExport(false)}
                className="w-full xs:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[42px] rounded-lg text-sm font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {progress.phase === 'error' || progress.phase === 'cancelled' ? (
                  <>
                    <RotateCcw className="h-4 w-4" />
                    {canResume ? 'Restart All Segments' : 'Retry Export'}
                  </>
                ) : (
                  <>
                    <Film className="h-4 w-4" />
                    {result
                      ? 'Re-export MP4'
                      : plan.totalSegments > 1
                        ? `Export MP4 (${plan.totalSegments} Segments)`
                        : 'Export MP4'}
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* 6-Stage Progress Panel with Dual Overall & Segment Progress Bars */}
      {progress.phase !== 'idle' && (
        <div
          aria-live="polite"
          className="p-4 rounded-xl bg-[#080C17] border border-white/[0.08] space-y-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-2 font-medium text-slate-100">
              {isRunning && <Loader2 className="h-4 w-4 text-amber-400 animate-spin shrink-0" />}
              {progress.phase === 'ready' && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
              {(progress.phase === 'error' || progress.phase === 'cancelled') && (
                <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
              )}
              <span>{progress.message}</span>
            </span>
            <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-[11px]">
              <span className="text-slate-400">
                Total {formatTime(duration, true)}
              </span>
              {progress.totalSegments != null && progress.totalSegments > 1 && (
                <span className="text-amber-300">
                  Seg {progress.currentSegment ?? 1}/{progress.totalSegments}
                  {progress.segmentStartSec != null && progress.segmentEndSec != null
                    ? ` (${formatTime(progress.segmentStartSec, true)}–${formatTime(progress.segmentEndSec, true)})`
                    : ''}
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                Elapsed {formatEtaLabel(displayElapsed)}
              </span>
              {progress.estimatedSecondsRemaining != null &&
                progress.estimatedSecondsRemaining > 0 &&
                isRunning && (
                  <span className="text-slate-200">
                    ETA ~{formatEtaLabel(progress.estimatedSecondsRemaining)}
                  </span>
                )}
            </div>
          </div>

          {/* Overall Progress Bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-slate-400">
                {progress.phase === 'merging-segments'
                  ? 'Merge Progress'
                  : progress.phase === 'finalizing'
                    ? 'Finalizing MP4'
                    : 'Overall Progress'}
              </span>
              <span className="text-amber-300 font-semibold">{progress.percent}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
              <div
                style={{ width: `${progress.percent}%` }}
                className={`h-full transition-all duration-150 ${
                  progress.phase === 'error'
                    ? 'bg-rose-500'
                    : progress.phase === 'ready'
                      ? 'bg-emerald-400'
                      : 'bg-amber-400'
                }`}
              />
            </div>
          </div>

          {/* Dedicated Segment Progress Bar (multi-segment exports) */}
          {progress.totalSegments != null &&
            progress.totalSegments > 1 &&
            progress.segmentPercent != null &&
            progress.phase !== 'merging-segments' &&
            progress.phase !== 'finalizing' &&
            progress.phase !== 'ready' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-400">
                    Current Segment ({progress.currentSegment ?? 1} of {progress.totalSegments})
                    {progress.segmentStartSec != null && progress.segmentEndSec != null
                      ? ` · ${formatTime(progress.segmentStartSec, true)} → ${formatTime(progress.segmentEndSec, true)}`
                      : ''}
                  </span>
                  <span className="text-emerald-300 font-semibold">
                    {Math.round(progress.segmentPercent)}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, Math.max(0, progress.segmentPercent))}%` }}
                    className={`h-full transition-all duration-150 ${
                      progress.phase === 'error' ? 'bg-rose-400' : 'bg-emerald-400'
                    }`}
                  />
                </div>
              </div>
            )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-1">
            {EXPORT_STAGES.map((stage, idx) => {
              const isDone =
                progress.phase === 'ready' ||
                (activeStageIndex > idx && activeStageIndex >= 0);
              const isCurrent = activeStageIndex === idx && isRunning;
              return (
                <div
                  key={stage.id}
                  className={`px-2.5 py-2 rounded-lg border text-[11px] flex items-center gap-1.5 ${
                    isDone
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : isCurrent
                        ? 'bg-amber-400/15 border-amber-400/50 text-amber-200 font-medium'
                        : 'bg-[#0D1322] border-white/[0.06] text-slate-500'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-3 w-3 shrink-0" />
                  ) : isCurrent ? (
                    <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-slate-600 shrink-0" />
                  )}
                  <span className="truncate">{stage.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 space-y-1">
          <p className="font-semibold">{errorMsg}</p>
          {errorSuggestion && <p className="text-rose-200/80">{errorSuggestion}</p>}
        </div>
      )}

      {result && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-emerald-300">
                {result.mergedSingleFile === false
                  ? `Export Complete — ${result.segments?.length ?? 1} Numbered MP4 Segments Ready`
                  : `Export Complete — ${
                      result.timing?.engine === 'webcodecs'
                        ? result.timing.hardwareAccelerated
                          ? 'WebCodecs (Hardware H.264)'
                          : 'WebCodecs (H.264)'
                        : 'FFmpeg.wasm'
                    }${result.totalSegments && result.totalSegments > 1 ? ` · ${result.totalSegments} Segments Merged` : ''}`}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-300 mt-0.5">
                {result.mergedSingleFile === false ? 'Total Combined Size' : result.fileName} · {formatBytes(result.sizeBytes)} · {result.width}×{result.height} @ {result.fps} FPS · Total {result.renderTimeSeconds}s
              </p>
              {result.timing && (
                <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                  Audio {(result.timing.audioProcessingMs / 1000).toFixed(2)}s · Render {(result.timing.frameRenderMs / 1000).toFixed(2)}s · Encode {(result.timing.videoEncodeMs / 1000).toFixed(2)}s
                  {result.timing.mergeMs ? ` · Merge ${(result.timing.mergeMs / 1000).toFixed(2)}s` : ''} · {result.timing.effectiveFps} fps
                </p>
              )}
            </div>
            <span className="text-[11px] font-medium text-emerald-300">
              {downloadState === 'auto-started'
                ? 'Download started automatically'
                : downloadState === 'manual'
                  ? 'Download triggered'
                  : 'Ready to download'}
            </span>
          </div>

          {shortFormValidation && (
            <div className="p-3 rounded-lg bg-[#080C17] border border-white/[0.1] space-y-2 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-white">
                  Short-Form MP4 Check (Reels &amp; YouTube Shorts)
                </span>
                <span
                  className={`font-mono font-semibold ${
                    shortFormValidation.valid ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {shortFormValidation.valid ? 'PASSED' : 'REVIEW'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                {shortFormValidation.checks.map((chk) => (
                  <div
                    key={chk.label}
                    className={`px-2 py-1.5 rounded border flex items-center justify-between gap-2 ${
                      chk.passed
                        ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                    }`}
                  >
                    <span className="truncate">{chk.label}</span>
                    <span className="font-mono text-[10px] shrink-0">{chk.value}</span>
                  </div>
                ))}
              </div>
              {shortFormValidation.warnings.map((w) => (
                <p key={w} className="text-[10px] text-amber-300/90 flex items-center gap-1.5">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span>{w}</span>
                </p>
              ))}
            </div>
          )}

          {result.mergedSingleFile === false && result.mergeFallbackReason && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{result.mergeFallbackReason}</span>
            </div>
          )}

          <video
            src={result.url}
            controls
            className="w-full max-h-60 rounded-lg bg-black border border-white/10"
          />

          {result.mergedSingleFile === false && result.segments && result.segments.length > 0 ? (() => {
            const outName = `${(project.name || 'sainiwalaa_video').replace(/[^a-zA-Z0-9_-]+/g, '_')}_${result.width}x${result.height}.mp4`;
            const helpers = buildDesktopMergeHelpers(
              result.segments.map((s) => s.fileName),
              outName,
            );
            return (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleDownloadAllSegments}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  Download All {result.segments.length} MP4 Parts ({formatBytes(result.sizeBytes)})
                </button>

                <div className="p-3 rounded-lg bg-[#080C17] border border-white/[0.1] space-y-2.5 text-xs">
                  <p className="font-semibold text-amber-300">
                    Lossless Instant Merge (No Re-encoding · Preserves Exact {result.width}×{result.height} Quality)
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Download all MP4 parts plus the files below into one folder, then run the script or FFmpeg command to combine them in seconds with zero quality loss.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => triggerTextFileDownload(helpers.concatListText, 'concat_list.txt')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-100 border border-white/[0.1]"
                    >
                      <FileText className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                      concat_list.txt
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(helpers.ffmpegCommand);
                        setCopiedCmd(true);
                        window.setTimeout(() => setCopiedCmd(false), 2000);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-100 border border-white/[0.1]"
                    >
                      {copiedCmd ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                      )}
                      {copiedCmd ? 'Copied Command!' : 'Copy FFmpeg Cmd'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        triggerTextFileDownload(helpers.windowsBatScript, 'merge_windows.bat', 'application/x-bat')
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-100 border border-white/[0.1]"
                    >
                      <Terminal className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                      Windows (.bat)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        triggerTextFileDownload(helpers.unixShScript, 'merge_mac_linux.sh', 'text/x-shellscript')
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-100 border border-white/[0.1]"
                    >
                      <Terminal className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                      macOS/Linux (.sh)
                    </button>
                  </div>
                  <code className="block p-2.5 rounded bg-black/50 border border-white/[0.08] font-mono text-[10px] text-slate-300 overflow-x-auto whitespace-nowrap">
                    {helpers.ffmpegCommand}
                  </code>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {result.segments.map((seg) => (
                    <button
                      key={seg.index}
                      type="button"
                      onClick={() => triggerMp4Download(seg.url, seg.fileName)}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] hover:border-amber-400/60 text-left text-xs text-slate-200"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">
                          Part {seg.index + 1} of {seg.total}
                        </p>
                        <p className="text-[10px] font-mono text-slate-400">
                          {formatTime(seg.startSec, true)}–{formatTime(seg.endSec, true)} · {formatBytes(seg.sizeBytes)}
                        </p>
                      </div>
                      <Download className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            );
          })() : (
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onSendToYouTube(result);
                  onCloseModal?.();
                }}
                className="w-full sm:flex-1 sm:min-w-[180px] inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300"
              >
                <UploadCloud className="h-4 w-4 shrink-0" />
                YouTube Upload
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="w-full sm:flex-1 sm:min-w-[180px] inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.14] text-white border border-white/[0.12]"
              >
                <Download className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="truncate">
                  {downloadState === 'idle' ? 'Download MP4' : 'Re-download MP4'} ({formatBytes(result.sizeBytes)})
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
