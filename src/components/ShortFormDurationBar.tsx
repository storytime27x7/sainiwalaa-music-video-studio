import { Clock, Info, Scissors, Sparkles } from 'lucide-react';
import type { ShortFormDurationPreset, StudioProject } from '../types/studio';
import {
  DEFAULT_SHORT_FORM_DURATION_SEC,
  MAX_SHORT_FORM_DURATION_SEC,
  SHORT_FORM_DURATION_PRESETS,
  resolveShortFormDuration,
} from '../utils/shortFormDuration';
import { formatTime } from '../utils/srt';

interface ShortFormDurationBarProps {
  project: StudioProject;
  sourceAudioDurationSec?: number;
  onSelectDuration: (preset: ShortFormDurationPreset) => void;
  compact?: boolean;
  label?: string;
}

export function ShortFormDurationBar({
  project,
  sourceAudioDurationSec,
  onSelectDuration,
  compact = false,
  label = 'Short-Form Duration',
}: ShortFormDurationBarProps) {
  const sourceDur = sourceAudioDurationSec ?? project.audioMeta?.duration ?? 0;
  const resolved = resolveShortFormDuration(project, sourceDur);
  const activePreset =
    project.shortFormDurationSec ?? DEFAULT_SHORT_FORM_DURATION_SEC;

  return (
    <div
      className={`rounded-xl bg-[#0D1322] border border-amber-400/20 ${
        compact ? 'p-3 space-y-2' : 'p-3.5 sm:p-4 space-y-2.5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <Clock className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          <span className="font-semibold text-white">{label}</span>
          <span className="text-[10px] font-mono text-amber-300 bg-amber-400/10 border border-amber-400/25 px-1.5 py-0.5 rounded">
            9:16 · Max {MAX_SHORT_FORM_DURATION_SEC}s
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono text-slate-300">
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <Sparkles className="h-3 w-3" />
            Hook {resolved.hookDurationSec.toFixed(1)}s
          </span>
          {resolved.audioFadeOutSec > 0 && (
            <span className="text-slate-400">
              Fade {resolved.audioFadeOutSec.toFixed(1)}s
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {SHORT_FORM_DURATION_PRESETS.map((preset) => {
          const isActive = activePreset === preset;
          return (
            <button
              key={preset}
              type="button"
              onClick={() => onSelectDuration(preset)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono tabular-nums border transition-colors ${
                isActive
                  ? 'bg-amber-400 text-slate-950 border-amber-400'
                  : 'bg-[#080C17] text-slate-300 border-white/[0.1] hover:border-amber-400/50 hover:text-white'
              }`}
            >
              {preset}s{preset === DEFAULT_SHORT_FORM_DURATION_SEC && !compact ? ' · Default' : ''}
            </button>
          );
        })}
      </div>

      {sourceDur > 0 && resolved.audioTrimmedFromLonger && (
        <p className="text-[11px] text-amber-100/90 flex items-center gap-1.5">
          <Scissors className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          <span>
            Source audio ({formatTime(sourceDur)}) will be trimmed to{' '}
            <strong className="font-mono text-white">{formatTime(resolved.effectiveDurationSec)}</strong>{' '}
            with a smooth {resolved.audioFadeOutSec.toFixed(1)}s fade-out.
          </span>
        </p>
      )}

      {sourceDur > 0 && resolved.audioShorterThanSelected && (
        <p className="text-[11px] text-sky-200/90 flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5 text-sky-400 shrink-0" />
          <span>
            Source audio ({formatTime(sourceDur)}) is shorter than{' '}
            <strong className="font-mono text-white">{resolved.effectiveDurationSec}s</strong> — audio fades out cleanly at {formatTime(resolved.sourceAudioUsedSec)} and video stays exactly {resolved.effectiveDurationSec}s.
          </span>
        </p>
      )}
    </div>
  );
}
