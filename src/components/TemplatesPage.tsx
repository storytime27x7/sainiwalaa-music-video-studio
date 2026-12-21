import { useEffect, useRef, useState } from 'react';
import { Check, Eye, Instagram, Search, Sparkles, X, Youtube } from 'lucide-react';
import { STUDIO_TEMPLATES } from '../data/templates';
import {
  TEMPLATE_CATEGORIES,
  type StudioProject,
  type TemplateCategory,
  type VideoTemplate,
} from '../types/studio';
import { renderStudioFrame } from '../utils/canvasRenderer';
import { ensureStudioFontsLoaded } from '../utils/fonts';
import { createNewProject } from '../utils/projectStorage';

interface TemplatesPageProps {
  activeTemplateId: string | null;
  onApplyTemplate: (template: VideoTemplate) => void;
}

function getTemplateBackdropStyle(tpl: VideoTemplate): string {
  const [c1, c2, c3] = tpl.themeColors ?? ['#0B1222', '#1F1507', '#F59E0B'];
  return `radial-gradient(circle at 22% 22%, ${c3}44, transparent 52%), linear-gradient(135deg, ${c1}, ${c2})`;
}

export function TemplatesPage({ activeTemplateId, onApplyTemplate }: TemplatesPageProps) {
  const [categoryFilter, setCategoryFilter] = useState<TemplateCategory>('All Templates');
  const [platformFilter, setPlatformFilter] = useState<'all' | 'youtube' | 'instagram'>('all');
  const [query, setQuery] = useState('');
  const [previewTemplate, setPreviewTemplate] = useState<VideoTemplate | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const visibleTemplates = STUDIO_TEMPLATES.filter((t) => {
    const matchesCat =
      categoryFilter === 'All Templates' ||
      t.templateCategory === categoryFilter ||
      (categoryFilter === 'Minimal / Cinematic' && !t.templateCategory);
    const matchesPlatform =
      platformFilter === 'all' || (t.platforms ?? ['youtube', 'instagram']).includes(platformFilter);
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      (t.recommendedUse ?? '').toLowerCase().includes(q) ||
      (t.templateCategory ?? '').toLowerCase().includes(q);
    return matchesCat && matchesPlatform && matchesQuery;
  });

  // Live animated canvas preview matching exported frame output
  useEffect(() => {
    if (!previewTemplate) return;
    let rafId = 0;
    let cancelled = false;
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
        artist: 'SAINIWALAA Studio',
        subtitle: previewTemplate.templateCategory ?? previewTemplate.category,
      },
    };

    const start = performance.now();
    const freq = new Uint8Array(128);
    const td = new Uint8Array(128);

    const isPortrait = previewTemplate.aspectHint === 'shorts';
    const canvasW = isPortrait ? 540 : 960;
    const canvasH = isPortrait ? 960 : 540;

    void ensureStudioFontsLoaded([
      previewTemplate.textStyle.fontFamily ?? 'Outfit',
      'Noto Sans Devanagari',
    ]).then(() => {
      if (cancelled) return;
      const tick = () => {
        const canvas = previewCanvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const t = (performance.now() - start) / 1000;
        for (let i = 0; i < 128; i++) {
          const wave = Math.sin(t * 4.2 + i * 0.25) * 0.5 + 0.5;
          const bass = Math.exp(-i / 28) * (0.65 + 0.35 * Math.sin(t * 6.5));
          freq[i] = Math.round(Math.min(255, wave * 110 + bass * 165));
          td[i] = Math.round(128 + Math.sin(t * 9 + i * 0.3) * 58);
        }

        renderStudioFrame(
          ctx,
          canvasW,
          canvasH,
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
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [previewTemplate]);

  return (
    <div className="p-4 sm:p-8 max-w-[1400px] mx-auto space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(1.25rem,2.6vw,1.6rem)] font-bold text-white flex items-center gap-2.5">
            <Sparkles className="h-6 w-6 text-amber-400 shrink-0" />
            <span>Video Templates Gallery ({STUDIO_TEMPLATES.length})</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Original, fully editable presets for YouTube &amp; Instagram — Desh Bhakti, Bhajan, Rajasthani Folk, Hindi Songs, Shayari &amp; Product Reels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-none sm:w-56">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search templates..."
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#0C1324] border border-white/[0.1] text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center p-1 gap-1 rounded-lg bg-[#0C1324] border border-white/[0.08]">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'youtube', label: 'YouTube' },
                { id: 'instagram', label: 'Instagram' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlatformFilter(p.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  platformFilter === p.id
                    ? 'bg-amber-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 13 Category Filters */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {TEMPLATE_CATEGORIES.map((cat) => {
          const count =
            cat === 'All Templates'
              ? STUDIO_TEMPLATES.length
              : STUDIO_TEMPLATES.filter((t) => t.templateCategory === cat).length;
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                active
                  ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                  : 'bg-[#0C1324] text-slate-300 border-white/[0.08] hover:border-amber-400/40'
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {visibleTemplates.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#0C1324] border border-white/[0.08] text-center space-y-2">
          <p className="text-sm font-medium text-white">No templates match your current filter</p>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('All Templates');
              setPlatformFilter('all');
              setQuery('');
            }}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {visibleTemplates.map((tpl) => {
            const isApplied = activeTemplateId === tpl.id;
            const platforms = tpl.platforms ?? ['youtube', 'instagram'];
            const accent = tpl.themeColors?.[2] ?? '#F59E0B';
            return (
              <article
                key={tpl.id}
                className={`group rounded-xl bg-[#0C1324]/95 border transition-all duration-200 hover:-translate-y-0.5 overflow-hidden flex flex-col ${
                  isApplied
                    ? 'border-amber-400/70 shadow-[0_14px_34px_-22px_rgba(245,158,11,0.45)]'
                    : 'border-white/[0.08] hover:border-amber-400/40'
                }`}
              >
                {/* Preview Thumbnail (uses bundled artwork or original procedural theme gradient) */}
                <div
                  className="aspect-video bg-[#070B14] relative overflow-hidden"
                  style={
                    tpl.previewImage
                      ? undefined
                      : { background: getTemplateBackdropStyle(tpl) }
                  }
                >
                  {tpl.previewImage ? (
                    <img
                      src={tpl.previewImage}
                      alt={tpl.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center">
                      <div
                        className="w-24 h-24 rounded-full opacity-25 blur-2xl absolute"
                        style={{ backgroundColor: accent }}
                      />
                      <span
                        className="relative text-[10px] font-mono uppercase tracking-[0.2em] mb-1"
                        style={{ color: accent }}
                      >
                        {tpl.templateCategory ?? tpl.category}
                      </span>
                      <p className="relative font-display text-lg font-bold text-white drop-shadow">
                        {tpl.name}
                      </p>
                      {tpl.visualizer.enabled && (
                        <div className="relative flex items-end gap-1 mt-3 h-5">
                          {[35, 70, 50, 95, 65, 85, 45, 75, 40].map((h, i) => (
                            <span
                              key={i}
                              className="w-1.5 rounded-t-sm opacity-90"
                              style={{ height: `${h}%`, backgroundColor: accent }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0C1324] via-transparent to-transparent" />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-[11px] font-semibold text-amber-400">
                        {tpl.templateCategory ?? (tpl.category === 'STATIC' ? 'Static Video' : 'Animated Video')}
                      </span>
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-300 font-mono">
                        {platforms.includes('youtube') && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.08]">
                            <Youtube className="h-3 w-3 text-rose-400" />
                            YT
                          </span>
                        )}
                        {platforms.includes('instagram') && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.08]">
                            <Instagram className="h-3 w-3 text-pink-400" />
                            IG
                          </span>
                        )}
                      </div>
                    </div>

                    <h2 className="font-display text-lg font-semibold text-white">
                      {tpl.name}
                    </h2>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {tpl.description}
                    </p>
                    <p className="text-[11px] text-slate-300/90">
                      <span className="text-slate-500">Type:</span>{' '}
                      {tpl.category === 'STATIC' ? 'Static' : 'Animated'} ·{' '}
                      {tpl.visualizer.enabled ? tpl.visualizer.type : 'Clean Overlay'}
                      {tpl.recommendedUse ? (
                        <>
                          <br />
                          <span className="text-slate-500">Best for:</span> {tpl.recommendedUse}
                        </>
                      ) : null}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewTemplate(tpl)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.11] text-slate-200 border border-white/[0.08] transition-colors whitespace-nowrap"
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
      )}

      {/* Live Canvas Template Preview Modal */}
      {previewTemplate && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2.5 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-xl bg-[#0D1322] border border-white/[0.1] overflow-hidden shadow-2xl my-auto">
            <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-white/[0.08] shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-amber-400 truncate">
                  {previewTemplate.templateCategory ?? previewTemplate.category} · Live Canvas Preview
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

            <div className="p-3 sm:p-4 bg-[#05080F] overflow-y-auto overscroll-contain flex justify-center">
              <canvas
                ref={previewCanvasRef}
                width={previewTemplate.aspectHint === 'shorts' ? 540 : 960}
                height={previewTemplate.aspectHint === 'shorts' ? 960 : 540}
                className={`rounded-lg border border-white/[0.08] ${
                  previewTemplate.aspectHint === 'shorts'
                    ? 'max-h-[60vh] aspect-[9/16]'
                    : 'w-full aspect-video'
                }`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-t border-white/[0.08] shrink-0">
              <p className="text-xs text-slate-400 flex-1 min-w-[200px]">
                {previewTemplate.description}
              </p>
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
