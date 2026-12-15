import { Eye, EyeOff } from 'lucide-react';
import type { TimelineTrack, TrackId } from '../types/studio';
import { formatTime } from '../utils/srt';

interface TimelinePanelProps {
  tracks: TimelineTrack[];
  duration: number;
  currentTime: number;
  onSeekTimeline: (timelineSec: number) => void;
  onToggleTrack: (id: TrackId) => void;
  onUpdateTrackRange: (id: TrackId, startTime: number, endTime: number) => void;
}

export function TimelinePanel({
  tracks,
  duration,
  currentTime,
  onSeekTimeline,
  onToggleTrack,
  onUpdateTrackRange,
}: TimelinePanelProps) {
  const safeDuration = Math.max(1, duration);
  const playheadPct = Math.max(0, Math.min(100, (currentTime / safeDuration) * 100));

  const rulerTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => ({
    pct: r * 100,
    label: formatTime(r * safeDuration),
  }));

  const seekFromClientX = (el: HTMLDivElement, clientX: number) => {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeekTimeline(ratio * safeDuration);
  };

  return (
    <div className="p-3.5 sm:p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-semibold text-white">
            Multi-Track Video Timeline
          </h2>
          <p className="text-xs text-slate-400">
            Drag or tap the ruler to scrub playhead · Swipe tracks horizontally on mobile
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-amber-400 whitespace-nowrap">
          Playhead {formatTime(currentTime, true)} / {formatTime(safeDuration, true)}
        </span>
      </div>

      {/* Horizontally Scrollable Timeline Grid */}
      <div className="overflow-x-auto pb-1.5 -mx-1 px-1">
        <div className="min-w-[560px] lg:min-w-0 space-y-2">
          {/* Interactive Time Ruler */}
          <div className="grid grid-cols-[150px_1fr] sm:grid-cols-[190px_1fr] gap-3 items-center">
            <div className="text-[11px] font-medium text-slate-400">Layer Track</div>
            <div
              role="slider"
              aria-label="Timeline playhead scrub ruler"
              aria-valuemin={0}
              aria-valuemax={safeDuration}
              aria-valuenow={currentTime}
              tabIndex={0}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                seekFromClientX(e.currentTarget, e.clientX);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 1 || e.pointerType === 'touch') {
                  seekFromClientX(e.currentTarget, e.clientX);
                }
              }}
              className="relative h-9 sm:h-7 rounded-md bg-[#070B14] border border-white/[0.08] cursor-pointer select-none overflow-hidden touch-none"
            >
              {rulerTicks.map((tick) => (
                <span
                  key={tick.pct}
                  style={{ left: `${tick.pct}%` }}
                  className={`absolute top-2 sm:top-1.5 text-[10px] font-mono tabular-nums text-slate-400 ${
                    tick.pct === 100 ? '-translate-x-full pr-1.5' : tick.pct > 0 ? '-translate-x-1/2' : 'pl-1.5'
                  }`}
                >
                  {tick.label}
                </span>
              ))}
              <div
                style={{ left: `${playheadPct}%` }}
                className="absolute top-0 bottom-0 w-0.5 bg-amber-400 pointer-events-none"
              />
            </div>
          </div>

          {/* 7 Tracks */}
          <div className="space-y-1.5">
            {tracks.map((track) => {
              const clampedStart = Math.max(0, Math.min(safeDuration - 0.5, track.startTime));
              const clampedEnd = Math.max(clampedStart + 0.5, Math.min(safeDuration, track.endTime));
              const leftPct = (clampedStart / safeDuration) * 100;
              const widthPct = Math.max(3, ((clampedEnd - clampedStart) / safeDuration) * 100);

              return (
                <div
                  key={track.id}
                  className="grid grid-cols-[150px_1fr] sm:grid-cols-[190px_1fr] gap-3 items-center"
                >
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#080C17] border border-white/[0.06]">
                    <span className={`text-xs truncate ${track.enabled ? 'text-slate-200' : 'text-slate-500 line-through'}`}>
                      {track.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleTrack(track.id)}
                      title={track.enabled ? 'Hide track' : 'Show track'}
                      className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded text-slate-400 hover:text-amber-300 shrink-0"
                    >
                      {track.enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    </button>
                  </div>

                  <div className="rounded-lg bg-[#070B14] border border-white/[0.06] flex items-center px-2 py-1.5 gap-2">
                    {/* Visual span bar */}
                    <div className="relative flex-1 min-w-[140px] h-5 rounded bg-white/[0.03] overflow-hidden">
                      <div
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          backgroundColor: track.enabled ? track.color : '#475569',
                        }}
                        className={`absolute top-0.5 bottom-0.5 rounded transition-opacity ${
                          track.enabled ? 'opacity-75' : 'opacity-25'
                        }`}
                      />
                      <div
                        style={{ left: `${playheadPct}%` }}
                        className="absolute top-0 bottom-0 w-0.5 bg-white/80 pointer-events-none"
                      />
                    </div>

                    {/* Numeric Start / End Timing Controls */}
                    <div className="flex items-center gap-1 text-[10px] font-mono tabular-nums shrink-0">
                      <input
                        type="number"
                        min={0}
                        max={Math.max(0, Math.round((clampedEnd - 0.5) * 10) / 10)}
                        step={0.5}
                        value={Math.round(clampedStart * 10) / 10}
                        onChange={(e) =>
                          onUpdateTrackRange(track.id, Number(e.target.value), clampedEnd)
                        }
                        aria-label={`${track.label} start time`}
                        className="w-12 px-1 py-1 rounded bg-[#0D1322] border border-white/[0.08] text-slate-300 text-right"
                      />
                      <span className="text-slate-500">–</span>
                      <input
                        type="number"
                        min={Math.round((clampedStart + 0.5) * 10) / 10}
                        max={Math.round(safeDuration * 10) / 10}
                        step={0.5}
                        value={Math.round(clampedEnd * 10) / 10}
                        onChange={(e) =>
                          onUpdateTrackRange(track.id, clampedStart, Number(e.target.value))
                        }
                        aria-label={`${track.label} end time`}
                        className="w-12 px-1 py-1 rounded bg-[#0D1322] border border-white/[0.08] text-slate-300 text-right"
                      />
                      <span className="text-slate-500">s</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
