import { useEffect, useRef } from 'react';
import { Monitor, Smartphone, Square as SquareIcon } from 'lucide-react';
import { FORMAT_SPECS, type AspectFormat, type StudioProject } from '../types/studio';
import type { AudioStudioEngine } from '../utils/audioAnalysis';
import { renderStudioFrame, type RenderResources } from '../utils/canvasRenderer';
import { formatTime } from '../utils/srt';

interface PreviewStageProps {
  project: StudioProject;
  audioEngine: AudioStudioEngine;
  timelineTimeSec: number;
  isPlaying: boolean;
  onChangeFormat: (format: AspectFormat) => void;
  onChangeFps: (fps: 24 | 30) => void;
  onRenameProject: (name: string) => void;
}

export function PreviewStage({
  project,
  audioEngine,
  timelineTimeSec,
  isPlaying,
  onChangeFormat,
  onChangeFps,
  onRenameProject,
}: PreviewStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);

  // Sync background image resource
  useEffect(() => {
    const url = project.background.mode === 'image' ? project.background.imageUrl : null;
    if (!url) {
      bgImgRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      bgImgRef.current = img;
    };
    img.onerror = () => {
      bgImgRef.current = null;
    };
    img.src = url;
  }, [project.background.mode, project.background.imageUrl]);

  // Sync logo image resource
  useEffect(() => {
    const url = project.logo.dataUrl;
    if (!url) {
      logoImgRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      logoImgRef.current = img;
    };
    img.onerror = () => {
      logoImgRef.current = null;
    };
    img.src = url;
  }, [project.logo.dataUrl]);

  // Sync background video resource
  useEffect(() => {
    const url = project.background.mode === 'video' ? project.background.videoUrl : null;
    if (!url) {
      if (bgVideoRef.current) {
        bgVideoRef.current.pause();
        bgVideoRef.current.src = '';
        bgVideoRef.current = null;
      }
      return;
    }
    const vid = document.createElement('video');
    vid.src = url;
    vid.muted = true;
    vid.loop = true;
    vid.playsInline = true;
    vid.load();
    bgVideoRef.current = vid;
    return () => {
      vid.pause();
      vid.src = '';
    };
  }, [project.background.mode, project.background.videoUrl]);

  // Sync video play/pause
  useEffect(() => {
    const vid = bgVideoRef.current;
    if (!vid) return;
    if (isPlaying) {
      void vid.play().catch(() => {});
    } else {
      vid.pause();
      if (Number.isFinite(vid.duration) && vid.duration > 0) {
        vid.currentTime = timelineTimeSec % vid.duration;
      }
    }
  }, [isPlaying, timelineTimeSec]);

  // Real-time preview render loop
  useEffect(() => {
    let rafId = 0;
    const spec = FORMAT_SPECS[project.format];
    // Preview renders at crisp 50% scale of target resolution for smooth 60fps UI responsiveness
    const previewW = Math.round(spec.width * 0.5);
    const previewH = Math.round(spec.height * 0.5);

    const drawFrame = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (canvas.width !== previewW || canvas.height !== previewH) {
        canvas.width = previewW;
        canvas.height = previewH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const trimStart = project.audioMeta?.trimStart ?? 0;
      const absSec = audioEngine.getBuffer()
        ? audioEngine.getCurrentAbsoluteTime()
        : timelineTimeSec;
      const relTime = audioEngine.getBuffer()
        ? Math.max(0, absSec - trimStart)
        : timelineTimeSec;

      const analysis = audioEngine.getLiveAnalysisFrame();
      const resources: RenderResources = {
        bgImage: bgImgRef.current,
        bgVideo: bgVideoRef.current,
        logoImage: logoImgRef.current,
      };

      renderStudioFrame(ctx, previewW, previewH, project, analysis, relTime, resources);

      if (isPlaying) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [project, audioEngine, timelineTimeSec, isPlaying]);

  const spec = FORMAT_SPECS[project.format];
  const totalDur = project.audioMeta
    ? Math.max(0.5, project.audioMeta.trimEnd - project.audioMeta.trimStart)
    : 180;

  return (
    <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <input
            type="text"
            value={project.name}
            onChange={(e) => onRenameProject(e.target.value)}
            aria-label="Project name"
            className="bg-transparent border border-transparent hover:border-white/10 focus:border-amber-500/60 focus:bg-[#070B14] rounded-md px-2 py-1 text-sm font-display font-semibold text-white focus:outline-none min-w-[160px] max-w-[280px] truncate"
          />
          <span className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap">
            {formatTime(timelineTimeSec, true)} / {formatTime(totalDur)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center p-0.5 rounded-lg bg-[#070B14] border border-white/[0.08]">
            {(
              [
                { id: 'landscape', label: '16:9', icon: Monitor },
                { id: 'shorts', label: '9:16', icon: Smartphone },
                { id: 'square', label: '1:1', icon: SquareIcon },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = project.format === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeFormat(opt.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center p-0.5 rounded-lg bg-[#070B14] border border-white/[0.08]">
            {([24, 30] as const).map((fpsVal) => (
              <button
                key={fpsVal}
                type="button"
                onClick={() => onChangeFps(fpsVal)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono tabular-nums transition-colors whitespace-nowrap ${
                  project.fps === fpsVal
                    ? 'bg-white/15 text-amber-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {fpsVal} FPS
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Centered Aspect-Ratio Canvas Stage */}
      <div className="rounded-lg bg-[#05080F] border border-white/[0.06] p-3 flex items-center justify-center min-h-[280px] sm:min-h-[360px]">
        <canvas
          ref={canvasRef}
          style={{
            aspectRatio: `${spec.width} / ${spec.height}`,
            maxHeight: project.format === 'shorts' ? '440px' : '400px',
            maxWidth: '100%',
          }}
          className="rounded-md shadow-2xl border border-white/[0.08] bg-black object-contain"
        />
      </div>
    </div>
  );
}
