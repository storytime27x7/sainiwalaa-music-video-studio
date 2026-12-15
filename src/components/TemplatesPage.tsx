import { useEffect, useRef, useState } from 'react';
import { Check, Eye, X } from 'lucide-react';
import { STUDIO_TEMPLATES } from '../data/templates';
import type { StudioProject, VideoTemplate } from '../types/studio';
import { renderStudioFrame } from '../utils/canvasRenderer';
import { createNewProject } from '../utils/projectStorage';

interface TemplatesPageProps {
  activeTemplateId: string | null;
  onApplyTemplate: (template: VideoTemplate) => void;
}

export function TemplatesPage({ activeTemplateId, onApplyTemplate }: TemplatesPageProps) {
  const [filter, setFilter] = useState<'ALL' | 'STATIC' | 'ANIMATED'>('ALL');
  const [previewTemplate, setPreviewTemplate] = useState<VideoTemplate | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const visibleTemplates = STUDIO_TEMPLATES.filter((t) =>
    filter === 'ALL' ? true : t.category === filter,
  );

  // Working live animated canvas preview when modal is open
  useEffect(() => {
    if (!previewTemplate) return;
    let rafId = 0;
    let imgLoaded: HTMLImageElement | null = null;
    if (previewTemplate.background.imageUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        imgLoaded = img;
      };
      img.src = previewTemplate.background.imageUrl;
    }

    const demoProject: StudioProject = {
      ...createNewProject(previewTemplate.name),
      visualizer: { ...previewTemplate.visualizer },
      effects: { ...previewTemplate.effects },
      background: {
        ...createNewProject().background,
        ...previewTemplate.background,
      },
      textOverlay: {
        ...createNewProject().textOverlay,
        ...previewTemplate.textStyle,
        title: previewTemplate.name,
        artist: 'SAINIWALAA Preview Mix',
        subtitle: previewTemplate.category === 'STATIC' ? 'Static Template' : 'Animated Template',
      },
    };

    const start = performance.now();
    const freq = new Uint8Array(128);
    const td = new Uint8Array(128);

    const tick = () => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const t = (performance.now() - start) / 1000;
      for (let i = 0; i < 128; i++) {
        const wave = Math.sin(t * 4.2 + i * 0.25) * 0.5 + 0.5;
        const bass = Math.exp(-i / 28) * (0.65 + 0.35 * Math.sin(t * 6.5));
        freq[i] = Math.round(Math.min(255, (wave * 110 + bass * 165)));
        td[i] = Math.round(128 + Math.sin(t * 9 + i * 0.3) * 58);
      }

      renderStudioFrame(
        ctx,
        960,
        540,
        demoProject,
        {
          frequencyData: freq,
          timeDomainData: td,
          rms: 0.45 + Math.sin(t * 5) * 0.18,
          bass: 0.58 + Math.sin(t * 6.5) * 0.25,
          mid: 0.42,
          treble: 0.32,
        },
        t,
        { bgImage: imgLoaded, bgVideo: null, logoImage: null },
      );

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [previewTemplate]);

  return (
    <div className="p-4 sm:p-8 max-w-[1360px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(1.25rem,2.6vw,1.5rem)] font-bold text-white">Video Templates</h1>
          <p className="text-sm text-slate-400 mt-1">
            Choose between clean Static artwork templates or Audio-Reactive Animated templates.
          </p>
        </div>

        <div className="flex flex-wrap sm:inline-flex items-center p-1 gap-1 rounded-lg bg-[#0C1324] border border-white/[0.08] w-full sm:w-auto">
          {(
            [
              { id: 'ALL', label: 'All Templates' },
              { id: 'STATIC', label: 'Static Video' },
              { id: 'ANIMATED', label: 'Animated Video' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`flex-1 sm:flex-none px-3 sm:px-3.5 py-2 sm:py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm shadow-amber-500/20'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {visibleTemplates.map((tpl) => {
          const isApplied = activeTemplateId === tpl.id;
          return (
            <article
              key={tpl.id}
              className={`group rounded-xl bg-[#0C1324]/95 border transition-all duration-200 hover:-translate-y-0.5 overflow-hidden flex flex-col ${
                isApplied
                  ? 'border-amber-400/70 shadow-[0_14px_34px_-22px_rgba(245,158,11,0.45)]'
                  : 'border-white/[0.08] hover:border-amber-400/40'
              }`}
            >
              <div className="aspect-video bg-[#070B14] relative overflow-hidden">
                <img
                  src={tpl.previewImage}
                  alt={tpl.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0C1324] via-transparent to-transparent" />
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-amber-400">
                    {tpl.category === 'STATIC' ? 'Static Video' : 'Animated Video'} · {tpl.visualizer.type}
                  </p>
                  <h2 className="font-display text-lg font-semibold text-white mt-1">
                    {tpl.name}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                    {tpl.description}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewTemplate(tpl)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.11] hover:border-amber-400/35 text-slate-200 border border-white/[0.08] transition-colors whitespace-nowrap"
                  >
                    <Eye className="h-3.5 w-3.5 text-amber-400" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyTemplate(tpl)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      isApplied
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-sm shadow-amber-500/20'
                    }`}
                  >
                    {isApplied && <Check className="h-3.5 w-3.5" />}
                    {isApplied ? 'Applied' : 'Apply Template'}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Live Canvas Template Preview Modal */}
      {previewTemplate && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2.5 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-xl bg-[#0D1322] border border-white/[0.1] overflow-hidden shadow-2xl my-auto">
            <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-white/[0.08] shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-amber-400 truncate">
                  {previewTemplate.category === 'STATIC' ? 'Static Video' : 'Animated Video'} · Live Canvas Preview
                </p>
                <h3 className="font-display text-base font-semibold text-white truncate">
                  {previewTemplate.name}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close template preview"
                onClick={() => setPreviewTemplate(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center p-1.5 rounded-lg text-slate-400 hover:text-white shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-3 sm:p-4 bg-[#05080F] overflow-y-auto overscroll-contain">
              <canvas
                ref={previewCanvasRef}
                width={960}
                height={540}
                className="w-full aspect-video rounded-lg border border-white/[0.08]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-t border-white/[0.08] shrink-0">
              <p className="text-xs text-slate-400 flex-1 min-w-[200px]">{previewTemplate.description}</p>
              <button
                type="button"
                onClick={() => {
                  onApplyTemplate(previewTemplate);
                  setPreviewTemplate(null);
                }}
                className="w-full sm:w-auto px-4 py-2.5 min-h-[40px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 whitespace-nowrap shrink-0"
              >
                Apply to Studio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
