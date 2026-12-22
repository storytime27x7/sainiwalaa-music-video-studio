import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Monitor,
  Pause,
  Pencil,
  Play,
  Smartphone,
  Square as SquareIcon,
  Square,
} from 'lucide-react';
import { FORMAT_SPECS, type AspectFormat, type StudioProject } from '../types/studio';
import type { AudioStudioEngine } from '../utils/audioAnalysis';
import { renderStudioFrame, type RenderResources } from '../utils/canvasRenderer';
import { ALL_STUDIO_FONT_FAMILIES, ensureStudioFontsLoaded } from '../utils/fonts';
import { loadCategorizedMedia } from '../utils/mediaStorage';
import { isShortFormProject, resolveShortFormDuration } from '../utils/shortFormDuration';
import { findActiveCaption, formatTime } from '../utils/srt';
import type { DesignSection } from './VideoDesignerPanel';

interface PreviewStageProps {
  project: StudioProject;
  audioEngine: AudioStudioEngine;
  timelineTimeSec: number;
  isPlaying: boolean;
  onChangeFormat: (format: AspectFormat) => void;
  onChangeFps: (fps: 24 | 30) => void;
  onRenameProject: (name: string) => void;
  onPlayPause?: () => void;
  onStop?: () => void;
  onJumpToEdit?: (section: DesignSection) => void;
  showVerificationBar?: boolean;
}

export function PreviewStage({
  project,
  audioEngine,
  timelineTimeSec,
  isPlaying,
  onChangeFormat,
  onChangeFps,
  onRenameProject,
  onPlayPause,
  onStop,
  onJumpToEdit,
  showVerificationBar = false,
}: PreviewStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);
  const productImgsRef = useRef<Array<HTMLImageElement | null>>([]);
  const slideMediaRef = useRef<Array<HTMLImageElement | HTMLVideoElement | null>>([]);
  const [fontTick, setFontTick] = useState(0);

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

  // Sync affiliate product images
  useEffect(() => {
    let cancelled = false;
    const createdUrls: string[] = [];
    const photos = project.mode === 'affiliate-reel' ? project.affiliateConfig?.photos ?? [] : [];
    if (photos.length === 0) {
      productImgsRef.current = [];
      return;
    }
    const loadAll = async () => {
      const loaded: Array<HTMLImageElement | null> = [];
      for (const p of photos) {
        let src = p.previewUrl;
        if (!src && p.mediaKey) {
          const stored = await loadCategorizedMedia(p.mediaKey);
          if (stored?.blob) {
            src = URL.createObjectURL(stored.blob);
            createdUrls.push(src);
          }
        }
        if (!src) {
          loaded.push(null);
          continue;
        }
        const img = await new Promise<HTMLImageElement | null>((resolve) => {
          const el = new Image();
          el.crossOrigin = 'anonymous';
          el.onload = () => resolve(el);
          el.onerror = () => resolve(null);
          el.src = src!;
        });
        loaded.push(img);
      }
      if (!cancelled) {
        productImgsRef.current = loaded;
      }
    };
    void loadAll();
    return () => {
      cancelled = true;
      for (const u of createdUrls) {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // ignore
        }
      }
    };
  }, [project.mode, project.affiliateConfig?.photos]);

  // Sync VN-inspired Slide Show photos & videos (from previewUrl or IndexedDB mediaKey)
  useEffect(() => {
    let cancelled = false;
    const createdUrls: string[] = [];
    const slides = project.slideShowConfig?.enabled ? project.slideShowConfig.slides : [];
    if (slides.length === 0) {
      slideMediaRef.current = [];
      return;
    }
    const loadAllSlides = async () => {
      const loaded: Array<HTMLImageElement | HTMLVideoElement | null> = [];
      for (const s of slides) {
        if (s.mediaType === 'placeholder') {
          loaded.push(null);
          continue;
        }
        let src = s.previewUrl;
        if (!src && s.mediaKey) {
          const stored = await loadCategorizedMedia(s.mediaKey);
          if (stored?.blob) {
            src = URL.createObjectURL(stored.blob);
            createdUrls.push(src);
          }
        }
        if (!src) {
          loaded.push(null);
          continue;
        }
        if (s.mediaType === 'video') {
          const vid = document.createElement('video');
          vid.crossOrigin = 'anonymous';
          vid.muted = true;
          vid.loop = true;
          vid.playsInline = true;
          vid.src = src;
          vid.load();
          loaded.push(vid);
        } else {
          const img = await new Promise<HTMLImageElement | null>((resolve) => {
            const el = new Image();
            el.crossOrigin = 'anonymous';
            el.onload = () => resolve(el);
            el.onerror = () => resolve(null);
            el.src = src!;
          });
          loaded.push(img);
        }
      }
      if (!cancelled) {
        slideMediaRef.current = loaded;
      }
    };
    void loadAllSlides();
    return () => {
      cancelled = true;
      for (const el of slideMediaRef.current) {
        if (el instanceof HTMLVideoElement) {
          el.pause();
        }
      }
      for (const u of createdUrls) {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // ignore
        }
      }
    };
  }, [project.slideShowConfig?.enabled, project.slideShowConfig?.slides]);

  // Ensure ALL display, serif, Devanagari & template fonts load and redraw preview immediately
  useEffect(() => {
    let active = true;
    const fams = [
      ...ALL_STUDIO_FONT_FAMILIES,
      project.textOverlay.fontFamily,
      ...(project.shayariConfig?.slides.map((s) => s.fontFamily) ?? []),
      ...(project.slideShowConfig?.slides.flatMap((s) => s.textLayers.map((t) => t.fontFamily)) ?? []),
    ];
    void ensureStudioFontsLoaded(fams).then(() => {
      if (active) setFontTick((t) => t + 1);
    });
    return () => {
      active = false;
    };
  }, [project.textOverlay.fontFamily, project.shayariConfig?.slides, project.slideShowConfig?.slides]);

  // Real-time preview render loop
  useEffect(() => {
    let rafId = 0;
    const spec = FORMAT_SPECS[project.format];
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
      // Keep video slides synced with play state / playhead
      for (const m of slideMediaRef.current) {
        if (m instanceof HTMLVideoElement && Number.isFinite(m.duration) && m.duration > 0) {
          if (isPlaying) {
            if (m.paused) void m.play().catch(() => undefined);
          } else {
            m.pause();
            m.currentTime = relTime % m.duration;
          }
        }
      }

      const resources: RenderResources = {
        bgImage: bgImgRef.current,
        bgVideo: bgVideoRef.current,
        logoImage: logoImgRef.current,
        productImages: productImgsRef.current,
        slideImages: slideMediaRef.current,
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
  }, [project, audioEngine, timelineTimeSec, isPlaying, fontTick]);

  const spec = FORMAT_SPECS[project.format];
  const sourceDur = audioEngine.getBuffer()?.duration ?? project.audioMeta?.duration ?? 0;
  const totalDur = isShortFormProject(project)
    ? resolveShortFormDuration(project, sourceDur).effectiveDurationSec
    : project.audioMeta
      ? Math.max(0.5, project.audioMeta.trimEnd - project.audioMeta.trimStart)
      : 180;
  const hasAudio = Boolean(audioEngine.getBuffer() && project.audioMeta);
  const activeCue = findActiveCaption(project.captions, timelineTimeSec);

  const editShortcuts: Array<{
    section: DesignSection;
    label: string;
    detail: string;
  }> = [
    {
      section: 'background',
      label: 'Background',
      detail: project.background.imageName || `${project.background.mode} style`,
    },
    {
      section: 'logo',
      label: 'Brand Logo',
      detail: project.logo.dataUrl ? `${project.logo.placement}` : 'No logo added',
    },
    {
      section: 'visualizer',
      label: 'Visualizer',
      detail: project.visualizer.enabled ? project.visualizer.type : 'Off',
    },
    {
      section: 'lyrics',
      label: 'Lyrics & Title',
      detail:
        activeCue?.text ||
        (project.captions.length > 0
          ? `${project.captions.length} timed lines`
          : project.textOverlay.title || 'No title yet'),
    },
    {
      section: 'effects',
      label: 'Effects',
      detail: project.effects.glow || project.effects.particles ? 'Active' : 'Minimal',
    },
  ];

  return (
    <div className="p-3.5 sm:p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex flex-wrap xs:flex-nowrap items-center gap-2 min-w-0 flex-1 w-full sm:w-auto">
          <input
            type="text"
            value={project.name}
            onChange={(e) => onRenameProject(e.target.value)}
            aria-label="Project name"
            className="bg-transparent border border-transparent hover:border-white/10 focus:border-amber-500/60 focus:bg-[#070B14] rounded-md px-2 py-1 text-sm font-display font-semibold text-white focus:outline-none min-w-0 w-full xs:w-auto xs:max-w-[240px] truncate"
          />
          <span className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
            {formatTime(timelineTimeSec, true)} / {formatTime(totalDur)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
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
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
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
                className={`px-2.5 py-1.5 sm:py-1 rounded-md text-xs font-mono tabular-nums transition-colors whitespace-nowrap ${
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
      <div className="rounded-lg bg-[#05080F] border border-white/[0.06] p-2 sm:p-3 flex items-center justify-center min-h-[200px] sm:min-h-[300px] lg:min-h-[340px]">
        <canvas
          ref={canvasRef}
          style={{
            aspectRatio: `${spec.width} / ${spec.height}`,
            maxHeight: project.format === 'shorts' ? 'min(52vh, 440px)' : 'min(48vh, 400px)',
            maxWidth: '100%',
            width: 'auto',
            height: 'auto',
          }}
          className="rounded-md shadow-2xl border border-white/[0.08] bg-black object-contain"
        />
      </div>

      {/* Preview Transport + Sync Status */}
      {(onPlayPause || showVerificationBar) && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pt-1">
          {onPlayPause && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!hasAudio}
                onClick={onPlayPause}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? 'Pause Preview' : 'Play Preview'}
              </button>
              {onStop && (
                <button
                  type="button"
                  disabled={!hasAudio}
                  onClick={onStop}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 border border-white/[0.08] disabled:opacity-40"
                >
                  <Square className="h-3.5 w-3.5" />
                  Restart
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-slate-300 min-w-0 max-w-full">
            <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${hasAudio ? 'text-emerald-400' : 'text-slate-500'}`} />
            <span className="truncate">
              {hasAudio
                ? `Audio synced (${project.audioMeta?.fileName})`
                : 'Load a song in Step 1 to test audio playback'}
            </span>
          </div>
        </div>
      )}

      {/* Step 3 Quick-Edit Cards for Each Visual Section */}
      {showVerificationBar && onJumpToEdit && (
        <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 pt-2 border-t border-white/[0.06]">
          {editShortcuts.map((item) => (
            <div
              key={item.section}
              className="p-2.5 rounded-lg bg-[#080C17] border border-white/[0.06] flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-white">{item.label}</p>
                <p className="text-[10px] text-slate-400 truncate capitalize">{item.detail}</p>
              </div>
              <button
                type="button"
                onClick={() => onJumpToEdit(item.section)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[32px] rounded text-[11px] font-medium text-amber-300 bg-amber-400/10 hover:bg-amber-400/20 shrink-0"
              >
                <Pencil className="h-2.5 w-2.5" />
                Edit
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
