import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  UploadCloud,
  X,
  XCircle,
} from 'lucide-react';
import {
  FORMAT_SPECS,
  type AspectFormat,
  type ExportedVideoResult,
  type ExportProgress,
  type StudioProject,
} from '../types/studio';
import { formatBytes } from '../utils/security';
import { formatTime } from '../utils/srt';
import { buildExportPlan, exportProjectToMp4 } from '../utils/videoExporter';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  project: StudioProject;
  audioBuffer: AudioBuffer | null;
  defaultLowMemory: boolean;
  onExportComplete: (result: ExportedVideoResult) => void;
  onSendToYouTube: (result: ExportedVideoResult) => void;
}

export function ExportModal({
  open,
  onClose,
  project,
  audioBuffer,
  defaultLowMemory,
  onExportComplete,
  onSendToYouTube,
}: ExportModalProps) {
  const [format, setFormat] = useState<AspectFormat>(project.format);
  const [fps, setFps] = useState<24 | 30>(project.fps);
  const [lowMemoryMode, setLowMemoryMode] = useState(defaultLowMemory);
  const [progress, setProgress] = useState<ExportProgress>({
    phase: 'idle',
    percent: 0,
    message: 'Ready to render H.264 MP4 in browser.',
  });
  const [result, setResult] = useState<ExportedVideoResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (open) {
      setFormat(project.format);
      setFps(project.fps);
      setLowMemoryMode(defaultLowMemory);
    }
  }, [open, project.format, project.fps, defaultLowMemory]);

  if (!open) return null;

  const trimStart = project.audioMeta?.trimStart ?? 0;
  const trimEnd = project.audioMeta?.trimEnd ?? audioBuffer?.duration ?? 0;
  const duration = Math.max(0, trimEnd - trimStart);
  const plan = buildExportPlan(format, fps, duration, lowMemoryMode);
  const isRunning =
    progress.phase === 'preparing' ||
    progress.phase === 'loading-ffmpeg' ||
    progress.phase === 'rendering' ||
    progress.phase === 'encoding' ||
    progress.phase === 'validating';

  const handleStartExport = async () => {
    if (!audioBuffer || duration < 0.5) {
      setErrorMsg('Please load an MP3 or WAV audio file (at least 0.5s trimmed duration) before exporting.');
      return;
    }

    setErrorMsg(null);
    if (result?.url) {
      URL.revokeObjectURL(result.url);
      setResult(null);
    }

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const exported = await exportProjectToMp4({
        project,
        audioBuffer,
        format,
        fps,
        lowMemoryMode,
        signal: controller.signal,
        onProgress: setProgress,
      });
      setResult(exported);
      onExportComplete(exported);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setProgress({
          phase: 'cancelled',
          percent: 0,
          message: 'Export cancelled. Temporary render memory released.',
        });
      } else {
        const msg = err instanceof Error ? err.message : 'MP4 export failed.';
        setErrorMsg(msg);
        setProgress({
          phase: 'error',
          percent: 0,
          message: msg,
        });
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
    const a = document.createElement('a');
    a.href = result.url;
    a.download = result.fileName;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-xl bg-[#0D1322] border border-white/[0.1] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <Film className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-base font-semibold text-white">
              Export MP4 Video
            </h2>
          </div>
          <button
            type="button"
            disabled={isRunning}
            onClick={onClose}
            aria-label="Close export modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!audioBuffer && (
            <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <span>Load an MP3 or WAV audio file in the studio before starting an MP4 export.</span>
            </div>
          )}

          {/* Format Selection */}
          <div className="space-y-2">
            <span className="text-xs font-medium text-slate-300 block">Video Resolution</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(['landscape', 'shorts', 'square'] as AspectFormat[]).map((fmt) => {
                const spec = FORMAT_SPECS[fmt];
                const w = lowMemoryMode ? spec.lowMemWidth : spec.width;
                const h = lowMemoryMode ? spec.lowMemHeight : spec.height;
                return (
                  <button
                    key={fmt}
                    type="button"
                    disabled={isRunning}
                    onClick={() => setFormat(fmt)}
                    className={`p-3 rounded-lg text-left border transition-colors ${
                      format === fmt
                        ? 'bg-amber-400/15 border-amber-400 text-white'
                        : 'bg-[#080C17] border-white/[0.08] text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <p className="text-xs font-semibold">{spec.label}</p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                      {w}×{h} ({spec.ratioLabel})
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* FPS & Low Memory Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-[#080C17] border border-white/[0.08] space-y-1.5">
              <span className="text-xs text-slate-400 block">Frame Rate</span>
              <div className="flex gap-2">
                {([30, 24] as const).map((val) => (
                  <button
                    key={val}
                    type="button"
                    disabled={isRunning || lowMemoryMode}
                    onClick={() => setFps(val)}
                    className={`flex-1 py-1.5 rounded-md text-xs font-mono tabular-nums border ${
                      plan.fps === val
                        ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                        : 'bg-[#0D1322] text-slate-300 border-white/[0.08]'
                    }`}
                  >
                    {val} FPS
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={isRunning}
              onClick={() => setLowMemoryMode((v) => !v)}
              className={`p-3 rounded-lg border text-left transition-colors ${
                lowMemoryMode
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                  : 'bg-[#080C17] border-white/[0.08] text-slate-300'
              }`}
            >
              <p className="text-xs font-semibold">Low-Memory Fallback (720p · 24 FPS)</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {lowMemoryMode ? 'Active — reduces browser RAM usage ~55%' : 'Recommended for long tracks or mobile browsers'}
              </p>
            </button>
          </div>

          {/* Export Summary Metrics */}
          <div className="p-3.5 rounded-lg bg-[#080C17] border border-white/[0.08] grid grid-cols-3 gap-3 text-xs">
            <div>
              <span className="text-slate-400 block">Duration</span>
              <span className="font-mono tabular-nums text-white font-medium">
                {formatTime(duration, true)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Codec</span>
              <span className="font-mono text-white font-medium">H.264 + AAC</span>
            </div>
            <div>
              <span className="text-slate-400 block">Est. Render RAM</span>
              <span className="font-mono tabular-nums text-white font-medium">
                {formatBytes(plan.estimatedMemoryBytes)}
              </span>
            </div>
          </div>

          {plan.memoryWarning && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{plan.memoryWarning}</span>
            </div>
          )}

          {/* Real Progress Indicator */}
          {progress.phase !== 'idle' && (
            <div className="p-3.5 rounded-lg bg-[#080C17] border border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-medium text-slate-100">
                  {isRunning && <Loader2 className="h-3.5 w-3.5 text-amber-400 animate-spin" />}
                  {progress.phase === 'complete' && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                  {progress.phase === 'error' && <XCircle className="h-3.5 w-3.5 text-rose-400" />}
                  {progress.message}
                </span>
                <span className="font-mono tabular-nums text-amber-300">
                  {progress.percent}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  style={{ width: `${progress.percent}%` }}
                  className={`h-full transition-all duration-150 ${
                    progress.phase === 'error'
                      ? 'bg-rose-500'
                      : progress.phase === 'complete'
                        ? 'bg-emerald-400'
                        : 'bg-amber-400'
                  }`}
                />
              </div>
              {progress.estimatedSecondsRemaining != null && isRunning && (
                <p className="text-[11px] font-mono tabular-nums text-slate-400">
                  Estimated time remaining: ~{progress.estimatedSecondsRemaining}s
                </p>
              )}
            </div>
          )}

          {errorMsg && progress.phase !== 'error' && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          {/* Validated Result Preview + Actions */}
          {result && (
            <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-emerald-300">
                    MP4 Container & Codec Validated
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-300 mt-0.5">
                    {result.fileName} · {formatBytes(result.sizeBytes)} · {result.width}×{result.height} @ {result.fps} FPS
                  </p>
                </div>
              </div>

              <video
                src={result.url}
                controls
                className="w-full max-h-48 rounded-md bg-black border border-white/10"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300"
                >
                  <Download className="h-4 w-4" />
                  Download MP4
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSendToYouTube(result);
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium bg-white/[0.08] hover:bg-white/[0.14] text-white border border-white/[0.1]"
                >
                  <UploadCloud className="h-4 w-4 text-amber-400" />
                  Upload to YouTube
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-white/[0.08] bg-[#090E1B]">
          {isRunning ? (
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-500/20 text-rose-200 border border-rose-500/40 hover:bg-rose-500/30"
            >
              Cancel Render
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!audioBuffer}
                onClick={() => void handleStartExport()}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Film className="h-3.5 w-3.5" />
                {result ? 'Re-render MP4' : 'Start MP4 Render'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
