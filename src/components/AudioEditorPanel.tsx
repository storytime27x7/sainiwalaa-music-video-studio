import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type { AudioMeta } from '../types/studio';
import { formatBytes, validateAudioFile } from '../utils/security';
import { formatTime } from '../utils/srt';

interface AudioEditorPanelProps {
  audioMeta: AudioMeta | null;
  currentAbsoluteTime: number;
  isPlaying: boolean;
  onUploadAudio: (file: File) => Promise<void>;
  onRemoveAudio: () => void;
  onPlayPause: () => void;
  onStop: () => void;
  onPreviewTrim: () => void;
  onSeek: (absTime: number) => void;
  onUpdateTrim: (trimStart: number, trimEnd: number) => void;
  onUpdateVolume: (volume: number) => void;
  onContinue?: () => void;
}

export function AudioEditorPanel({
  audioMeta,
  currentAbsoluteTime,
  isPlaying,
  onUploadAudio,
  onRemoveAudio,
  onPlayPause,
  onStop,
  onPreviewTrim,
  onSeek,
  onUpdateTrim,
  onUpdateVolume,
  onContinue,
}: AudioEditorPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const waveformCanvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    const check = validateAudioFile(file);
    if (!check.valid) {
      setErrorMsg(check.error || 'Invalid audio file.');
      return;
    }
    try {
      setLoading(true);
      await onUploadAudio(file);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not decode this audio file in browser memory.',
      );
    } finally {
      setLoading(false);
    }
  };

  // Draw waveform + trim region + playhead
  useEffect(() => {
    const canvas = waveformCanvasRef.current;
    if (!canvas || !audioMeta) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    const trimStartRatio = audioMeta.duration > 0 ? audioMeta.trimStart / audioMeta.duration : 0;
    const trimEndRatio = audioMeta.duration > 0 ? audioMeta.trimEnd / audioMeta.duration : 1;
    const playRatio = audioMeta.duration > 0 ? currentAbsoluteTime / audioMeta.duration : 0;

    // Highlight active trim region
    const xStart = trimStartRatio * w;
    const xEnd = trimEndRatio * w;
    ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
    ctx.fillRect(xStart, 0, Math.max(2, xEnd - xStart), h);

    // Draw waveform bars
    const peaks = audioMeta.peaks;
    if (peaks.length > 0) {
      const slotW = w / peaks.length;
      const barW = Math.max(1.5, slotW * 0.68);
      for (let i = 0; i < peaks.length; i++) {
        const ratio = i / peaks.length;
        const insideTrim = ratio >= trimStartRatio && ratio <= trimEndRatio;
        const played = ratio <= playRatio && insideTrim;

        if (!insideTrim) ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
        else if (played) ctx.fillStyle = '#FBBF24';
        else ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';

        const amp = Math.max(0.06, peaks[i]);
        const barH = amp * (h * 0.78);
        const x = i * slotW;
        const y = (h - barH) / 2;
        ctx.fillRect(x, y, barW, barH);
      }
    }

    // Trim markers
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xStart, 0);
    ctx.lineTo(xStart, h);
    ctx.moveTo(xEnd, 0);
    ctx.lineTo(xEnd, h);
    ctx.stroke();

    // Playhead cursor
    const playX = Math.max(0, Math.min(w, playRatio * w));
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(playX, 0);
    ctx.lineTo(playX, h);
    ctx.stroke();
  }, [audioMeta, currentAbsoluteTime]);

  const seekWaveformFromClientX = (canvas: HTMLCanvasElement, clientX: number) => {
    if (!audioMeta || audioMeta.duration <= 0) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const targetSec = ratio * audioMeta.duration;
    const clamped = Math.max(audioMeta.trimStart, Math.min(audioMeta.trimEnd, targetSec));
    onSeek(clamped);
  };

  const trimmedDuration = audioMeta ? Math.max(0, audioMeta.trimEnd - audioMeta.trimStart) : 0;
  const relCurrent = audioMeta ? Math.max(0, currentAbsoluteTime - audioMeta.trimStart) : 0;

  return (
    <div className="p-4 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <Music2 className="h-4 w-4 text-amber-400 shrink-0" />
            <h2 className="font-display text-base font-semibold text-white">
              Step 1 — Add Your Song
            </h2>
            <span className="text-xs text-slate-400">· अपना गाना अपलोड करें</span>
          </div>
          <p className="text-xs text-slate-400">
            Supported formats: <strong>MP3</strong> and <strong>WAV</strong> (up to 150 MB). Your audio never leaves your device.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.wav,audio/mpeg,audio/wav"
            className="hidden"
            onChange={(e) => {
              void handleFileSelected(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            {audioMeta ? 'Replace Song' : 'Choose MP3 / WAV'}
          </button>
          {audioMeta && (
            <button
              type="button"
              onClick={onRemoveAudio}
              title="Remove audio from memory"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-300 hover:bg-rose-500/10 border border-white/[0.08] transition-colors whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {!audioMeta ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            void handleFileSelected(e.dataTransfer.files?.[0]);
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
          className={`rounded-xl border border-dashed p-6 sm:p-10 text-center cursor-pointer transition-colors space-y-2 ${
            dragActive
              ? 'border-amber-400 bg-amber-500/10'
              : 'border-white/15 bg-[#080C17] hover:border-amber-500/40'
          }`}
        >
          <p className="text-sm font-semibold text-white">
            {loading
              ? 'Reading audio waveform in browser...'
              : 'Drop your MP3 or WAV song here, or click to select'}
          </p>
          <p className="text-xs text-slate-400">
            100% Private · Processed strictly inside browser memory — zero server uploads
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Clear Audio File Summary */}
          <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[#080C17] border border-white/[0.08] text-xs">
            <div className="min-w-0">
              <span className="text-slate-400 block">File Name</span>
              <span className="font-medium text-white truncate block mt-0.5" title={audioMeta.fileName}>
                {audioMeta.fileName}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Selected Duration</span>
              <span className="font-mono tabular-nums text-amber-300 font-medium block mt-0.5">
                {formatTime(trimmedDuration, true)} (Full {formatTime(audioMeta.duration)})
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">File Size</span>
              <span className="font-mono tabular-nums text-white block mt-0.5">
                {formatBytes(audioMeta.fileSize)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Audio Status</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium mt-0.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                Ready in Browser
              </span>
            </div>
          </div>

          {/* Interactive Waveform */}
          <div className="rounded-xl bg-[#070B14] border border-white/[0.08] p-3 space-y-1.5">
            <canvas
              ref={waveformCanvasRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                seekWaveformFromClientX(e.currentTarget, e.clientX);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 1 || e.pointerType === 'touch') {
                  seekWaveformFromClientX(e.currentTarget, e.clientX);
                }
              }}
              className="w-full h-24 cursor-crosshair block touch-none"
              aria-label="Audio waveform visualizer and scrub bar"
            />
            <p className="text-[11px] text-slate-400">
              Tap or drag anywhere on the waveform to jump to that moment.
            </p>
          </div>

          {/* Transport + Volume + Timecode */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onPlayPause}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 border border-white/[0.08] whitespace-nowrap"
              >
                <Square className="h-3.5 w-3.5" />
                Stop
              </button>
              <button
                type="button"
                onClick={onPreviewTrim}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-white/[0.09] text-amber-300 border border-white/[0.08] whitespace-nowrap"
              >
                <Scissors className="h-3.5 w-3.5" />
                Preview Selection
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="text-xs font-mono tabular-nums text-slate-200">
                <span>{formatTime(relCurrent, true)}</span>
                <span className="text-slate-500"> / </span>
                <span className="text-amber-400">{formatTime(trimmedDuration, true)}</span>
              </div>

              <div className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-slate-400 shrink-0" />
                <input
                  type="range"
                  min={0}
                  max={1.2}
                  step={0.05}
                  value={audioMeta.volume}
                  onChange={(e) => onUpdateVolume(Number(e.target.value))}
                  aria-label="Audio volume"
                  className="studio-range w-24"
                />
                <span className="text-[11px] font-mono tabular-nums text-slate-400 w-9 text-right">
                  {Math.round(audioMeta.volume * 100)}%
                </span>
              </div>
            </div>
          </div>

          {/* Trim Start / End Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3.5 rounded-xl bg-[#080C17] border border-white/[0.08]">
            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">Start Time</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {formatTime(audioMeta.trimStart, true)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, audioMeta.trimEnd - 0.5)}
                step={0.1}
                value={audioMeta.trimStart}
                onChange={(e) => onUpdateTrim(Number(e.target.value), audioMeta.trimEnd)}
                className="studio-range w-full"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">End Time</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono tabular-nums text-slate-200">
                    {formatTime(audioMeta.trimEnd, true)}
                  </span>
                  {(audioMeta.trimStart > 0 || audioMeta.trimEnd < audioMeta.duration) && (
                    <button
                      type="button"
                      onClick={() => onUpdateTrim(0, audioMeta.duration)}
                      className="inline-flex items-center gap-1 text-[11px] text-amber-400 hover:text-amber-300"
                      title="Reset trim to full audio"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                  )}
                </div>
              </div>
              <input
                type="range"
                min={Math.min(audioMeta.duration, audioMeta.trimStart + 0.5)}
                max={audioMeta.duration}
                step={0.1}
                value={audioMeta.trimEnd}
                onChange={(e) => onUpdateTrim(audioMeta.trimStart, Number(e.target.value))}
                className="studio-range w-full"
              />
            </label>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
          Local browser processing — no server audio upload
        </span>

        {onContinue && (
          <button
            type="button"
            onClick={onContinue}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 transition-colors ml-auto"
          >
            Next: Video Design
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
